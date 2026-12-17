"use client";

import { AnimatePresence, motion, MotionConfig } from "motion/react";
import { useEffect, useId, useRef, useState } from "react";

import { cn } from "@/lib/utils";

import { PayBlock, ReceiveBlock } from "./snap-swap-cards";
import { DetailsBlock } from "./snap-swap-details";
import { TopRow } from "./snap-swap-order";
import { TokenPicker } from "./snap-swap-picker";
import {
  DEFAULT_COLORS,
  demoHops,
  DEPTH_USD,
  exactNumber,
  exceedsBalance,
  FALLBACK_TOKEN,
  FEE,
  FOCUS,
  formatAmount,
  INTRO,
  PIECE,
  QUOTE_TIMEOUT_MS,
  type Side,
  type SnapSwapColors,
  type SnapSwapHop,
  type SnapSwapMode,
  type SnapSwapOrder,
  type SnapSwapQuote,
  type SnapSwapQuoteRequest,
  type SnapSwapToken,
  type SwapState,
} from "./snap-swap-utils";

export type {
  SnapSwapColors,
  SnapSwapHop,
  SnapSwapOrder,
  SnapSwapQuote,
  SnapSwapQuoteRequest,
  SnapSwapToken,
};

export interface SnapSwapProps {
  /** Tokens the picker offers, each `{ symbol, name, logo?, price, balance?, decimals? }`. */
  tokens: SnapSwapToken[];
  /** Symbol of the token on the pay side. Defaults to the first token. */
  defaultPay?: string;
  /** Symbol of the token on the receive side. Defaults to the second token. */
  defaultReceive?: string;
  /** Block colours; each value is any CSS colour. */
  colors?: SnapSwapColors;
  /** Extra class name merged onto the root. */
  className?: string;
  /** Live quote source; on failure or when omitted the component uses its local estimate.
   *  Reject with an Error named "NoRouteError" or "PrecisionError" to show those states.
   *  An inline function is fine: the latest one is always called, and a re-render alone
   *  never restarts the request. Change `quoteSource` to switch providers. */
  getQuote?: (req: SnapSwapQuoteRequest) => Promise<SnapSwapQuote>;
  /** Name shown in the live badge, e.g. "Jupiter". */
  quoteSource?: string;
  /** Snap the blocks together the first time the card scrolls into view. */
  intro?: boolean;
  /** Required for the swap button to work: without it the button stays disabled. */
  onSwap?: (order: SnapSwapOrder) => Promise<void> | void;
  /** Data state. Defaults to "ready". */
  status?: "ready" | "loading" | "failed" | "disconnected";
  /** Shown as a Retry button in the failed state, only when passed. */
  onRetry?: () => void;
  /** Called by the "Connect wallet" button in the disconnected state. */
  onConnect?: () => void;
}

