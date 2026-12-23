"use client";

import {
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type KeyboardEvent,
  type ReactNode,
} from "react";
import { createPortal, flushSync } from "react-dom";
import { AnimatePresence, motion } from "motion/react";
import { Dialog, DropdownMenu } from "radix-ui";
import {
  ArrowLeft,
  Check,
  Copy,
  ExternalLink,
  LogOut,
  RefreshCw,
  Smartphone,
  X,
} from "lucide-react";
import { cn } from "@/lib/utils";
import {
  pointOf,
  QrCode,
  Ring,
  shortAddress,
  Spinner,
  TravelingLogo,
  useWidthTransition,
  WalletLogo,
  type Point,
  type WalletConnection,
  type WalletOption,
} from "./connect-wallet-parts";

export type {
  WalletConnection,
  WalletLogin,
  WalletOption,
} from "./connect-wallet-parts";

export type ConnectWalletProps = {
  /** State and actions from a provider connector. */
  wallet: WalletConnection;
  /** Button text while disconnected. @default "Connect Wallet" */
  label?: string;
  /** Additional classes for the button. */
  className?: string;
};

type View = "list" | "qr" | "status";

const MotionOverlay = motion.create(Dialog.Overlay);
const MotionContent = motion.create(Dialog.Content);

const focusRing =
  "outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background";
const primaryButton = cn(
  "bg-primary text-primary-foreground inline-flex h-10 min-w-32 items-center justify-center rounded-xl px-4 text-sm font-semibold transition-[scale] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] active:scale-[0.97]",
  focusRing,
);
const rowClass =
  "group/row flex h-[52px] w-full shrink-0 items-center gap-3 rounded-2xl px-2.5 text-left text-[15px] font-medium outline-none transition-[scale,background-color] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] active:scale-[0.985] focus-visible:bg-muted focus-visible:ring-2 focus-visible:ring-ring [@media(hover:hover)]:hover:bg-muted";
const menuItem =
  "flex h-10 cursor-default items-center gap-2.5 rounded-xl px-2.5 text-sm font-medium outline-none select-none data-[highlighted]:bg-muted [&_svg]:size-4 [&_svg]:text-muted-foreground";

function useMedia(query: string) {
  return useSyncExternalStore(
    (onChange) => {
      const list = window.matchMedia(query);
      list.addEventListener("change", onChange);
      return () => list.removeEventListener("change", onChange);
    },
    () => window.matchMedia(query).matches,
    () => false,
  );
}

