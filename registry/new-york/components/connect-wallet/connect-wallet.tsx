"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { createPortal, flushSync } from "react-dom";
import { AnimatePresence, motion } from "motion/react";
import { Dialog } from "radix-ui";
import {
  ArrowLeft,
  Check,
  CircleAlert,
  RotateCw,
  Signature,
  Wallet,
  X,
} from "lucide-react";
import { cn } from "@/lib/utils";
import {
  ScrollFade,
  QrCode,
  shortAddress,
  Spinner,
  useHeight,
  useLate,
  useMedia,
  useWidthTransition,
  WalletLogo,
  type WalletActivity,
  type WalletConnection,
  type WalletOption,
  type WalletTransaction,
} from "./connect-wallet-parts";
import { Account, Networks } from "./connect-wallet-account";
import { EmailLogin } from "./connect-wallet-email";
import {
  forgetAddress,
  recentWallet,
  useReturningWallet,
} from "./connect-wallet-recent";
import {
  dialogMotion,
  Mesh,
  pointOf,
  Stage,
  TravelingLogo,
  type Point,
} from "./connect-wallet-stage";
import { Transaction } from "./connect-wallet-transaction";
import {
  IconButton,
  ListTitle,
  OtherWays,
  Panel,
  QrText,
  StatusText,
  WalletRows,
} from "./connect-wallet-views";
import {
  overlayStyle,
  themeStyle,
  useDark,
  type ConnectWalletTheme,
} from "./connect-wallet-theme";

export type { ConnectWalletTheme } from "./connect-wallet-theme";

export type {
  WalletActivity,
  WalletConnection,
  WalletEmail,
  WalletLogin,
  WalletNetwork,
  WalletOption,
  WalletTransaction,
} from "./connect-wallet-parts";
export { useWalletTransactions } from "./connect-wallet-use-transaction";
export type ConnectWalletProps = {
  /** State and actions from a provider connector. */
  wallet: WalletConnection;
  /** The transaction your app is sending. The pop-up opens when it starts. */
  transaction?: WalletTransaction;
  /** Recent transactions for the wallet details, newest first. */
  activity?: WalletActivity[];
  /** Button text while disconnected. @default "Connect Wallet" */
  label?: string;
  /** Large title above the wallets. @default "Connect a wallet" */
  title?: string;
  /** Wallets shown before "More wallets". @default 5 */
  maxWallets?: number;
  /** Small print below the wallets, like a link to your terms. */
  terms?: ReactNode;
  /** Additional classes for the button. */
  className?: string;
  /** Colors, shape and motion. Every field is optional. */
  theme?: ConnectWalletTheme;
};

type View =
  "list" | "qr" | "email" | "status" | "account" | "networks" | "transaction";

const TITLE = {
  list: "Connect a wallet",
  qr: "Connect a phone wallet",
  email: "Continue with email",
  status: "Connect a wallet",
  account: "Your wallet",
  networks: "Choose a network",
  transaction: "Your transaction",
};
const TRANSACTION_TEXT = {
  confirm: "Confirm in wallet",
  pending: "Processing",
  success: "Confirmed",
  error: "Failed",
};
/** How long a transaction runs before we say it is slow. */
const SLOW_MS = 60_000;

const NO_ACTIVITY: WalletActivity[] = [];

const isVisible = (element: Element) => element.getClientRects().length > 0;

/**
 * Presses the ConnectWallet button from anywhere, like a Swap button. It opens
 * the pop-up, or switches the network when the wallet is on the wrong one.
 */
export function openConnectWallet() {
  const buttons = [
    ...document.querySelectorAll<HTMLButtonElement>("[data-connect-wallet]"),
  ];
  // A page can have a second button that is hidden on this screen size.
  (buttons.find(isVisible) ?? buttons[0])?.click();
}

const MotionOverlay = motion.create(Dialog.Overlay);
const MotionContent = motion.create(Dialog.Content);

