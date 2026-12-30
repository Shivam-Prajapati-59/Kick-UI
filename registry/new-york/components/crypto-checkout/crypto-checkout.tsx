"use client";
// The checkout card. This file holds the state and the payment steps; the drawing lives in the other files.
// - utils: types and small checks
// - parts: tiles, buttons, moving boxes and labels
// - views: coin, wallet and phone screens
// - receipt: the printed receipt
// Flow: pick a tile (chooseMethod) > press the button (press, which may first connect a wallet, switch network or refresh the price) > take the payment (pay) > your app's onPay > receipt or error.

import {
  Fragment,
  type ReactNode,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import {
  AnimatePresence,
  MotionConfig,
  motion,
  useReducedMotion,
} from "motion/react";
import { ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";
import {
  Alert,
  AutoHeight,
  CryptoIcon,
  Fold,
  MOVE,
  MethodTiles,
  Page,
  PaidRow,
  Panel,
  PayButton,
  type PayProgress,
} from "./crypto-checkout-parts";
import {
  CoinsView,
  CryptoPanel,
  PhoneView,
  WalletsView,
} from "./crypto-checkout-views";
import { isLinked, isRejection, isWrongNetwork } from "./crypto-checkout-utils";
import type {
  CheckoutCoin,
  CheckoutLine,
  CheckoutMethod,
  CheckoutReceipt,
  CryptoCheckoutProps,
} from "./crypto-checkout-utils";
import { Receipt } from "./crypto-checkout-receipt";
export type {
  CheckoutCoin,
  CheckoutLine,
  CheckoutMethod,
  CheckoutReceipt,
  CheckoutWallet,
  CheckoutWalletOption,
  CryptoCheckoutProps,
} from "./crypto-checkout-utils";

const CRYPTO = "crypto";
const PHONE = "phone";

type View = "pay" | "coins" | "wallets" | "phone";
/** Where focus goes when the card returns to pay. */
type Landing = "opener" | "pay";

type Paid = {
  receipt: CheckoutReceipt;
  title: string;
  total: string;
  details: CheckoutLine[];
  viaLabel?: string;
};

type Problem = { message: string; unsure?: boolean };

/** The error's message, or the fallback when it has none. */
const messageOf = (error: unknown, fallback: string) =>
  (error as { message?: string } | null)?.message || fallback;

/** Turns a connect error into a sentence. A rejection means the visitor cancelled. */
const connectFailure = (error: unknown) =>
  isRejection(error)
    ? "Connection cancelled. Try again."
    : messageOf(error, "Couldn’t connect. Try again.");

/** After approval, money may have moved, so never say nothing was sent. */
function cryptoFailure(error: unknown, sent: boolean): Problem {
  if (sent)
    return {
      message:
        "We couldn’t confirm this payment. Check your wallet before paying again.",
      unsure: true,
    };
  if (isRejection(error))
    return { message: "Payment cancelled. Nothing was sent." };
  return {
    message: messageOf(error, "Something went wrong. Nothing was sent."),
  };
}

/** An "unsure" warning stays until the buyer pays again. */
function keepUnsure(now: Problem | undefined) {
  return now?.unsure ? now : undefined;
}

/** A price row: the label never wraps, the value may. */
function detail(label: string, value: ReactNode, strong = false) {
  return (
    <div className={cn("flex justify-between gap-4", strong && "font-medium")}>
      <dt className={cn("shrink-0", !strong && "text-muted-foreground")}>
        {label}
      </dt>
      <dd className="min-w-0 text-right break-words">{value}</dd>
    </div>
  );
}

/**
 * The checkout card. Owns the payment state and decides which screen shows.
 * Called by your page with the coins, wallet and onPay.
 */
export function CryptoCheckout(props: CryptoCheckoutProps) {
  const {
    item,
    total,
    coins,
    wallet,
    methods = [],
    onPay,
    onCoinChange,
    onRefreshPrice,
    lines,
    receipt,
    pending,
    className,
  } = props;
  const uid = useId();
  const titleId = `${uid}-title`;
  const detailsId = `${uid}-details`;
  const reduced = useReducedMotion();
  const blur = (px: number) => (reduced ? "blur(0px)" : `blur(${px}px)`);
  // Payment: the picked method and coin, the busy steps, any problem, the price expiry and the paid receipt.
  const [method, setMethod] = useState(props.defaultMethod ?? CRYPTO);
  const [coinId, setCoinId] = useState(coins[0]?.id);
  const [busy, setBusy] = useState(false);
  const [working, setWorking] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [problem, setProblem] = useState<Problem>();
  const [paid, setPaid] = useState<Paid>();
  // Screens: the open sub-view, and where focus lands when it closes.
  const [view, setView] = useState<View>("pay");
  const [landing, setLanding] = useState<Landing>("opener");
  // Wallet: the wallet or phone being connected, and its error.
  const [picking, setPicking] = useState<string>();
  const [phone, setPhone] = useState<"start" | "wait">();
  const [expiredAt, setExpiredAt] = useState<number>();
  const [connectError, setConnectError] = useState<string>();
  const [expanded, setExpanded] = useState(false);
  // Refs, not state: `locked` flips at once, so a fast second click is stopped before the next render.
  const locked = useRef(false);
  // The button that opened the current screen. Focus returns there when the screen closes.
  const opener = useRef<HTMLElement | null>(null);
  const payRef = useRef<HTMLButtonElement>(null);
  const backRef = useRef<HTMLButtonElement>(null);
  const cardRef = useRef<HTMLDivElement>(null);
  const paidRef = useRef<HTMLDivElement>(null);
  const last = useRef<View>(view);

  const logoCoins = [
    ...new Map<string, CheckoutCoin>(
      coins.map((coin) => [coin.icon ?? coin.symbol, coin]),
    ).values(),
  ].slice(0, 3);
  // The method tiles: the parent's methods first, then Crypto when there are coins.
  const rows: CheckoutMethod[] = [
    ...methods,
    ...(coins.length
      ? [
          {
            id: CRYPTO,
            label: "Crypto",
            icon: <CryptoIcon coins={logoCoins} on={method === CRYPTO} />,
          },
        ]
      : []),
  ];
  const selected = rows.find((row) => row.id === method) ?? rows[0];
  const crypto = selected?.id === CRYPTO;
  const coin = coins.find((c) => c.id === coinId) ?? coins[0];
  const linked = isLinked(wallet);
  const wrong = linked && !!coin && isWrongNetwork(wallet, coin);
  const expired = !!coin?.expiresAt && expiredAt === coin.expiresAt;
  const low = linked && !!coin?.insufficient;
  // Right after connect() a provider can briefly report "disconnected" with no error.
  const failed =
    wallet.status === "error" ||
    (wallet.status === "disconnected" && !!wallet.error);
  const waiting = picking !== undefined || phone !== undefined;
  const connecting = waiting && !failed;
  const done = !!receipt || !!paid;
  const lineItems = lines?.length ? lines : undefined;
  const showDetails = !!lineItems && !done;
  // The receipt to print: the parent's receipt wins, else the payment made here.
  const print: Paid | undefined = receipt
    ? {
        receipt: { ...receipt, lines: receipt.lines ?? lineItems },
        title: item.name,
        total,
        viaLabel: receipt.paidWith,
        details:
          receipt.details ??
          (receipt.paidWith
            ? [{ label: "Paid with", value: receipt.paidWith }]
            : []),
      }
    : paid;
  // An expired price can always be renewed, so it wins over the other blocks.
  const blocked =
    crypto &&
    (wallet.status === "checking" ||
      (linked &&
        (expired ? !onRefreshPrice : low || (wrong && !wallet.switchNetwork))));
  const pickError =
    connectError ??
    (waiting && failed ? connectFailure(wallet.error) : undefined);
  const wrongShown = crypto && wrong && !busy && !problem?.unsure;

  // The button text, worked out from the current facts on every render. Never stored, so it cannot go stale.
  let payLabel: string;
  if (busy)
    payLabel = crypto
      ? confirming
        ? `Confirming on ${coin?.network}`
        : "Approve in your wallet"
      : "Processing";
  else if (!crypto) payLabel = selected?.action ?? `Pay ${total}`;
  else if (wallet.status === "checking") payLabel = "Checking wallet";
  else if (!linked) payLabel = "Choose a wallet";
  else if (expired)
    payLabel = onRefreshPrice ? "Get the new price" : "Price expired";
  else if (low) payLabel = `Not enough ${coin?.symbol}`;
  else if (wrong)
    payLabel = wallet.switchNetwork
      ? `Switch to ${coin?.network}`
      : `Switch to ${coin?.network} in your wallet`;
  else if (problem?.unsure) payLabel = "Pay again";
  else payLabel = `Pay ${coin?.amount} ${coin?.symbol}`;
  const progress: PayProgress = !busy ? "idle" : confirming ? "run" : "wait";

  // Set during render, not in an effect, so the card never paints the old view.
  if (picking && linked && wallet.wallet?.id === picking) {
    setPicking(undefined);
    if (view !== "pay") {
      setLanding("pay");
      setView("pay");
    }
  }
  // A wallet can still be linked when the scan begins, so wait for that link to drop before a new one counts.
  if (phone === "start" && !linked) setPhone("wait");
  if (phone === "wait" && linked) {
    setPhone(undefined);
    if (view !== "pay") {
      setLanding("pay");
      setView("pay");
    }
  }
  // A payment that finished elsewhere ends any open view.
  if (done && (view !== "pay" || picking || phone)) {
    setPicking(undefined);
    setPhone(undefined);
    setLanding("pay");
    setView("pay");
  }
  // Moves focus when the screen changes: to the back button in a sub-view, back to the pay button or opener on return.
  useLayoutEffect(() => {
    if (last.current === view) return;
    last.current = view;
    if (view !== "pay") backRef.current?.focus();
    else if (!done)
      (landing === "pay" ? payRef.current : opener.current)?.focus();
  }, [view, landing, done]);
  // Move focus to the status row after it finishes opening, but only after a payment in this mount.
  const armed = useRef(false);
  useEffect(() => {
    if (!done) armed.current = true;
  }, [done]);
  const focusPaid = () => {
    if (!armed.current) return;
    armed.current = false;
    // With reduced motion the row completes a frame before it is visible.
    requestAnimationFrame(() => {
      const active = document.activeElement;
      if (active === document.body || cardRef.current?.contains(active))
        paidRef.current?.focus({ preventScroll: true });
    });
  };

  /** Changes the screen. Does nothing when it is already open. `land` says where focus goes on return. */
  const swap = (next: View, land: Landing = "opener") => {
    if (next === view) return;
    setLanding(land);
    setView(next);
  };
  /** Opens the wallet list and remembers the button that opened it, so focus can return there. */
  const openWallets = (from: HTMLElement | null) => {
    opener.current = from;
    swap("wallets");
  };
  /** Opens the coin list. Not while a payment runs, after it is done, or while the content has its own payment running. */
  const openCoins = (from: HTMLElement) => {
    if (busy || working || done || pending) return;
    opener.current = from;
    swap("coins");
  };
  /** Leaves any wallet or phone flow and returns to pay. Stops a connect that is still waiting. */
  const closeToPay = () => {
    if (picking || phone) wallet.reset();
    setPicking(undefined);
    setPhone(undefined);
    setConnectError(undefined);
    swap("pay");
  };
  /** Stops the phone scan and returns to the wallet list. */
  const backFromPhone = () => {
    wallet.reset();
    setPhone(undefined);
    setConnectError(undefined);
    swap("wallets");
  };
  /** The Back button and Escape. From the phone screen they go to the wallets; anywhere else, to pay. */
  const back = () => (view === "phone" ? backFromPhone() : closeToPay());
  /** Connects the chosen wallet. Picking the connected one just closes the list. Errors show on the list. */
  const pickWallet = (id: string) => {
    if (connecting) return;
    if (linked && id === wallet.wallet?.id) {
      closeToPay();
      return;
    }
    setConnectError(undefined);
    setPicking(id);
    try {
      wallet.connect(id);
    } catch (error) {
      setPicking(undefined);
      setConnectError(connectFailure(error));
    }
  };
  /** Starts the phone code. If the provider cannot start, the error shows on the wallet list instead. */
  const startPhone = () => {
    if (connecting) return;
    setConnectError(undefined);
    setPhone(linked ? "start" : "wait");
    try {
      wallet.qr?.start();
    } catch (error) {
      setPhone(undefined);
      setConnectError(connectFailure(error));
      swap("wallets");
      return;
    }
    swap("phone");
  };
  /** The wallet row under the coin. Opens the list, or disconnects first when the wallet cannot switch. */
  const changeWallet = (from: HTMLElement) => {
    if (busy || working || pending) return;
    if (!wallet.canSwitchWallet) wallet.disconnect();
    openWallets(wallet.canSwitchWallet ? from : payRef.current);
  };
  /** Picks a method tile. Only an "unsure" warning survives; other errors clear. */
  const chooseMethod = (id: string) => {
    if (busy || working || done || pending) return;
    setProblem(keepUnsure);
    setMethod(id);
  };
  /** Picks a coin, tells the parent through onCoinChange, then closes the coin list. */
  const chooseCoin = (next: CheckoutCoin) => {
    if (busy || working || done || pending) return;
    if (next.id !== coin?.id) {
      setCoinId(next.id);
      setProblem(keepUnsure);
      onCoinChange?.(next);
    }
    closeToPay();
  };

  /** Runs a new price or a network switch while the button shows it is working. Its error goes to the alert. */
  const settle = async (action: () => unknown, fallback: string) => {
    setWorking(true);
    setProblem(keepUnsure);
    try {
      await action();
    } catch (error) {
      setProblem((now) =>
        now?.unsure ? now : { message: messageOf(error, fallback) },
      );
    } finally {
      setWorking(false);
    }
  };

  /** Takes a payment: the app's onPay for a coin, or the method's own onPay for another method. */
  const pay = async (
    sold: CheckoutCoin | undefined,
    option: CheckoutMethod,
  ) => {
    if (locked.current || (!sold && !option.onPay)) return;
    // Lock first, so a second press cannot start another payment.
    locked.current = true;
    setBusy(true);
    setProblem(undefined);
    // Set by approve(); tells a failure before approval from one after it.
    let sent = false;
    const approve = () => {
      sent = true;
      setConfirming(true);
    };
    const paidWith = sold ? `${sold.amount} ${sold.symbol}` : option.label;
    try {
      // Wait for the app. approve() switches the button to its confirming label.
      const result = await (sold ? onPay(sold, approve) : option.onPay?.());
      // A receipt sets the paid state. No result (nothing was charged) changes nothing.
      if (result) {
        const via = result.paidWith ?? paidWith;
        setPaid({
          title: item.name,
          total,
          viaLabel: via,
          receipt: {
            ...result,
            paidWith: via,
            lines: result.lines ?? lineItems,
          },
          details: result.details ?? [
            { label: "Paid with", value: via },
            ...(sold ? [{ label: "Network", value: sold.network }] : []),
            ...(sold?.fee ? [{ label: "Network fee", value: sold.fee }] : []),
          ],
        });
      }
    } catch (error) {
      // Explain the failure. After approval, money may have moved, so the wording changes.
      setProblem(
        sold
          ? cryptoFailure(error, sent)
          : {
              message: messageOf(
                error,
                "The payment didn’t go through. Try again.",
              ),
            },
      );
    } finally {
      // Always unlock, even after an error.
      locked.current = false;
      setBusy(false);
      setConfirming(false);
    }
  };

  /** The one button, with many jobs. Checks each case in order and stops at the first that fits. */
  const press = (from: HTMLElement) => {
    if (busy || working || pending || !selected) return;
    // Other methods: the card takes the payment through their onPay.
    if (!crypto) {
      void pay(undefined, selected);
      return;
    }
    if (wallet.status === "checking") return;
    // No wallet yet: open the list first.
    if (!linked) {
      openWallets(from);
      return;
    }
    if (!coin) return;
    // The countdown timer can fire late, so check the clock at press time too.
    const ended =
      expired || (coin.expiresAt !== undefined && Date.now() >= coin.expiresAt);
    // The price ran out: renew it, or show it as expired.
    if (ended) {
      if (onRefreshPrice)
        void settle(
          () => onRefreshPrice(coin),
          "Couldn’t get the new price. Try again.",
        );
      else if (coin.expiresAt !== undefined) setExpiredAt(coin.expiresAt);
      return;
    }
    // Blocked cases do nothing; the button is disabled for them.
    if (low || (wrong && !wallet.switchNetwork)) return;
    // On another network: ask the wallet to switch first.
    if (wrong) {
      void settle(
        () => wallet.switchNetwork?.(coin.networkId),
        "Couldn’t switch network. Try again.",
      );
      return;
    }
    // Everything is in place: take the payment.
    void pay(coin, selected);
  };

  /** The crypto panel, shown when the Crypto tile is picked. Undefined when there are no coins. */
  const cryptoBody = coin && (
    <CryptoPanel
      coin={coin}
      coins={coins}
      linked={linked}
      walletOption={wallet.wallet}
      balance={linked ? coin.balance : undefined}
      low={low}
      counting={!done && crypto}
      expired={expired}
      onCoins={openCoins}
      onWallet={changeWallet}
      onExpire={setExpiredAt}
    />
  );

  return (
    <MotionConfig reducedMotion="user" transition={MOVE}>
      <div
        className={cn("@container relative w-full max-w-[380px]", className)}
      >
        <div
          ref={cardRef}
          className="border-border bg-card relative rounded-[20px] border p-4"
        >
          <AutoHeight on={view}>
            <motion.div
              initial={false}
              inert={view !== "pay"}
              animate={
                view === "pay"
                  ? {
                      opacity: 1,
                      filter: blur(0),
                      scale: 1,
                      visibility: "visible",
                      transition: { duration: 0.24, ease: [0.23, 1, 0.32, 1] },
                    }
                  : {
                      opacity: 0,
                      filter: blur(6),
                      scale: 0.98,
                      transitionEnd: { visibility: "hidden" },
                      transition: { duration: 0.14, ease: [0.23, 1, 0.32, 1] },
                    }
              }
              className={cn(view !== "pay" && "absolute inset-x-0 top-0")}
            >
              <div className="flex gap-3 px-1 pt-1">
                {item.image && (
                  <div className="bg-muted size-11 shrink-0 overflow-hidden rounded-[10px] *:size-full">
                    {item.image}
                  </div>
                )}
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-baseline gap-x-3">
                    <p
                      title={item.name}
                      className="line-clamp-2 min-w-0 flex-[1_1_7rem] font-semibold break-words"
                    >
                      {item.name}
                    </p>
                    <p className="shrink-0 text-xl leading-6 font-semibold tracking-tight tabular-nums">
                      {total}
                    </p>
                  </div>
                  {(item.description || showDetails) && (
                    <div className="flex items-start gap-3">
                      {item.description && (
                        <p
                          title={item.description}
                          className="text-muted-foreground line-clamp-2 min-w-0 flex-1 text-sm"
                        >
                          {item.description}
                        </p>
                      )}
                      {showDetails && (
                        <button
                          type="button"
                          aria-expanded={expanded}
                          aria-controls={detailsId}
                          onClick={() => setExpanded(!expanded)}
                          className="text-foreground focus-visible:outline-ring relative ml-auto flex shrink-0 items-center gap-0.5 rounded-md text-sm font-medium outline-none after:absolute after:-inset-2.5 focus-visible:outline-2 focus-visible:outline-offset-2"
                        >
                          Details
                          <ChevronDown
                            aria-hidden="true"
                            className={cn(
                              "size-3.5 transition-[rotate] duration-200 motion-reduce:transition-none",
                              expanded && "rotate-180",
                            )}
                          />
                        </button>
                      )}
                    </div>
                  )}
                </div>
              </div>
              {lineItems && (
                <Fold open={showDetails && expanded}>
                  <dl
                    id={detailsId}
                    className="border-border mt-3.5 space-y-1.5 border-t px-1 pt-3.5 text-sm tabular-nums"
                  >
                    {lineItems.map((line, index) => (
                      <Fragment key={`${line.label}-${index}`}>
                        {detail(line.label, line.value)}
                      </Fragment>
                    ))}
                    {detail("Total", total, true)}
                  </dl>
                </Fold>
              )}
              <Fold open={!done}>
                <fieldset disabled={busy || working} className="mt-4 min-w-0">
                  <legend className="sr-only">Payment method</legend>
                  {rows.length > 1 && (
                    <MethodTiles
                      tiles={rows}
                      selected={selected?.id ?? ""}
                      onPick={chooseMethod}
                      disabled={pending}
                    />
                  )}
                  <AutoHeight className="mt-3">
                    {rows.map((row) => (
                      <Panel key={row.id} active={row.id === selected?.id}>
                        {row.id === CRYPTO ? cryptoBody : row.content}
                      </Panel>
                    ))}
                    {problem && (
                      <Alert className="mt-3">{problem.message}</Alert>
                    )}
                    {wrongShown && (
                      <motion.p
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        transition={{ duration: 0.2 }}
                        className="text-muted-foreground mt-3 text-sm"
                      >
                        Your wallet is on another network. Switch to{" "}
                        {coin?.network} to pay.
                      </motion.p>
                    )}
                  </AutoHeight>
                </fieldset>
                {selected && (crypto || selected.onPay) && (
                  <PayButton
                    buttonRef={payRef}
                    label={payLabel}
                    locked={!busy && !crypto && !selected.action}
                    progress={progress}
                    disabled={busy || working || pending || !!blocked}
                    muted={!busy && (pending || !!blocked)}
                    onPress={press}
                  />
                )}
              </Fold>
              <PaidRow
                ref={paidRef}
                done={done}
                via={print?.viaLabel}
                onOpened={focusPaid}
              />
            </motion.div>
            <AnimatePresence mode="popLayout" initial={false}>
              {view !== "pay" && (
                <Page
                  key={view}
                  role="region"
                  aria-labelledby={titleId}
                  onKeyDown={(event) => {
                    if (event.key === "Escape") back();
                  }}
                  initial={{ opacity: 0, filter: blur(6), scale: 0.98 }}
                  animate={{
                    opacity: 1,
                    filter: blur(0),
                    scale: 1,
                    transition: { duration: 0.24, ease: [0.23, 1, 0.32, 1] },
                  }}
                  exit={{
                    opacity: 0,
                    filter: blur(6),
                    transition: { duration: 0.14, ease: [0.23, 1, 0.32, 1] },
                  }}
                >
                  {view === "coins" && coin && (
                    <CoinsView
                      titleId={titleId}
                      coins={coins}
                      value={coin.id}
                      backRef={backRef}
                      onBack={back}
                      onPick={chooseCoin}
                    />
                  )}
                  {view === "wallets" && (
                    <WalletsView
                      titleId={titleId}
                      wallets={wallet.wallets}
                      connecting={connecting ? (picking ?? PHONE) : undefined}
                      connectedId={linked ? wallet.wallet?.id : undefined}
                      error={pickError}
                      backRef={backRef}
                      onBack={back}
                      onPick={pickWallet}
                      onPhone={wallet.qr ? startPhone : undefined}
                    />
                  )}
                  {view === "phone" && (
                    <PhoneView
                      titleId={titleId}
                      uri={wallet.qr?.uri}
                      error={pickError}
                      backRef={backRef}
                      onBack={back}
                      onRetry={startPhone}
                    />
                  )}
                </Page>
              )}
            </AnimatePresence>
          </AutoHeight>
        </div>
        {print && (
          <div className="relative z-10 mx-5 -mt-5">
            <Receipt
              key={print.receipt.id}
              title={print.title}
              total={print.total}
              receipt={print.receipt}
              details={print.details}
            />
          </div>
        )}
      </div>
    </MotionConfig>
  );
}