export function ConnectWallet({
  wallet: connection,
  label = "Connect Wallet",
  className,
}: ConnectWalletProps) {
  const { status } = connection;
  const reducedMotion = useMedia("(prefers-reduced-motion: reduce)");
  const desktop = useMedia("(min-width: 640px)");

  const [open, setOpen] = useState(false);
  const [view, setView] = useState<View>("list");
  const [picked, setPicked] = useState<WalletOption>();
  const [menuOpen, setMenuOpen] = useState(false);
  const [switching, setSwitching] = useState(false);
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

  const current = connection.wallet ?? picked;
  const settled = status === "connected" || status === "wrong-network";
  const signature = status === "needs-signature" || status === "signing";
  // The provider can move on while the code or the list is still showing.
  const shown: View = signature || (settled && view === "qr") ? "status" : view;
  // The button waits for the logo, so both change together.
  const buttonStatus = open && settled ? "connecting" : status;

  const hasLogo =
    buttonStatus === "connected" || buttonStatus === "wrong-network";
  const buttonText = {
    checking: label,
    disconnected: label,
    connecting: "Connecting",
    "needs-signature": "Sign to continue",
    signing: "Signing",
    "wrong-network": switching
      ? "Switching"
      : `Switch to ${connection.networkName ?? "network"}`,
    connected: shortAddress(connection.address ?? ""),
    error: connection.error?.rejected
      ? "Cancelled · Try again"
      : "Failed · Try again",
  }[buttonStatus];
  useWidthTransition(buttonRef, buttonText, reducedMotion);

  // Close once connected: straight away from the list, or after the ring has
  // closed when someone was watching it.
  const watching = shown === "status" && !reducedMotion;
  useEffect(() => {
    if (!open || !settled) return;
    const timer = setTimeout(
      () => {
        const from = slotRef.current && pointOf(slotRef.current);
        flushSync(() => setOpen(false));
        if (!watching || !from || !buttonLogoRef.current) return;
        // Measure where the logo ends up, not where the resizing button is now.
        const resizing = buttonRef.current?.getAnimations() ?? [];
        for (const animation of resizing) animation.currentTime = 319;
        const to = pointOf(buttonLogoRef.current);
        for (const animation of resizing) animation.currentTime = 0;
        setFlight({ from, to, landing: true });
      },
      watching ? 420 : 0,
    );
    return () => clearTimeout(timer);
  }, [open, settled, watching]);

  // The control that had focus is gone after a step changes.
  useEffect(() => {
    const body = bodyRef.current;
    if (!open || !body || !document.hasFocus()) return;
    const focused = document.activeElement;
    // An inert view still holds focus here; the browser drops it a moment later.
    const kept = body.contains(focused) && !focused?.closest("[inert]");
    const target = body.querySelector<HTMLElement>("[data-autofocus]");
    if (target || !kept) (target ?? body).focus({ preventScroll: true });
  }, [open, shown, status]);

  function openDialog() {
    const waiting = status === "connecting" || status === "error" || signature;
    setView(waiting ? "status" : "list");
    setOpen(true);
  }

  function handleOpenChange(next: boolean) {
    if (next) return openDialog();
    setOpen(false);
    setFlight(undefined);
    if (status === "connecting" || status === "error") connection.reset();
  }

  function pick(option: WalletOption, logo: Element) {
    lastStep.current = "connect";
    setPicked(option);
    setView("status");
    if (!reducedMotion && slotRef.current) {
      setFlight({
        from: pointOf(logo),
        to: pointOf(slotRef.current),
        landing: false,
      });
    }
    connection.connect(option.id);
  }

  function sign() {
    lastStep.current = "sign";
    connection.sign?.();
  }

  function retry() {
    if (lastStep.current === "sign") sign();
    else if (current) connection.connect(current.id);
  }

  function back() {
    setFlight(undefined);
    setView("list");
    connection.reset();
  }

  async function switchNetwork() {
    if (!connection.switchNetwork) return setMenuOpen(true);
    setSwitching(true);
    try {
      await connection.switchNetwork();
    } catch {
      // Some wallets cannot switch for the site. The menu still offers a way out.
      setMenuOpen(true);
    } finally {
      setSwitching(false);
    }
  }

  function press() {
    if (status === "wrong-network") void switchNetwork();
    else if (status === "error") {
      setView("status");
      setOpen(true);
      retry();
    } else openDialog();
  }

  const isMenu = buttonStatus === "connected";
  const busy =
    buttonStatus === "connecting" || buttonStatus === "signing" || switching;

  return (
    <>
      <DropdownMenu.Root
        open={menuOpen && settled}
        onOpenChange={(next) => {
          if (!next || isMenu) setMenuOpen(next);
        }}
      >
        <DropdownMenu.Trigger
          ref={buttonRef}
          disabled={status === "checking" || switching}
          aria-busy={busy || status === "checking"}
          aria-haspopup={
            isMenu ? "menu" : status === "wrong-network" ? undefined : "dialog"
          }
          aria-expanded={isMenu ? menuOpen : open}
          aria-label={
            isMenu ? `Wallet ${connection.address ?? ""}, open menu` : undefined
          }
          onClick={() => {
            if (!isMenu) press();
          }}
          onKeyDown={(event: KeyboardEvent) => {
            // The menu trigger swallows these keys, so press the button here.
            if (isMenu || !["Enter", " "].includes(event.key)) return;
            event.preventDefault();
            if (!event.repeat) press();
          }}
          className={cn(
            "inline-flex h-10 items-center justify-center gap-2 overflow-hidden rounded-xl border border-transparent px-4 text-sm font-semibold whitespace-nowrap tabular-nums transition-[scale,background-color,border-color,color,opacity] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] active:scale-[0.97]",
            focusRing,
            buttonStatus === "connected"
              ? "bg-card text-card-foreground border-border [@media(hover:hover)]:hover:bg-muted pr-3 pl-2"
              : buttonStatus === "wrong-network"
                ? "text-foreground border-amber-500/50 bg-amber-500/15 pr-3 pl-2"
                : buttonStatus === "error"
                  ? "border-destructive/50 bg-destructive/12 text-foreground"
                  : "bg-primary text-primary-foreground",
            status === "checking" && "opacity-50",
            className,
          )}
        >
          {hasLogo ? (
            <span
              ref={buttonLogoRef}
              className={cn("size-6 shrink-0", flight?.landing && "invisible")}
            >
              <WalletLogo wallet={current} className="size-full text-xs" />
            </span>
          ) : null}
          {busy ? <Spinner /> : null}
          {buttonText}
        </DropdownMenu.Trigger>
        <DropdownMenu.Portal>
          <DropdownMenu.Content
            align="end"
            sideOffset={8}
            collisionPadding={12}
            className="bg-popover text-popover-foreground border-border data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 data-[state=open]:zoom-in-95 data-[state=closed]:zoom-out-95 z-50 w-64 origin-(--radix-dropdown-menu-content-transform-origin) rounded-[20px] border p-2 shadow-xl duration-150 motion-reduce:animate-none"
          >
            <AccountMenu
              connection={connection}
              onSwitch={() => void switchNetwork()}
            />
          </DropdownMenu.Content>
        </DropdownMenu.Portal>
      </DropdownMenu.Root>

      <Dialog.Root open={open} onOpenChange={handleOpenChange}>
        <AnimatePresence>
          {open ? (
            <Dialog.Portal forceMount>
              <MotionOverlay
                forceMount
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0, transition: { duration: 0.18 } }}
                transition={{ duration: 0.24, ease: [0.23, 1, 0.32, 1] }}
                className="fixed inset-0 z-50 bg-black/40 dark:bg-black/60"
              />
              <MotionContent
                forceMount
                aria-describedby={undefined}
                {...dialogMotion(desktop, reducedMotion)}
                onOpenAutoFocus={(event) => {
                  event.preventDefault();
                  if (document.hasFocus())
                    bodyRef.current?.focus({ preventScroll: true });
                }}
                onCloseAutoFocus={(event) => {
                  event.preventDefault();
                  buttonRef.current?.focus({ preventScroll: true });
                }}
                className="bg-card text-card-foreground border-border fixed inset-x-0 bottom-0 z-50 flex h-[404px] max-h-[calc(100dvh-2rem)] flex-col overflow-hidden rounded-t-[24px] border pb-[env(safe-area-inset-bottom)] shadow-2xl outline-none data-[state=closed]:pointer-events-none sm:inset-x-auto sm:top-[max(1rem,calc(50%-202px))] sm:bottom-auto sm:left-1/2 sm:w-[360px] sm:-translate-x-1/2 sm:rounded-[24px]"
              >
                <div className="flex h-14 shrink-0 items-center justify-between px-3">
                  {shown === "list" || settled || signature ? (
                    <span className="w-2" />
                  ) : (
                    <IconButton label="Back to wallets" onClick={back}>
                      <ArrowLeft />
                    </IconButton>
                  )}
                  <Dialog.Title
                    className={cn(
                      "mr-auto text-base font-semibold",
                      shown !== "list" && "sr-only",
                    )}
                  >
                    {shown === "qr"
                      ? "Connect a phone wallet"
                      : "Connect a wallet"}
                  </Dialog.Title>
                  <IconButton
                    label="Close"
                    onClick={() => handleOpenChange(false)}
                  >
                    <X />
                  </IconButton>
                </div>

                <div
                  ref={bodyRef}
                  tabIndex={-1}
                  className="relative min-h-0 flex-1 outline-none"
                >
                  <Panel active={shown === "list"} className="overflow-y-auto">
                    <WalletList
                      connection={connection}
                      travelingId={
                        flight && !flight.landing ? current?.id : undefined
                      }
                      onPick={pick}
                      onQr={() => {
                        lastStep.current = "connect";
                        setPicked(undefined);
                        setView("qr");
                        connection.qr?.start();
                      }}
                      onLogin={(select) => {
                        setOpen(false);
                        select();
                      }}
                    />
                  </Panel>
                  {connection.qr ? (
                    <Panel
                      active={shown === "qr"}
                      className="flex flex-col items-center px-6 text-center"
                    >
                      <QrCode
                        uri={shown === "qr" ? connection.qr.uri : undefined}
                      />
                      <p className="mt-4 text-[17px] font-semibold">
                        Scan with your phone
                      </p>
                      <p className="text-muted-foreground mt-1 text-sm">
                        Open your wallet app and point it at the code.
                      </p>
                    </Panel>
                  ) : null}
                  <Panel
                    active={shown === "status"}
                    className="flex flex-col items-center px-6 pt-12 text-center"
                  >
                    <span className="relative mb-8 block size-[72px]">
                      <span
                        ref={slotRef}
                        className={cn("block size-full", flight && "invisible")}
                      >
                        <WalletLogo
                          wallet={current}
                          className="size-full text-2xl"
                        />
                      </span>
                      <Ring
                        state={
                          flight || status === "needs-signature"
                            ? "hidden"
                            : settled
                              ? "done"
                              : status === "error"
                                ? "broken"
                                : "waiting"
                        }
                      />
                    </span>
                    <StatusText
                      connection={connection}
                      name={current?.name ?? "your wallet"}
                      settled={settled}
                      onRetry={retry}
                      onSign={sign}
                    />
                  </Panel>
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
              {...flight}
              onDone={() => setFlight(undefined)}
            />,
            document.body,
          )
        : null}
    </>
  );
}