export function ConnectWallet({
  wallet: connection,
  transaction,
  activity = NO_ACTIVITY,
  label = "Connect Wallet",
  title,
  maxWallets,
  terms,
  className,
  theme,
}: ConnectWalletProps) {
  const { status, displayName, address } = connection;
  const dark = useDark(theme?.mode);
  const themed = themeStyle(theme, dark);
  const still = theme?.animation === "none";
  const speed = theme?.speed && theme.speed > 0 ? theme.speed : 1;
  const reducedMotion = useMedia("(prefers-reduced-motion: reduce)");
  const desktop = useMedia("(min-width: 640px)");
  const mouse = useMedia("(hover: hover)");
  const returning = useReturningWallet(connection);

  const [open, setOpen] = useState(false);
  const [view, setView] = useState<View>("list");
  const [picked, setPicked] = useState<WalletOption>();
  const [titleHeight, titleRef] = useHeight();
  const [listHeight, listRef] = useHeight();
  const [footHeight, footRef] = useHeight();
  const [qrHeight, qrRef] = useHeight();
  const [emailHeight, emailRef] = useHeight();
  const [statusHeight, statusRef] = useHeight();
  const [accountHeight, accountRef] = useHeight();
  const [networksHeight, networksRef] = useHeight();
  const [transactionHeight, transactionRef] = useHeight();
  // The network being asked for. Empty when it is just the one the app needs.
  const [switchingTo, setSwitchingTo] = useState<string>();
  const [switchFailed, setSwitchFailed] = useState(false);
  const switching = switchingTo !== undefined;
  // Looking for another wallet while the current one stays connected.
  const [changing, setChanging] = useState(false);
  const [recent, setRecent] = useState<string>();
  const [flight, setFlight] = useState<{
    from: Point;
    to: Point;
    landing: boolean;
  }>();

  const buttonRef = useRef<HTMLButtonElement>(null);
  const buttonLogoRef = useRef<HTMLSpanElement>(null);
  const slotRef = useRef<HTMLSpanElement>(null);
  const bodyRef = useRef<HTMLDivElement>(null);
  const lastStep = useRef<"connect" | "sign">("connect");
  const cameFrom = useRef<Element>(null);

  const current = connection.wallet ?? picked;
  const settled = status === "connected" || status === "wrong-network";
  const arrived = settled && !changing;
  const signature = status === "needs-signature" || status === "signing";
  // The provider can move on while the code, the email or the list still shows.
  const past =
    view === "email"
      ? arrived || status === "error" || status === "connecting"
      : view === "qr" && (arrived || status === "error");
  const shown: View =
    signature || past
      ? "status"
      : view === "transaction" && !transaction
        ? "account"
        : view;
  const connecting =
    view !== "account" && view !== "networks" && view !== "transaction";

  // The app sent something: show it, wherever the visitor is.
  const asking = settled && transaction?.status === "confirm";
  const [asked, setAsked] = useState(asking);
  if (asked !== asking) {
    setAsked(asking);
    if (asking) {
      setView("transaction");
      setOpen(true);
    }
  }
  // The wallet was disconnected elsewhere, so these details are gone.
  if (open && !connecting && status === "disconnected") setOpen(false);
  if (changing && status === "disconnected") setChanging(false);

  const slow = useLate(
    transaction?.status === "pending",
    SLOW_MS,
    transaction?.sentAt,
  );
  const pendingCount = activity.filter(
    (item) => item.status === "pending",
  ).length;

  const wallets = [...connection.wallets].sort(
    (a, b) => Number(b.name === recent) - Number(a.name === recent),
  );

  // An email or Google login is not an app that can be opened.
  const app = connection.wallets.find(({ name }) => name === current?.name);
  const hint =
    app &&
    (app.installed && mouse
      ? `Don’t see it? Click the ${app.name} icon in your browser’s toolbar.`
      : `Don’t see it? Open ${app.name} yourself.`);

  // The button waits for the logo, so both change together.
  const buttonStatus = open && arrived && connecting ? "connecting" : status;
  const sending =
    buttonStatus === "connected" ? transaction?.status : undefined;

  const hasLogo =
    Boolean(returning) ||
    buttonStatus === "connected" ||
    buttonStatus === "wrong-network";
  const statusText = {
    checking:
      returning?.displayName ??
      (returning?.address ? shortAddress(returning.address) : label),
    disconnected: label,
    connecting: "Connecting",
    "needs-signature": "Sign to continue",
    signing: "Signing",
    "wrong-network": switching
      ? "Switching"
      : `Switch to ${connection.networkName ?? "network"}`,
    // Someone who came in by email may have no wallet yet.
    connected:
      displayName ??
      (address ? shortAddress(address) : (current?.name ?? "Connected")),
    error: "Try again",
  }[buttonStatus];
  const several = sending === "pending" && pendingCount > 1;
  const buttonText = several
    ? `${pendingCount} pending`
    : sending
      ? TRANSACTION_TEXT[sending]
      : statusText;
  useWidthTransition(
    buttonRef,
    buttonText,
    // Nothing happened yet for a returning visitor: no motion on page load.
    reducedMotion || status === "checking",
  );

  // Close once connected: straight away from the list, or after a moment when
  // someone was watching the logo.
  const watching = shown === "status" && !reducedMotion;
  useEffect(() => {
    if (!open || !arrived || !connecting) return;
    const timer = setTimeout(
      () => {
        const from = slotRef.current && pointOf(slotRef.current);
        flushSync(() => setOpen(false));
        const landing = buttonLogoRef.current;
        if (!watching || !from || !landing || !isVisible(landing)) return;
        // Measure where the logo ends up, not where the resizing button is now.
        const resizing = buttonRef.current?.getAnimations() ?? [];
        for (const animation of resizing) animation.currentTime = 319;
        const to = pointOf(landing);
        for (const animation of resizing) animation.currentTime = 0;
        if (slotRef.current) slotRef.current.style.opacity = "0";
        setFlight({ from, to, landing: true });
      },
      watching ? 800 : 0,
    );
    return () => clearTimeout(timer);
  }, [open, arrived, connecting, watching]);

  // Good news needs no click. An error stays until someone has seen it.
  const dismissRef = useRef(transaction?.dismiss);
  useEffect(() => {
    dismissRef.current = transaction?.dismiss;
  });
  const succeeded = transaction?.status === "success";
  useEffect(() => {
    if (open || !succeeded) return;
    const timer = setTimeout(() => dismissRef.current?.(), 4000);
    return () => clearTimeout(timer);
  }, [open, succeeded]);

  // The control that had focus is gone after a step changes.
  useEffect(() => {
    const body = bodyRef.current;
    if (!open || !body || !document.hasFocus()) return;
    const focused = document.activeElement;
    // An inert view still holds focus here; the browser drops it a moment later.
    const kept = body.contains(focused) && !focused?.closest("[inert]");
    const target = body.querySelector<HTMLElement>("[data-autofocus]");
    if (target || !kept) (target ?? body).focus({ preventScroll: true });
  }, [open, shown, status, connection.email?.step, transaction?.status]);

  function showList() {
    // Its ID can differ on every visit, its name does not.
    setRecent(recentWallet()?.name);
    setView("list");
  }

  function openDialog() {
    const waiting = status === "connecting" || status === "error" || signature;
    // Someone who closed this to read the email comes back to the code field.
    const mailed = (connection.email?.step ?? "idle") !== "idle";
    setChanging(false);
    if (waiting) setView("status");
    else if (settled) setView(sending && !several ? "transaction" : "account");
    else if (mailed) setView("email");
    else showList();
    setOpen(true);
  }

  function handleOpenChange(next: boolean) {
    if (next) return openDialog();
    setOpen(false);
    setFlight(undefined);
    if (status === "connecting" || status === "error") connection.reset();
  }

  function pick(option: WalletOption, logo: Element) {
    if (changing && option.id === connection.wallet?.id)
      return setView("account");
    setChanging(false);
    lastStep.current = "connect";
    setPicked(option);
    setView("status");
    if (!reducedMotion && slotRef.current) {
      const to = pointOf(slotRef.current);
      // The phone sheet hangs from the bottom, so its height change moves the slot.
      if (!desktop) to.y += height.list - height.status;
      setFlight({ from: pointOf(logo), to, landing: false });
    }
    connection.connect(option.id);
  }

  function sign() {
    lastStep.current = "sign";
    connection.sign?.();
  }

  function retry() {
    if (lastStep.current === "sign") sign();
    else if (view === "qr") connection.qr?.start();
    else if (current) connection.connect(current.id);
    // A login that opened elsewhere failed: pick again.
    else back();
  }

  function back() {
    setFlight(undefined);
    showList();
    // The wallet from before is still there when a change did not happen.
    if (connection.canSwitchWallet && connection.address && !signature)
      setChanging(true);
    // Leaving a signature request means leaving that wallet.
    if (lastStep.current === "sign" || signature) connection.disconnect();
    else connection.reset();
  }

  async function switchNetwork(id?: string) {
    if (!connection.switchNetwork) return openDialog();
    setSwitchFailed(false);
    setSwitchingTo(id ?? "");
    try {
      await connection.switchNetwork(id);
      if (id) setView((now) => (now === "networks" ? "account" : now));
    } catch {
      // Some wallets cannot switch for the site. The details still offer a way out.
      if (id) setSwitchFailed(true);
      else openDialog();
    } finally {
      setSwitchingTo(undefined);
    }
  }

  function pressButton() {
    if (status === "wrong-network") void switchNetwork();
    else if (status === "error") {
      if (view !== "qr") setView("status");
      setOpen(true);
      retry();
    } else openDialog();
  }

  const height = {
    list: titleHeight + listHeight + footHeight,
    qr: qrHeight,
    email: emailHeight,
    status: statusHeight,
    account: accountHeight,
    networks: networksHeight,
    transaction: transactionHeight,
  };
  const busy =
    buttonStatus === "connecting" || buttonStatus === "signing" || switching;
  const sendingNow = sending === "confirm" || sending === "pending";

  return (
    <>
      <button
        ref={buttonRef}
        type="button"
        data-connect-wallet=""
        disabled={status === "checking" || switching}
        aria-busy={busy || sendingNow || status === "checking"}
        aria-haspopup={status === "wrong-network" ? undefined : "dialog"}
        aria-label={
          buttonStatus === "connected" && !sending
            ? `Wallet ${displayName ?? address ?? buttonText}, open details`
            : undefined
        }
        onClick={pressButton}
        style={themed}
        className={cn(
          "focus-visible:ring-ring focus-visible:ring-offset-background inline-flex h-11 items-center justify-center overflow-hidden rounded-[calc(var(--cw-radius)*0.46875)] px-4 text-[15px] font-medium tracking-[-0.01em] whitespace-nowrap tabular-nums transition-[scale,background-color,color,opacity] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] outline-none focus-visible:ring-2 focus-visible:ring-offset-2 active:scale-[0.97] [&_svg]:shrink-0",
          hasLogo || buttonStatus === "error"
            ? "bg-card text-card-foreground inset-ring-border [@media(hover:hover)]:hover:bg-muted inset-ring"
            : theme?.primary
              ? "bg-(--cw-primary) pl-3.5 text-(--cw-on-primary)"
              : "bg-foreground text-background pl-3.5",
          // The same gap above, below and beside the logo.
          hasLogo ? "gap-2.5 pl-2" : "gap-2",
          status === "checking" && "opacity-50",
          className,
        )}
      >
        {hasLogo && !(switching && status !== "wrong-network") ? (
          <span className="relative">
            <span
              ref={buttonLogoRef}
              // The logo flies in from the pop-up and lands here.
              className={cn("block size-7", flight?.landing && "invisible")}
            >
              <WalletLogo
                wallet={returning ? { id: "", ...returning } : current}
                className="size-full text-sm"
              />
            </span>
            {buttonStatus === "wrong-network" ? (
              <span className="border-card absolute -top-1 -right-1 size-3 rounded-full border-2 bg-amber-500" />
            ) : null}
          </span>
        ) : null}
        {busy ? (
          <Spinner />
        ) : hasLogo ? null : buttonStatus === "error" ? (
          <RotateCw className="text-destructive size-[18px]" />
        ) : buttonStatus === "needs-signature" ? (
          <Signature className="size-5" />
        ) : (
          <Wallet className="size-[18px]" />
        )}
        <span className="max-w-44 truncate">{buttonText}</span>
        {sendingNow ? (
          <Spinner />
        ) : sending === "success" ? (
          <Check className="size-4 text-green-600 dark:text-green-500" />
        ) : sending ? (
          <CircleAlert className="text-destructive size-4" />
        ) : null}
      </button>
      {/* The pop-up speaks for itself while it is open. */}
      <span role="status" className="sr-only">
        {!open && sending && !sendingNow
          ? `${transaction?.title}: ${TRANSACTION_TEXT[sending]}`
          : null}
      </span>

      <Dialog.Root open={open} onOpenChange={handleOpenChange}>
        <AnimatePresence
          onExitComplete={() => {
            if (sending && !sendingNow) transaction?.dismiss();
          }}
        >
          {open ? (
            <Dialog.Portal forceMount>
              <MotionOverlay
                forceMount
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{
                  opacity: 0,
                  transition: { duration: still ? 0 : 0.18 / speed },
                }}
                transition={{
                  duration: still ? 0 : 0.24 / speed,
                  ease: [0.23, 1, 0.32, 1],
                }}
                style={overlayStyle(theme)}
                className="fixed inset-0 z-50 bg-black/40 dark:bg-black/60"
              />
              <MotionContent
                forceMount
                aria-describedby={undefined}
                style={{
                  ...themed,
                  height: height[shown],
                  colorScheme: dark ? "dark" : "light",
                  ...((still || speed !== 1) &&
                    !reducedMotion && {
                      transitionDuration: `${still ? 0 : 440 / speed}ms`,
                    }),
                }}
                {...dialogMotion(
                  desktop,
                  reducedMotion,
                  theme?.animation,
                  speed,
                )}
                onOpenAutoFocus={(event) => {
                  event.preventDefault();
                  cameFrom.current = document.activeElement;
                  const body = bodyRef.current;
                  if (document.hasFocus())
                    (
                      body?.querySelector<HTMLElement>("[data-autofocus]") ??
                      body
                    )?.focus({ preventScroll: true });
                }}
                onCloseAutoFocus={(event) => {
                  event.preventDefault();
                  // Back to the button that opened it, which may be the app's own.
                  const from = cameFrom.current as HTMLElement | null;
                  if (from !== document.body)
                    from?.focus({ preventScroll: true });
                  if (from === document.body || document.activeElement !== from)
                    buttonRef.current?.focus({ preventScroll: true });
                }}
                className="fixed inset-x-0 bottom-0 z-50 box-content max-h-[calc(100dvh-2rem)] overflow-hidden rounded-t-(--cw-radius) bg-(--cw-surface) pb-[env(safe-area-inset-bottom)] text-(--cw-ink) shadow-[var(--cw-lift)] transition-[height] duration-[440ms] ease-[cubic-bezier(0.32,0.72,0,1)] outline-none data-[state=closed]:pointer-events-none motion-reduce:transition-none sm:inset-x-auto sm:top-[max(1rem,calc(50%-268px))] sm:bottom-auto sm:left-1/2 sm:max-h-[min(calc(100dvh-2rem),calc(50dvh+252px))] sm:w-(--cw-width) sm:max-w-[calc(100vw-2rem)] sm:-translate-x-1/2 sm:rounded-(--cw-radius)"
              >
                <Mesh
                  grain={theme?.grain}
                  calm={
                    shown === "list" ||
                    shown === "account" ||
                    shown === "networks"
                  }
                />
                <Dialog.Title className="sr-only">
                  {changing
                    ? "Switch wallet"
                    : shown === "list"
                      ? (title ?? TITLE.list)
                      : TITLE[shown]}
                </Dialog.Title>

                <div
                  ref={bodyRef}
                  tabIndex={-1}
                  className="absolute inset-0 outline-none"
                >
                  <Panel
                    active={shown === "list"}
                    className="flex flex-col overflow-hidden"
                  >
                    <ListTitle ref={titleRef} changing={changing}>
                      {title}
                    </ListTitle>
                    <div className="relative mx-3 flex min-h-0 flex-1 flex-col overflow-hidden rounded-[calc(var(--cw-radius)*0.75)] bg-(--cw-paper)/75 shadow-[0_1px_2px_color-mix(in_oklab,var(--cw-shadow)_6%,transparent)]">
                      <ScrollFade>
                        <div ref={listRef} className="p-1.5">
                          <WalletRows
                            wallets={wallets}
                            currentId={
                              changing ? connection.wallet?.id : undefined
                            }
                            recent={recent}
                            layout={theme?.layout}
                            max={maxWallets}
                            travelingId={
                              flight && !flight.landing
                                ? current?.id
                                : undefined
                            }
                            onPick={pick}
                          />
                        </div>
                      </ScrollFade>
                    </div>
                    <div ref={footRef} className="shrink-0 px-3 pb-3">
                      <OtherWays
                        connection={connection}
                        onQr={() => {
                          lastStep.current = "connect";
                          setPicked(undefined);
                          setChanging(false);
                          setView("qr");
                          connection.qr?.start();
                        }}
                        onEmail={() => {
                          lastStep.current = "connect";
                          setPicked(undefined);
                          setView("email");
                        }}
                        onLogin={(select) => {
                          setOpen(false);
                          select();
                        }}
                      />
                      {terms ? (
                        <div className="px-3 pt-1 pb-2 text-center text-xs text-pretty text-(--cw-ink)/65 [&_a]:underline [&_a]:underline-offset-2 [@media(hover:hover)]:[&_a]:hover:text-(--cw-ink)">
                          {terms}
                        </div>
                      ) : null}
                    </div>
                  </Panel>

                  {connection.qr ? (
                    <Panel active={shown === "qr"}>
                      <div ref={qrRef} className="px-3 pt-16 pb-3">
                        <QrCode
                          uri={shown === "qr" ? connection.qr.uri : undefined}
                        />
                        <QrText uri={connection.qr.uri} />
                      </div>
                    </Panel>
                  ) : null}

                  {connection.email ? (
                    <Panel active={shown === "email"}>
                      <div ref={emailRef} className="px-3 pt-[88px] pb-3">
                        <EmailLogin
                          email={connection.email}
                          active={shown === "email"}
                        />
                      </div>
                    </Panel>
                  ) : null}

                  <Panel active={shown === "status"}>
                    <div ref={statusRef} className="px-3 pt-10 pb-3">
                      <Stage
                        ref={slotRef}
                        wallet={current}
                        away={Boolean(flight)}
                        state={
                          arrived
                            ? "connected"
                            : status === "error"
                              ? "error"
                              : status === "needs-signature"
                                ? "sign"
                                : status === "signing"
                                  ? "signing"
                                  : "waiting"
                        }
                      />
                      <StatusText
                        connection={connection}
                        name={current?.name ?? "your wallet"}
                        byEmail={view === "email"}
                        settled={arrived}
                        hint={hint}
                        onRetry={retry}
                        onSign={sign}
                      />
                    </div>
                  </Panel>

                  <Panel active={shown === "account"}>
                    <div ref={accountRef} className="px-3 pt-3 pb-3">
                      <Account
                        connection={connection}
                        activity={activity}
                        switching={switching}
                        onSwitchNetwork={() => void switchNetwork()}
                        onNetworks={
                          connection.switchNetwork &&
                          (connection.networks?.length ?? 0) > 1
                            ? () => {
                                setSwitchFailed(false);
                                setView("networks");
                              }
                            : undefined
                        }
                        onSwitchWallet={
                          connection.canSwitchWallet
                            ? () => {
                                setChanging(true);
                                showList();
                              }
                            : undefined
                        }
                        onDisconnect={() => {
                          setOpen(false);
                          forgetAddress();
                          connection.disconnect();
                        }}
                      />
                    </div>
                  </Panel>

                  <Panel active={shown === "networks"}>
                    <div ref={networksRef} className="px-3 pt-[72px] pb-3">
                      <Networks
                        connection={connection}
                        switchingTo={switchingTo}
                        failed={switchFailed}
                        onPick={(id) =>
                          id === connection.networkId
                            ? setView("account")
                            : void switchNetwork(id)
                        }
                      />
                    </div>
                  </Panel>

                  <Panel active={shown === "transaction"}>
                    <div ref={transactionRef} className="px-3 pt-10 pb-3">
                      {transaction ? (
                        <Transaction
                          transaction={transaction}
                          wallet={current}
                          walletName={app?.name}
                          hint={hint}
                          network={connection.network}
                          slow={slow}
                          onClose={() => handleOpenChange(false)}
                        />
                      ) : null}
                    </div>
                  </Panel>
                </div>

                {theme?.border ? (
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 z-10 rounded-[inherit] inset-ring inset-ring-(--cw-border)"
                  />
                ) : null}
                <div className="pointer-events-none absolute inset-x-3 top-3 z-20 flex justify-between">
                  {shown === "transaction" ||
                  shown === "networks" ||
                  (shown === "list" && changing) ? (
                    <IconButton
                      label="Your wallet"
                      onClick={() => setView("account")}
                    >
                      <ArrowLeft />
                    </IconButton>
                  ) : shown === "list" || shown === "account" || arrived ? (
                    <span />
                  ) : (
                    <IconButton label="Back to wallets" onClick={back}>
                      <ArrowLeft />
                    </IconButton>
                  )}
                  <IconButton
                    label="Close"
                    onClick={() => handleOpenChange(false)}
                  >
                    <X />
                  </IconButton>
                </div>
              </MotionContent>
            </Dialog.Portal>
          ) : null}
        </AnimatePresence>
      </Dialog.Root>

      {flight
        ? createPortal(
            <TravelingLogo
              key={flight.landing ? "landing" : "picked"}
              wallet={current}
              style={themed}
              {...flight}
              onDone={() => setFlight(undefined)}
            />,
            document.body,
          )
        : null}
    </>
  );
}