export default function SnapSwap({
  tokens,
  defaultPay,
  defaultReceive,
  colors,
  className,
  getQuote,
  quoteSource,
  intro = true,
  onSwap,
  status = "ready",
  onRetry,
  onConnect,
}: SnapSwapProps) {
  const uid = useId();
  const hasQuote = !!getQuote;
  // Quotes are keyed by source name, not function identity, so a parent that
  // re-creates `getQuote` each render keeps its quote and its debounce. The
  // prefix keeps an omitted source distinct from any explicit name.
  const provider = !hasQuote
    ? ""
    : quoteSource === undefined
      ? "default"
      : `source:${quoteSource}`;

  // Defaults must exist in `tokens`, and the two sides start distinct.
  const [paySymbol, setPaySymbol] = useState<string>(
    () =>
      tokens.find((t) => t.symbol === defaultPay)?.symbol ??
      tokens[0]?.symbol ??
      FALLBACK_TOKEN.symbol,
  );
  const [receiveSymbol, setReceiveSymbol] = useState<string>(() => {
    const initialPay =
      tokens.find((t) => t.symbol === defaultPay)?.symbol ?? tokens[0]?.symbol;
    const preferred = tokens.find(
      (t) => t.symbol === defaultReceive && t.symbol !== initialPay,
    );
    return (
      preferred?.symbol ??
      tokens.find((t) => t.symbol !== initialPay)?.symbol ??
      FALLBACK_TOKEN.symbol
    );
  });

  // Resolve the user's chosen symbols against the current `tokens` on every
  // render, so a list that fills in later (or loses a token) re-resolves.
  const pay =
    tokens.find((t) => t.symbol === paySymbol) ??
    tokens.find((t) => t.symbol === defaultPay) ??
    tokens[0] ??
    FALLBACK_TOKEN;
  const receive =
    tokens.find((t) => t.symbol === receiveSymbol && t.symbol !== pay.symbol) ??
    tokens.find(
      (t) => t.symbol === defaultReceive && t.symbol !== pay.symbol,
    ) ??
    tokens.find((t) => t.symbol !== pay.symbol) ??
    FALLBACK_TOKEN;

  const latestTokens = useRef({ pay, receive });
  const latestGetQuote = useRef(getQuote);

  useEffect(() => {
    latestTokens.current = { pay, receive };
    latestGetQuote.current = getQuote;
  });

  const pair = JSON.stringify([pay.symbol, receive.symbol]);

  const [mode, setMode] = useState<SnapSwapMode>("market");
  const [amount, setAmount] = useState("");
  const [limitInput, setLimitInput] = useState<string | null>(null);
  const [slippage, setSlippage] = useState(0.5);
  const [slippageMode, setSlippageMode] = useState<
    "auto" | "preset" | "custom"
  >("auto");
  const [customSlippage, setCustomSlippage] = useState("0.5");
  const [expiry, setExpiry] = useState<"1h" | "1d" | "7d">("1d");
  const [liveQuote, setLiveQuote] = useState<{
    quote: SnapSwapQuote;
    amount: number;
    amountText: string;
    pair: string;
    slippage: number;
    provider: string;
  } | null>(null);
  const [quoteLoading, setQuoteLoading] = useState(false);
  const [quoteError, setQuoteError] = useState<{
    kind: "noRoute" | "precision" | "failed";
    key: string;
  } | null>(null);
  // A provider switch drops the previous answer, so switching back never
  // revives an old quote; re-renders and background refreshes keep it.
  const [quoteProvider, setQuoteProvider] = useState(provider);
  if (quoteProvider !== provider) {
    setQuoteProvider(provider);
    setLiveQuote(null);
    setQuoteError(null);
  }
  const [picker, setPicker] = useState<Side | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [flips, setFlips] = useState(0);
  const [swapState, setSwapState] = useState<SwapState>("idle");

  const payTriggerRef = useRef<HTMLButtonElement>(null);
  const receiveTriggerRef = useRef<HTMLButtonElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const successTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const cancelTimers = () => {
    if (successTimer.current) {
      clearTimeout(successTimer.current);
      successTimer.current = null;
    }
  };

  useEffect(() => {
    return () => cancelTimers();
  }, []);

  // The picker unmounts while loading or failed, so focus must follow its
  // remount, not just the picker opening.
  const pickerVisible = !!picker && status !== "loading" && status !== "failed";
  useEffect(() => {
    if (!pickerVisible) return;
    const frame = requestAnimationFrame(() => searchRef.current?.focus());
    return () => cancelAnimationFrame(frame);
  }, [picker, pickerVisible]);

  // live quote effect (only when getQuote is provided and mode is "market")
  useEffect(() => {
    if (!hasQuote || mode !== "market") {
      return;
    }
    let cancelled = false;
    let inFlight: AbortController | null = null;
    let debounceTimer: ReturnType<typeof setTimeout> | null = null;
    let intervalId: ReturnType<typeof setInterval> | null = null;

    const typed = (Number.parseFloat(amount) || 0) > 0;
    const requestAmount = typed ? Number.parseFloat(amount) : 1;
    const amountText = typed ? amount : "1";

    const doFetch = (background: boolean) => {
      const tokens = latestTokens.current;
      const fetchQuote = latestGetQuote.current;
      if (
        !fetchQuote ||
        JSON.stringify([tokens.pay.symbol, tokens.receive.symbol]) !== pair
      )
        return;
      // A refresh never cancels a request that is still running.
      if (cancelled || inFlight) return;
      const c = new AbortController();
      inFlight = c;
      let timedOut = false;
      const deadline = setTimeout(() => {
        timedOut = true;
        if (inFlight === c) inFlight = null;
        if (!cancelled) {
          setQuoteError({
            kind: "failed",
            key: `${provider}|${pair}|${amountText}|${slippage}`,
          });
          setQuoteLoading(false);
        }
        c.abort();
      }, QUOTE_TIMEOUT_MS);
      if (!background) setQuoteLoading(true);
      // Promise.resolve().then also routes a synchronous throw to .catch.
      Promise.resolve()
        .then(() =>
          fetchQuote({
            pay: tokens.pay,
            receive: tokens.receive,
            amount: requestAmount,
            amountText,
            slippage,
            signal: c.signal,
          }),
        )
        .then((q) => {
          if (cancelled || timedOut || c.signal.aborted) return;
          setLiveQuote({
            quote: q,
            amount: requestAmount,
            amountText,
            pair,
            slippage,
            provider,
          });
          setQuoteError(null);
          setQuoteLoading(false);
        })
        .catch((err) => {
          if (cancelled || timedOut || c.signal.aborted) return;
          const name = err instanceof Error ? err.name : "";
          const kind =
            name === "NoRouteError"
              ? "noRoute"
              : name === "PrecisionError"
                ? "precision"
                : null;
          setQuoteError({
            kind: kind ?? "failed",
            key: `${provider}|${pair}|${amountText}|${slippage}`,
          });
          setQuoteLoading(false);
          console.debug("SnapSwap quote failed", err);
        })
        .finally(() => {
          clearTimeout(deadline);
          if (inFlight === c) inFlight = null;
        });
    };

    debounceTimer = setTimeout(() => {
      doFetch(false);
      intervalId = setInterval(() => {
        if (
          typeof document !== "undefined" &&
          document.visibilityState === "visible"
        ) {
          doFetch(true);
        }
      }, 15000);
    }, 400);

    return () => {
      cancelled = true;
      if (debounceTimer) clearTimeout(debounceTimer);
      if (intervalId) clearInterval(intervalId);
      inFlight?.abort();
      setQuoteLoading(false);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hasQuote, provider, mode, pay.symbol, receive.symbol, amount, slippage]);

  const amountIn = Number.parseFloat(amount) || 0;
  const hasAmount = amountIn > 0;
  const marketRate =
    pay.price > 0 && receive.price > 0 ? pay.price / receive.price : 0;
  const parsedLimit = Number.parseFloat(limitInput ?? "");
  const targetPrice = limitInput === null ? marketRate : parsedLimit;
  const invalidLimit =
    mode === "limit" &&
    limitInput !== null &&
    !(Number.isFinite(parsedLimit) && parsedLimit > 0);

  // A live quote only counts for the request it answered: same pair and
  // slippage (and, for amounts, the same amount). It stays live through a
  // background refresh because those inputs do not change.
  const requestText = hasAmount ? amount : "1";
  const requestKey = `${provider}|${pair}|${requestText}|${slippage}`;
  const failedHere =
    !!getQuote && mode === "market" && quoteError?.key === requestKey;
  const live =
    !!getQuote &&
    mode === "market" &&
    !failedHere &&
    !!liveQuote &&
    liveQuote.pair === pair &&
    liveQuote.slippage === slippage &&
    liveQuote.provider === provider;
  const quoteFresh =
    live && !!liveQuote && liveQuote.amountText === requestText;
  const amountsMatch = quoteFresh && hasAmount;
  const activeError =
    failedHere && quoteError && quoteError.kind !== "failed"
      ? quoteError.kind
      : null;
  const awaitingLive =
    !!getQuote && mode === "market" && !failedHere && !quoteFresh;
  const hops =
    quoteFresh && liveQuote
      ? liveQuote.quote.hops
      : awaitingLive
        ? []
        : demoHops(pay.symbol, receive.symbol);
  const awaitingQuote = awaitingLive && hasAmount;
  const liveRate =
    live && liveQuote ? liveQuote.quote.amountOut / liveQuote.amount : null;

  const rate =
    mode === "limit"
      ? targetPrice
      : live && liveRate !== null
        ? liveRate
        : marketRate;

  const amountOut = (() => {
    if (!hasAmount || !Number.isFinite(rate) || rate <= 0) return 0;
    if (mode === "limit") return amountIn * rate * (1 - FEE);
    if (live && amountsMatch && liveQuote) return liveQuote.quote.amountOut;
    if (live) return amountIn * rate;
    return amountIn * rate * (1 - FEE);
  })();

  const usdIn = amountIn * pay.price;
  const priceImpact =
    live && amountsMatch && liveQuote
      ? liveQuote.quote.priceImpact
      : usdIn > 0
        ? (usdIn / (usdIn + DEPTH_USD)) * 100
        : 0;
  const minReceived =
    live && amountsMatch && liveQuote
      ? liveQuote.quote.minReceived
      : amountOut * (1 - slippage / 100);
  // A live source is set up but has not answered this pair yet: show a
  // neutral route instead of flashing the estimate before the real one.
  const routeGroups: { from: string; to: string; hops: SnapSwapHop[] }[] = [];
  for (const h of hops) {
    const last = routeGroups[routeGroups.length - 1];
    if (last && last.from === h.from && last.to === h.to) last.hops.push(h);
    else routeGroups.push({ from: h.from, to: h.to, hops: [h] });
  }
  // Sequential when every leg starts where the previous one ended;
  // otherwise the route splits into parallel branches.
  const sequential = routeGroups.every(
    (g, i) => i === 0 || g.from === routeGroups[i - 1].to,
  );
  const split = !sequential || routeGroups.some((g) => g.hops.length > 1);
  const outDecimals = receive.decimals ?? 6;
  const quoteReady =
    pay !== FALLBACK_TOKEN &&
    receive !== FALLBACK_TOKEN &&
    pay.symbol !== receive.symbol &&
    Number.isFinite(amountOut) &&
    amountOut > 0;

  const loading = status === "loading";
  const failed = status === "failed";
  const disconnected = status === "disconnected";
  const locked = swapState === "pending" || loading;
  // Swap progress only shows while the data is usable.
  const progress = status === "ready" ? swapState : "idle";
  const insufficient =
    status === "ready" &&
    pay.balance !== undefined &&
    exceedsBalance(amount, pay.balance, pay.decimals);

  const disabled = disconnected
    ? !onConnect
    : status !== "ready" ||
      !onSwap ||
      !hasAmount ||
      insufficient ||
      swapState === "pending" ||
      swapState === "success" ||
      !quoteReady ||
      invalidLimit ||
      activeError !== null ||
      awaitingQuote;
  const action = mode === "limit" ? `Place limit order · ${expiry}` : "Swap";
  // No wallet is connected, so the action asks the host to connect instead.
  const label = disconnected
    ? "Connect wallet"
    : status !== "ready"
      ? action
      : progress === "pending"
        ? mode === "limit"
          ? "Placing order…"
          : "Swapping…"
        : progress === "success"
          ? mode === "limit"
            ? "Order placed"
            : "Swapped"
          : progress === "error" && activeError === null
            ? "Try again"
            : !hasAmount
              ? "Enter an amount"
              : insufficient
                ? `Insufficient ${pay.symbol}`
                : invalidLimit
                  ? "Enter a limit price"
                  : activeError === "noRoute"
                    ? "No route found"
                    : activeError === "precision"
                      ? "Too many decimals"
                      : awaitingQuote
                        ? "Fetching quote…"
                        : !quoteReady
                          ? "Enter an amount"
                          : action;

  const receiveAmountText = formatAmount(amountOut, outDecimals);
  const vsMarket =
    marketRate > 0 && Number.isFinite(targetPrice)
      ? ((targetPrice - marketRate) / marketRate) * 100
      : 0;

  // handlers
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

  const selectToken = (next: SnapSwapToken) => {
    if (picker === "pay") {
      if (next.symbol === receive.symbol) {
        setPaySymbol(receive.symbol);
        setReceiveSymbol(pay.symbol);
      } else {
        setPaySymbol(next.symbol);
      }
    } else if (picker === "receive") {
      if (next.symbol === pay.symbol) {
        setReceiveSymbol(pay.symbol);
        setPaySymbol(receive.symbol);
      } else {
        setReceiveSymbol(next.symbol);
      }
    }
    setLimitInput(null);
    cancelTimers();
    setSwapState("idle");
    if (swapState === "success") setAmount("");
    closePicker();
  };

  const flip = () => {
    cancelTimers();
    setPaySymbol(receive.symbol);
    setReceiveSymbol(pay.symbol);
    setLimitInput(null);
    setSwapState("idle");
    if (swapState === "success") setAmount("");
    setFlips((c) => c + 1);
  };

  const setPayAmount = (value: string) => {
    cancelTimers();
    setAmount(value);
    if (swapState !== "pending") setSwapState("idle");
  };

  const fillBalance = (fraction: number) => {
    if (pay.balance === undefined) return;
    if (fraction < 1) {
      const d = pay.decimals ?? 6;
      const [w, f = ""] = exactNumber(pay.balance).split(".");
      const units =
        BigInt((w || "0") + f.padEnd(d, "0").slice(0, d)) / BigInt(2);
      if (units === BigInt(0)) {
        setPayAmount("");
        return;
      }
      const whole = units / BigInt(10 ** d);
      const frac = units % BigInt(10 ** d);
      const fracStr = frac.toString().padStart(d, "0").replace(/0+$/, "");
      const result = fracStr ? `${whole}.${fracStr}` : `${whole}`;
      setPayAmount(result);
    } else {
      setPayAmount(exactNumber(pay.balance));
    }
  };

  const handleMode = (next: SnapSwapMode) => {
    if (locked || next === mode) return;
    cancelTimers();
    setMode(next);
    setSwapState("idle");
    setLimitInput(null);
  };

  const handleSwap = async () => {
    if (disabled) return;
    if (disconnected) return onConnect?.();
    if (!onSwap) return;
    cancelTimers();
    setSwapState("pending");
    const quote: SnapSwapOrder = {
      mode,
      pay,
      receive,
      amountIn,
      amountText: amount,
      amountOut,
      minReceived,
      priceImpact,
      hops,
      slippage,
      ...(mode === "limit" ? { limitPrice: targetPrice, expiry } : {}),
    };
    try {
      await onSwap(quote);
      setSwapState("success");
      successTimer.current = setTimeout(() => {
        setAmount("");
        setSwapState("idle");
        successTimer.current = null;
      }, 1600);
    } catch {
      setSwapState("error");
    }
  };

  const currentPickerToken = picker === "pay" ? pay : receive;

  const colorVars = {
    "--ss-order": colors?.order ?? DEFAULT_COLORS.order,
    "--ss-slippage": colors?.slippage ?? DEFAULT_COLORS.slippage,
    "--ss-pay": colors?.pay ?? DEFAULT_COLORS.pay,
    "--ss-receive": colors?.receive ?? DEFAULT_COLORS.receive,
    "--ss-details": colors?.details ?? DEFAULT_COLORS.details,
    "--ss-action": colors?.action ?? DEFAULT_COLORS.action,
    "--ss-frame": "var(--background)",
  } as React.CSSProperties;

  return (
    <MotionConfig reducedMotion="user">
      <motion.div
        variants={INTRO}
        initial={intro ? "hidden" : false}
        whileInView="show"
        viewport={{ once: true, amount: 0.3 }}
        className={cn(
          "relative flex w-full max-w-[400px] flex-col gap-0.5 rounded-[16px] bg-[var(--ss-frame)] p-0.5",
          className,
        )}
        style={colorVars}
      >
        {/* Failed keeps the body's space, unseen, so nothing shifts. */}
        <div
          aria-busy={loading || undefined}
          className={cn("flex flex-col gap-0.5", failed && "invisible")}
        >
          <TopRow
            uid={uid}
            mode={mode}
            slippage={slippage}
            slippageMode={slippageMode}
            customSlippage={customSlippage}
            locked={locked}
            loading={loading}
            onMode={handleMode}
            onAuto={() => {
              setSlippageMode("auto");
              setSlippage(0.5);
            }}
            onPreset={(preset) => {
              setSlippageMode("preset");
              setSlippage(preset);
            }}
            onCustom={(raw) => {
              setCustomSlippage(raw);
              const next = Number.parseFloat(raw);
              if (Number.isFinite(next) && next > 0) {
                setSlippage(
                  Math.round(Math.min(50, Math.max(0.01, next)) * 100) / 100,
                );
              }
            }}
            onCustomBlur={() => setCustomSlippage(String(slippage))}
            onCustomOpen={() => {
              setSlippageMode("custom");
              setCustomSlippage(String(slippage));
            }}
          />

          {/* Pay + Receive */}
          <div className="relative flex flex-col gap-0.5">
            <PayBlock
              pay={pay}
              amount={amount}
              usdIn={usdIn}
              flips={flips}
              locked={locked}
              loading={loading}
              disconnected={disconnected}
              insufficient={insufficient}
              triggerRef={payTriggerRef}
              onAmount={setPayAmount}
              onFill={fillBalance}
              onPick={() => openPicker("pay")}
              onFlip={flip}
            />
            <ReceiveBlock
              uid={uid}
              paySymbol={pay.symbol}
              receive={receive}
              receiveAmountText={receiveAmountText}
              amountOut={amountOut}
              locked={locked}
              loading={loading}
              hasAmount={hasAmount}
              quoteLoading={quoteLoading}
              mode={mode}
              marketRate={marketRate}
              limitInput={limitInput}
              vsMarket={vsMarket}
              expiry={expiry}
              triggerRef={receiveTriggerRef}
              onLimitInput={setLimitInput}
              onExpiry={setExpiry}
              onPick={() => openPicker("receive")}
            />
          </div>

          {/* Details + Action wrapper */}
          <div className="relative z-0 flex flex-col gap-0.5">
            <DetailsBlock
              tokens={tokens}
              pay={pay}
              receive={receive}
              hops={hops}
              routeGroups={routeGroups}
              sequential={sequential}
              split={split}
              rate={rate}
              minReceived={minReceived}
              outDecimals={outDecimals}
              priceImpact={priceImpact}
              hasAmount={hasAmount}
              quoteFresh={quoteFresh}
              quoteLoading={quoteLoading}
              awaitingLive={awaitingLive}
              hasQuote={hasQuote}
              quoteSource={quoteSource}
              loading={loading}
            />

            {/* Action block */}
            <motion.button
              type="button"
              onClick={handleSwap}
              disabled={disabled}
              variants={PIECE}
              whileTap={disabled ? undefined : { scale: 0.97 }}
              aria-label={label}
              className={cn(
                "relative z-0 flex h-14 w-full items-center justify-center rounded-[14px] text-base font-semibold transition-[scale,background-color,color] duration-100 ease-out disabled:cursor-not-allowed",
                disabled
                  ? "text-neutral-950/50 dark:brightness-[0.88]"
                  : // Inverts on dark pages so the button keeps its edges.
                    "bg-neutral-950 text-white hover:bg-neutral-800 dark:bg-white dark:text-neutral-950 dark:hover:bg-neutral-200",
                FOCUS,
              )}
              style={
                disabled ? { backgroundColor: "var(--ss-action)" } : undefined
              }
            >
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
            </motion.button>
          </div>
        </div>

        <span role="status" className="sr-only">
          {loading
            ? "Loading swap…"
            : failed
              ? "Couldn't load swap data."
              : disconnected
                ? "Wallet not connected"
                : progress === "idle"
                  ? ""
                  : label}
        </span>

        {failed && (
          <div className="bg-card border-border absolute inset-0 flex flex-col items-center justify-center gap-2 rounded-[14px] border px-3 text-center">
            <p className="text-muted-foreground text-sm">
              Couldn&apos;t load swap data.
            </p>
            {onRetry ? (
              <button
                type="button"
                onClick={onRetry}
                className="border-border bg-background hover:bg-muted focus-visible:outline-ring h-7 rounded-md border px-3 text-xs font-medium transition-[background-color,scale] duration-150 outline-none focus-visible:outline-2 focus-visible:outline-solid active:scale-[0.97] motion-reduce:transition-none"
              >
                Retry
              </button>
            ) : null}
          </div>
        )}

        {/* Token sheet */}
        <AnimatePresence>
          {picker && !loading && !failed && (
            <TokenPicker
              tokens={tokens}
              current={currentPickerToken}
              disconnected={disconnected}
              searchQuery={searchQuery}
              onSearch={setSearchQuery}
              searchRef={searchRef}
              onSelect={selectToken}
              onClose={closePicker}
            />
          )}
        </AnimatePresence>
      </motion.div>
    </MotionConfig>
  );
}

export { SnapSwap };