// Phones get a sheet within thumb reach; larger screens a centered dialog.
function dialogMotion(desktop: boolean, reducedMotion: boolean) {
  if (reducedMotion)
    return {
      initial: { opacity: 0 },
      animate: { opacity: 1 },
      exit: { opacity: 0, transition: { duration: 0.12 } },
      transition: { duration: 0.18 },
    };
  const hidden = desktop
    ? { opacity: 0, scale: 0.96 }
    : { opacity: 1, y: "100%" };
  return {
    initial: hidden,
    animate: { opacity: 1, scale: 1, y: 0 },
    exit: {
      ...hidden,
      transition: { type: "spring" as const, bounce: 0, duration: 0.24 },
    },
    transition: {
      type: "spring" as const,
      bounce: 0,
      duration: desktop ? 0.32 : 0.42,
    },
  };
}

function Panel({
  active,
  className,
  children,
}: {
  active: boolean;
  className?: string;
  children: ReactNode;
}) {
  return (
    <div
      inert={!active}
      className={cn(
        "absolute inset-0 transition-opacity duration-200 ease-out",
        !active && "opacity-0 duration-150",
        className,
      )}
    >
      {children}
    </div>
  );
}

function IconButton({
  label,
  onClick,
  children,
}: {
  label: string;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      onClick={onClick}
      className="text-muted-foreground hover:text-foreground focus-visible:ring-ring [@media(hover:hover)]:hover:bg-muted grid size-9 place-items-center rounded-xl transition-[scale,background-color,color] duration-150 outline-none focus-visible:ring-2 active:scale-[0.94] [&_svg]:size-[18px]"
    >
      {children}
    </button>
  );
}

