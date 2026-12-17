"use client";

import { ArrowUpDown, Loader2 } from "lucide-react";
import { AnimatePresence, motion, MotionConfig } from "motion/react";
import { useEffect, useId, useRef, useState } from "react";

import { cn } from "@/lib/utils";

import { PayCard, ReceiveCard } from "./swap-panel-cards";
import { TokenPicker } from "./swap-panel-picker";
import { QuoteSummary } from "./swap-panel-quote";
import { SlippageSettings } from "./swap-panel-settings";
import {
  CHIP,
  DEFAULT_ACCENT,
  exactNumber,
  FALLBACK_TOKEN,
  FLIP_SPRING,
  FOCUS,
  NOISE_URI,
  plainNumber,
  sanitizeNumber,
  SPRING,
  type Side,
  type SwapMode,
  type SwapQuote,
  type SwapToken,
} from "./swap-panel-utils";

export type { SwapQuote, SwapToken };

export interface SwapPanelProps {
  /** Tokens offered to pick from on each side. */
  tokens: SwapToken[];
  /** Symbol of the token on the pay side. Defaults to the first token. */
  defaultPay?: string;
  /** Symbol of the token on the receive side. Defaults to the second token. */
  defaultReceive?: string;
  /** Liquidity fee in basis points, taken from the output. */
  feeBps?: number;
  /** USD depth used to estimate price impact. */
  depthUsd?: number;
  /** Network fee label, shown in the details. */
  networkFee?: string;
  /** Venue names for the route row. */
  route?: string[];
  /** Seconds between automatic quote refreshes. */
  refreshInterval?: number;
  /** Refreshes the quote on demand. */
  onRefreshQuote?: () => void;
  /** Required for the swap button to work: without it the button stays disabled. */
  onSwap?: (quote: SwapQuote) => Promise<void> | void;
  /** Data state. Defaults to "ready". */
  status?: "ready" | "loading" | "failed" | "disconnected";
  /** Shown as a Retry button in the failed state, only when passed. */
  onRetry?: () => void;
  /** Called by the "Connect wallet" button in the disconnected state. */
  onConnect?: () => void;
  /** Any CSS background that fills the primary button. Keep it light. */
  accent?: string;
  /** Extra class name merged onto the root. */
  className?: string;
}
export default function SwapPanel({
  tokens,
  defaultPay,
  defaultReceive,
  feeBps = 30,
  depthUsd = 2_000_000,
  networkFee = "~$0.01",
  route = ["Best route"],
  refreshInterval = 15,
  onRefreshQuote,
  onSwap,
  status = "ready",
  onRetry,
  onConnect,
  accent = DEFAULT_ACCENT,
  className,
}: SwapPanelProps) {
  const uid = useId();
  const detailsId = `${uid}-details`;
  const limitId = `${uid}-limit`;
  const pickerTitleId = `${uid}-picker-title`;

  const [paySymbol, setPaySymbol] = useState<string | null>(
    () => defaultPay ?? null,
  );
  const [receiveSymbol, setReceiveSymbol] = useState<string | null>(
    () => defaultReceive ?? null,
  );
  const paySym = paySymbol ?? tokens[0]?.symbol ?? FALLBACK_TOKEN.symbol;
  const receiveSym =
    (receiveSymbol !== paySym ? receiveSymbol : null) ??
    (defaultReceive !== paySym ? defaultReceive : undefined) ??
    tokens.find((t) => t.symbol !== paySym)?.symbol ??
    FALLBACK_TOKEN.symbol;
  const pay = tokens.find((token) => token.symbol === paySym) ?? FALLBACK_TOKEN;
  const receive =
    tokens.find((token) => token.symbol === receiveSym) ?? FALLBACK_TOKEN;
  // Pin each side once it resolves to a listed token, so a reordered list cannot flip it.
  if (paySymbol === null && tokens.some((t) => t.symbol === paySym))
    setPaySymbol(paySym);
  if (receiveSymbol === null && tokens.some((t) => t.symbol === receiveSym))
    setReceiveSymbol(receiveSym);

  const [mode, setMode] = useState<SwapMode>("market");
  const [amount, setAmount] = useState("");
  const [limitInput, setLimitInput] = useState<string | null>(null);
  const [slippage, setSlippage] = useState(0.5);
  const [picker, setPicker] = useState<Side | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [flips, setFlips] = useState(0);
  const [swapState, setSwapState] = useState<
    "idle" | "pending" | "success" | "error"
  >("idle");

  const searchRef = useRef<HTMLInputElement>(null);
  const payTriggerRef = useRef<HTMLButtonElement>(null);
  const receiveTriggerRef = useRef<HTMLButtonElement>(null);
  const successTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const cancelSuccessReset = () => {
    if (successTimer.current) {
      clearTimeout(successTimer.current);
      successTimer.current = null;
    }
  };
  const leaveSuccess = () => {
    cancelSuccessReset();
    if (swapState === "success") setAmount("");
  };

  const fee = Math.min(Math.max(feeBps, 0), 10_000) / 10_000;
  const amountIn = Number.parseFloat(amount) || 0;
  const hasAmount = amountIn > 0;
  const marketRate =
    pay.price > 0 && receive.price > 0 ? pay.price / receive.price : 0;
  const marketLimit = Number(plainNumber(marketRate)) || 0;
  const parsedLimit = Number.parseFloat(limitInput ?? "");
  const targetPrice = limitInput === null ? marketLimit : parsedLimit;
  const invalidLimit =
    mode === "limit" &&
    limitInput !== null &&
    !(Number.isFinite(parsedLimit) && parsedLimit > 0);
  const rate = mode === "limit" ? targetPrice : marketRate;
  const amountOut =
    hasAmount && Number.isFinite(rate) && rate > 0
      ? amountIn * rate * (1 - fee)
      : 0;
  const usdIn = amountIn * pay.price;
  const priceImpact = usdIn > 0 ? (usdIn / (usdIn + depthUsd)) * 100 : 0;
  const minReceived = amountOut * (1 - slippage / 100);
  const loading = status === "loading";
  const failed = status === "failed";
  const disconnected = status === "disconnected";
  const locked = swapState === "pending" || loading;
  const pickerOpen = picker !== null && !loading && !failed;
  // Close the picker when the data state hides it, so it does not reopen on its own.
  const pickerHidden = loading || failed;
  const [wasPickerHidden, setWasPickerHidden] = useState(pickerHidden);
  if (pickerHidden !== wasPickerHidden) {
    setWasPickerHidden(pickerHidden);
    if (pickerHidden) setPicker(null);
  }
  const progress = failed || disconnected ? "idle" : swapState;
  const insufficient =
    status === "ready" && pay.balance !== undefined && amountIn > pay.balance;
  const interval = Math.max(1, refreshInterval);
  const outDecimals = receive.decimals ?? 6;

  // Focus the picker's search field when it opens.
  useEffect(() => {
    if (!pickerOpen) return;
    const frame = requestAnimationFrame(() => searchRef.current?.focus());
    return () => cancelAnimationFrame(frame);
  }, [pickerOpen]);

  useEffect(
    () => () => {
      if (successTimer.current) clearTimeout(successTimer.current);
    },
    [],
  );

  const openPicker = (side: Side) => {
    setSearchQuery("");
    setPicker(side);
  };

  const closePicker = () => {
    const trigger =
      picker === "pay" ? payTriggerRef.current : receiveTriggerRef.current;
    setPicker(null);
    requestAnimationFrame(() => trigger?.focus());
  };

  const selectToken = (next: SwapToken) => {
    if (!pickerOpen || locked) return;
    if (picker === "pay") {
      if (next.symbol === receiveSym) {
        setPaySymbol(receiveSym);
        setReceiveSymbol(paySym);
      } else {
        setReceiveSymbol(receiveSym);
        setPaySymbol(next.symbol);
      }
    } else if (picker === "receive") {
      if (next.symbol === paySym) {
        setReceiveSymbol(paySym);
        setPaySymbol(receiveSym);
      } else {
        setReceiveSymbol(next.symbol);
      }
    }
    setLimitInput(null);
    leaveSuccess();
    setSwapState("idle");
    closePicker();
  };

  const flip = () => {
    setPaySymbol(receiveSym);
    setReceiveSymbol(paySym);
    setLimitInput(null);
    leaveSuccess();
    setSwapState("idle");
    setFlips((count) => count + 1);
  };

  const quoteReady =
    pay !== FALLBACK_TOKEN &&
    receive !== FALLBACK_TOKEN &&
    pay.symbol !== receive.symbol &&
    Number.isFinite(amountOut) &&
    amountOut > 0;
  const disabled = disconnected
    ? !onConnect
    : status !== "ready" ||
      !onSwap ||
      !hasAmount ||
      insufficient ||
      swapState === "pending" ||
      swapState === "success" ||
      !quoteReady ||
      invalidLimit;
  const action = mode === "limit" ? "Place limit order" : "Swap";
  const label = disconnected
    ? "Connect wallet"
    : failed
      ? action
      : progress === "pending"
        ? "Swapping…"
        : progress === "success"
          ? "Swapped"
          : progress === "error"
            ? "Try again"
            : loading
              ? action
              : !hasAmount
                ? "Enter an amount"
                : insufficient
                  ? `Insufficient ${pay.symbol} balance`
                  : invalidLimit
                    ? "Enter a limit price"
                    : !quoteReady
                      ? "No quote available"
                      : action;

  const handleSwap = async () => {
    if (disabled) return;
    if (disconnected) return onConnect?.();
    if (!onSwap) return;
    cancelSuccessReset();
    setSwapState("pending");
    const quote: SwapQuote = {
      mode,
      pay,
      receive,
      amountIn,
      amountText: amount,
      amountOut,
      minReceived,
      slippage,
      ...(mode === "limit" ? { limitPrice: targetPrice } : {}),
    };
    try {
      await onSwap(quote);
      setSwapState("success");
      if (successTimer.current) clearTimeout(successTimer.current);
      successTimer.current = setTimeout(() => {
        setAmount("");
        setSwapState("idle");
      }, 1600);
    } catch {
      setSwapState("error");
    }
  };

  const currentPickerToken = picker === "pay" ? pay : receive;

  const setPayAmount = (value: string) => {
    setAmount(value);
    cancelSuccessReset();
    if (swapState === "success" || swapState === "error") {
      setSwapState("idle");
    }
  };

  const fillBalance = (fraction: number) => {
    if (pay.balance === undefined) return;
    setPayAmount(exactNumber(pay.balance * fraction));
  };

  return (
    <MotionConfig reducedMotion="user">
      <section
        aria-label="Token swap"
        className={cn(
          "bg-card text-card-foreground border-border/70 relative isolate w-full max-w-[420px] rounded-[28px] border p-4 shadow-[0_1px_2px_rgba(0,0,0,0.04),0_10px_24px_-12px_rgba(0,0,0,0.12),0_32px_60px_-24px_rgba(0,0,0,0.16)] max-[400px]:rounded-[24px] max-[400px]:p-3.5 dark:ring-1 dark:ring-white/10",
          className,
        )}
      >
        {/* Failed keeps the body's space, unseen, so nothing shifts. */}
        <div
          inert={pickerOpen || undefined}
          aria-busy={loading || undefined}
          className={cn(failed && "invisible")}
        >
          <div className="flex items-center justify-between gap-2">
            <div
              role="group"
              aria-label="Order type"
              className="bg-muted/60 relative flex items-center gap-0.5 rounded-full p-1"
            >
              {(["market", "limit"] as const).map((item) => (
                <button
                  key={item}
                  type="button"
                  aria-pressed={mode === item}
                  disabled={locked}
                  onClick={() => {
                    if (locked) return;
                    leaveSuccess();
                    setMode(item);
                    setSwapState("idle");
                  }}
                  className={cn(
                    "relative rounded-full px-4 py-1.5 text-[13px] font-medium transition-[transform,background-color,color] duration-100 ease-out active:scale-[0.97] disabled:pointer-events-none disabled:opacity-50",
                    FOCUS,
                  )}
                >
                  {mode === item && (
                    <motion.span
                      layoutId={`sp-tab-${uid}`}
                      transition={SPRING}
                      className="border-border/70 bg-card dark:bg-muted absolute inset-0 rounded-full border"
                    />
                  )}
                  <span
                    className={cn(
                      "relative",
                      mode === item
                        ? "text-foreground"
                        : "text-muted-foreground hover:text-foreground",
                    )}
                  >
                    {item === "market" ? "Market" : "Limit"}
                  </span>
                </button>
              ))}
            </div>

            <SlippageSettings
              uid={uid}
              slippage={slippage}
              setSlippage={setSlippage}
              disabled={locked}
            />
          </div>

          <AnimatePresence initial={false}>
            {mode === "limit" && (
              <motion.div
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: "auto", opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                transition={SPRING}
                className="overflow-hidden"
              >
                <div className="border-border/60 bg-muted/50 mt-3 rounded-[18px] border p-3">
                  <div className="flex items-center justify-between gap-2">
                    <label
                      htmlFor={limitId}
                      className="text-muted-foreground text-[11px] font-medium tracking-[0.14em] uppercase"
                    >
                      Sell when 1 {pay.symbol} =
                    </label>
                    <button
                      type="button"
                      onClick={() => setLimitInput(null)}
                      disabled={locked}
                      aria-label="Reset to the market rate"
                      className={CHIP}
                    >
                      Market
                    </button>
                  </div>
                  <div className="mt-1 flex items-baseline gap-1.5">
                    <input
                      id={limitId}
                      value={limitInput ?? plainNumber(marketRate)}
                      onChange={(event) => {
                        const next = sanitizeNumber(event.target.value);
                        if (next !== null) setLimitInput(next);
                      }}
                      readOnly={locked}
                      disabled={loading}
                      inputMode="decimal"
                      aria-label={`Limit price in ${receive.symbol} per ${pay.symbol}`}
                      className="disabled:bg-foreground/10 min-w-0 flex-1 bg-transparent text-xl font-semibold tracking-tight tabular-nums outline-none disabled:animate-pulse disabled:rounded disabled:text-transparent motion-reduce:animate-none"
                    />
                    <span className="text-muted-foreground text-sm font-medium">
                      {receive.symbol}
                    </span>
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          <div className="relative mt-3 flex flex-col gap-2.5">
            <PayCard
              flips={flips}
              pay={pay}
              amount={amount}
              usdIn={usdIn}
              locked={locked}
              loading={loading}
              disconnected={disconnected}
              triggerRef={payTriggerRef}
              setPayAmount={setPayAmount}
              fillBalance={fillBalance}
              onPickToken={() => openPicker("pay")}
            />

            <ReceiveCard
              flips={flips}
              receive={receive}
              amountOut={amountOut}
              outDecimals={outDecimals}
              locked={locked}
              loading={loading}
              disconnected={disconnected}
              triggerRef={receiveTriggerRef}
              onPickToken={() => openPicker("receive")}
            />

            <span className="absolute top-1/2 left-1/2 z-10 -translate-x-1/2 -translate-y-1/2">
              <motion.button
                type="button"
                onClick={flip}
                disabled={locked}
                animate={{ rotate: flips * 180 }}
                transition={FLIP_SPRING}
                whileTap={locked ? undefined : { scale: 0.92 }}
                aria-label="Switch pay and receive tokens"
                className="border-border bg-card hover:bg-muted grid size-9 place-items-center rounded-2xl border shadow-sm transition-[transform,background-color,color] duration-100 ease-out active:scale-[0.97] disabled:pointer-events-none disabled:opacity-50"
              >
                <ArrowUpDown className="size-4" />
              </motion.button>
            </span>
          </div>

          <QuoteSummary
            detailsId={detailsId}
            pay={pay}
            receive={receive}
            rate={rate}
            hasAmount={hasAmount}
            interval={interval}
            onRefreshQuote={onRefreshQuote}
            priceImpact={priceImpact}
            minReceived={minReceived}
            outDecimals={outDecimals}
            networkFee={networkFee}
            route={route}
            loading={loading || failed}
          />

          <div className="relative mt-3">
            <motion.div
              animate={
                progress === "error" ? { x: [0, -6, 6, -4, 4, 0] } : { x: 0 }
              }
              transition={{ duration: 0.36, ease: "easeInOut" }}
            >
              <motion.button
                type="button"
                onClick={handleSwap}
                disabled={disabled}
                whileHover={disabled ? undefined : { y: -1 }}
                whileTap={disabled ? undefined : { scale: 0.98 }}
                transition={{ type: "spring", stiffness: 400, damping: 26 }}
                className={cn(
                  "focus-visible:ring-offset-background focus-visible:ring-ring relative isolate flex h-14 w-full items-center justify-center overflow-hidden rounded-full text-sm font-semibold tracking-tight shadow-[inset_0_1px_0_rgba(255,255,255,0.55),inset_0_-10px_18px_-10px_rgba(15,23,42,0.18)] focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:outline-none",
                  accent === DEFAULT_ACCENT
                    ? "text-primary-foreground"
                    : "text-neutral-950",
                  disabled && "cursor-not-allowed opacity-60 saturate-50",
                )}
              >
                <span
                  aria-hidden
                  className="absolute inset-0"
                  style={{ background: accent }}
                />
                <span
                  aria-hidden
                  className="pointer-events-none absolute inset-0 opacity-80 mix-blend-overlay"
                  style={{
                    backgroundImage: `url("${NOISE_URI}")`,
                    backgroundSize: "120px",
                  }}
                />
                <span className="relative z-10 flex items-center justify-center gap-2">
                  {progress === "pending" && (
                    <Loader2 className="size-4 animate-spin motion-reduce:animate-none" />
                  )}
                  {progress === "success" && (
                    <motion.svg
                      viewBox="0 0 24 24"
                      className="size-4"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth={3}
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      transition={{ duration: 0.35, ease: "easeOut" }}
                    >
                      <motion.path
                        d="M5 12.5l4.5 4.5L19 7.5"
                        initial={{ pathLength: 0 }}
                        animate={{ pathLength: 1 }}
                        transition={{ duration: 0.35, ease: "easeOut" }}
                      />
                    </motion.svg>
                  )}
                  <AnimatePresence mode="popLayout" initial={false}>
                    <motion.span
                      key={label}
                      initial={{ opacity: 0, y: 8, filter: "blur(3px)" }}
                      animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
                      exit={{ opacity: 0, y: -8, filter: "blur(3px)" }}
                      transition={{ type: "spring", bounce: 0, duration: 0.3 }}
                    >
                      {label}
                    </motion.span>
                  </AnimatePresence>
                </span>
              </motion.button>
            </motion.div>
          </div>
        </div>

        <span role="status" className="sr-only">
          {loading
            ? "Loading swap…"
            : failed
              ? "Couldn't load swap data."
              : disconnected
                ? "Wallet not connected"
                : progress === "success"
                  ? "Swap complete"
                  : progress === "error"
                    ? "Swap failed. Try again."
                    : ""}
        </span>

        {failed && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 px-3 text-center">
            <p className="text-muted-foreground text-sm">
              Couldn&apos;t load swap data.
            </p>
            {onRetry ? (
              <button
                type="button"
                onClick={() => {
                  setPicker(null);
                  onRetry();
                }}
                className="border-border bg-background hover:bg-muted focus-visible:outline-ring h-7 rounded-md border px-3 text-xs font-medium transition-[background-color,scale] duration-150 outline-none focus-visible:outline-2 focus-visible:outline-solid active:scale-[0.97] motion-reduce:transition-none"
              >
                Retry
              </button>
            ) : null}
          </div>
        )}

        <AnimatePresence>
          {pickerOpen && picker && (
            <TokenPicker
              key="token-picker"
              titleId={pickerTitleId}
              side={picker}
              tokens={tokens}
              current={currentPickerToken}
              disconnected={disconnected}
              searchQuery={searchQuery}
              setSearchQuery={setSearchQuery}
              searchRef={searchRef}
              onSelect={selectToken}
              onClose={closePicker}
            />
          )}
        </AnimatePresence>
      </section>
    </MotionConfig>
  );
}

export { SwapPanel };