function WalletList({
  connection,
  travelingId,
  onPick,
  onQr,
  onLogin,
}: {
  connection: WalletConnection;
  travelingId?: string;
  onPick: (wallet: WalletOption, logo: Element) => void;
  onQr: () => void;
  onLogin: (select: () => void) => void;
}) {
  const { wallets, qr, logins = [] } = connection;
  const hint = "text-muted-foreground ml-auto text-[13px] font-normal";
  return (
    <div className="flex flex-col px-2.5 pb-3">
      {wallets.map((wallet) => {
        const logo = (
          <span
            data-logo
            className={cn(
              "size-9 shrink-0",
              wallet.id === travelingId && "invisible",
            )}
          >
            <WalletLogo wallet={wallet} className="size-full" />
          </span>
        );
        return !wallet.installed && wallet.installUrl ? (
          <a
            key={wallet.id}
            href={wallet.installUrl}
            target="_blank"
            rel="noreferrer"
            aria-label={`Get ${wallet.name}`}
            className={rowClass}
          >
            {logo}
            <span className="truncate">{wallet.name}</span>
            <span className={hint}>Get</span>
          </a>
        ) : (
          <button
            key={wallet.id}
            type="button"
            onClick={(event) => {
              const mark = event.currentTarget.querySelector("[data-logo]");
              if (mark) onPick(wallet, mark);
            }}
            className={rowClass}
          >
            {logo}
            <span className="truncate">{wallet.name}</span>
            {wallet.installed ? <span className={hint}>Installed</span> : null}
          </button>
        );
      })}
      {wallets.length > 0 && (qr || logins.length > 0) ? (
        <div className="bg-border mx-2.5 my-2 h-px shrink-0" />
      ) : null}
      {qr ? (
        <button
          type="button"
          onClick={onQr}
          // Pointless on the phone that would have to scan it.
          className={cn(rowClass, "[@media(hover:none)]:hidden")}
        >
          <RowIcon>
            <Smartphone />
          </RowIcon>
          Use a phone wallet
          <span className={hint}>QR code</span>
        </button>
      ) : null}
      {logins.map((login) => (
        <button
          key={login.id}
          type="button"
          onClick={() => onLogin(login.onSelect)}
          className={rowClass}
        >
          <RowIcon>{login.icon ?? login.label.slice(0, 1)}</RowIcon>
          {login.label}
        </button>
      ))}
    </div>
  );
}

function RowIcon({ children }: { children: ReactNode }) {
  return (
    <span
      aria-hidden="true"
      className="bg-muted text-foreground grid size-9 shrink-0 place-items-center rounded-[28%] transition-colors duration-150 group-hover/row:bg-transparent [&_svg]:size-[18px]"
    >
      {children}
    </span>
  );
}

function StatusText({
  connection,
  name,
  settled,
  onRetry,
  onSign,
}: {
  connection: WalletConnection;
  name: string;
  settled: boolean;
  onRetry: () => void;
  onSign: () => void;
}) {
  const { status, error } = connection;
  const [title, detail] = settled
    ? ["Connected", ""]
    : status === "error"
      ? error?.rejected
        ? ["Request cancelled", `You closed the request in ${name}.`]
        : ["Couldn’t connect", error?.message ?? "Something went wrong."]
      : status === "needs-signature"
        ? ["Sign to continue", "This proves the wallet is yours. It’s free."]
        : status === "signing"
          ? ["Check your wallet", `Sign the message in ${name}.`]
          : [`Opening ${name}`, "Confirm the connection in your wallet."];
  return (
    <>
      <div role="status">
        <p className="text-[17px] font-semibold">{title}</p>
        <p className="text-muted-foreground mt-1 min-h-5 max-w-64 text-sm text-pretty">
          {detail}
        </p>
      </div>
      {status === "error" || status === "needs-signature" ? (
        <button
          type="button"
          data-autofocus
          onClick={status === "error" ? onRetry : onSign}
          className={cn(
            primaryButton,
            "animate-in fade-in-0 slide-in-from-bottom-1 mt-5 duration-200 motion-reduce:animate-none",
          )}
        >
          {status === "error" ? "Try again" : "Sign message"}
        </button>
      ) : null}
    </>
  );
}

function AccountMenu({
  connection,
  onSwitch,
}: {
  connection: WalletConnection;
  onSwitch: () => void;
}) {
  const { address = "", balance, explorerUrl, networkName } = connection;
  const [copy, setCopy] = useState<"idle" | "copied" | "failed">("idle");

  useEffect(() => {
    if (copy === "idle") return;
    const timer = setTimeout(() => setCopy("idle"), 1600);
    return () => clearTimeout(timer);
  }, [copy]);

  return (
    <>
      <div className="px-2.5 pt-2 pb-3">
        <p
          title={address}
          className="text-muted-foreground text-[13px] tabular-nums"
        >
          {shortAddress(address)}
        </p>
        {balance ? (
          <p className="mt-0.5 truncate text-[22px] leading-tight font-semibold tracking-[-0.02em] tabular-nums">
            {balance}
          </p>
        ) : null}
      </div>
      {connection.status === "wrong-network" && connection.switchNetwork ? (
        <DropdownMenu.Item className={menuItem} onSelect={onSwitch}>
          <RefreshCw />
          Switch to {networkName ?? "network"}
        </DropdownMenu.Item>
      ) : null}
      <DropdownMenu.Item
        className={menuItem}
        onSelect={(event) => {
          event.preventDefault();
          navigator.clipboard.writeText(address).then(
            () => setCopy("copied"),
            () => setCopy("failed"),
          );
        }}
      >
        {copy === "copied" ? <Check /> : <Copy />}
        <span aria-live="polite">
          {copy === "copied"
            ? "Copied"
            : copy === "failed"
              ? "Couldn’t copy"
              : "Copy address"}
        </span>
      </DropdownMenu.Item>
      {explorerUrl ? (
        <DropdownMenu.Item
          className={menuItem}
          onSelect={() => window.open(explorerUrl, "_blank", "noopener")}
        >
          <ExternalLink />
          View on explorer
        </DropdownMenu.Item>
      ) : null}
      <DropdownMenu.Separator className="bg-border mx-2.5 my-1.5 h-px" />
      <DropdownMenu.Item className={menuItem} onSelect={connection.disconnect}>
        <LogOut />
        Disconnect
      </DropdownMenu.Item>
    </>
  );
}
