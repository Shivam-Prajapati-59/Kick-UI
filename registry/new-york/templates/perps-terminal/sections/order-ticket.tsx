"use client";

import { useEffect, useId, useRef, useState } from "react";
import { Check, ChevronDown, Minus, Plus, Tag } from "lucide-react";
import {
  estimateOrder,
  placeOrder,
  summary,
  validateTpSl,
  walkBook,
  TAKER_FEE,
  MAKER_FEE,
  type AccountState,
  type Book,
  type MarginMode,
  type MarketCtx,
  type OrderInput,
  type Position,
  type Side,
} from "../engine";
import {
  Signed,
  formatNumber,
  formatPct,
  formatPrice,
  formatUsd,
} from "../primitives";
import { MarginGauge } from "./account-panel";

const ORDER_TYPES = ["market", "limit", "stop-market", "stop-limit"] as const;
const SIDES = ["long", "short"] as const;
const TIFS = ["gtc", "ioc", "alo"] as const;
const SLIPPAGES = [0.005, 0.01, 0.03, 0.08];
// Sizing headroom for a long stop market, which fills at the mark and can gap
// past its trigger.
const STOP_GAP = 0.08;
const ISOLATED_ONLY = "This market is isolated only";

// Plain decimals only: `Number` would also read `0x64` (as 100) or `1e3`.
function parseDecimal(value: string): number {
  return /^(\d+\.?\d*|\.\d+)$/.test(value) ? Number(value) : NaN;
}

// A number as field text that `parseDecimal` accepts: never exponential.
function plain(n: number) {
  return formatNumber(n, { useGrouping: false, maximumSignificantDigits: 15 });
}

function toPositive(value: string): number | undefined {
  const n = parseDecimal(value);
  return Number.isFinite(n) && n > 0 ? n : undefined;
}

// Only a blank TP/SL field is unset; unusable text must fail validation.
function toLevel(value: string): number | undefined {
  return value === "" ? undefined : parseDecimal(value);
}

function isBadLevel(value: number | undefined) {
  return value !== undefined && !(Number.isFinite(value) && value > 0);
}

// The native range stays on top (invisible) for pointer, keyboard and screen
// readers; its 16px thumb matches the drawn one so positions line up.
const SLIDER_INPUT_CLASS =
  "absolute inset-0 h-full w-full cursor-pointer appearance-none bg-transparent opacity-0 [&::-webkit-slider-thumb]:size-4 [&::-webkit-slider-thumb]:appearance-none [&::-moz-range-thumb]:size-4 [&::-moz-range-thumb]:border-0";

// Keeps typed amounts numeric: digits and a single decimal point. A leading
// minus survives so it is rejected instead of silently becoming positive.
// Anything cleaning would alter (letters, exponents like `1e-3`) is preserved
// as typed so malformed text is not silently retyped as a different amount;
// validation rejects non-numbers while genuine blanks stay unset.
function numeric(raw: string) {
  const sign = raw.trimStart().startsWith("-") ? "-" : "";
  const body = raw.trimStart().replace(/^-/, "");
  const clean = body.replace(/[^\d.]/g, "");
  if (clean !== body) return raw;
  // More than one dot is not a decimal: leave malformed text untouched so it
  // can never be silently retyped as a valid amount (e.g. `1.2.3`).
  if ((clean.match(/\./g) ?? []).length > 1) return raw;
  const dot = clean.indexOf(".");
  return (
    sign +
    (dot === -1
      ? clean
      : clean.slice(0, dot + 1) + clean.slice(dot + 1).replace(/\./g, ""))
  );
}

function Slider({
  value,
  min,
  max,
  step,
  onChange,
  stops,
  ariaLabel,
  ariaValueText,
  fillClass,
  ringClass,
  disabled,
}: {
  value: number;
  min: number;
  max: number;
  step: number;
  onChange: (value: number) => void;
  stops: number[];
  ariaLabel: string;
  ariaValueText: string;
  fillClass?: string;
  ringClass?: string;
  disabled?: boolean;
}) {
  const pct =
    max > min
      ? Math.min(100, Math.max(0, ((value - min) / (max - min)) * 100))
      : 0;
  const fill = fillClass ?? "bg-(--terminal-accent)";
  const ring = ringClass ?? "border-(--terminal-accent)";
  // Centre of a 16px thumb at fraction f of the track.
  const at = (f: number) => `calc(${f} * (100% - 16px) + 8px)`;
  return (
    <div className="group relative flex h-6 min-w-0 flex-1 items-center">
      <div
        aria-hidden="true"
        className="bg-muted absolute inset-x-0 h-1 rounded-full"
      />
      <div
        aria-hidden="true"
        className={`absolute left-0 h-1 rounded-full ${fill}`}
        style={{ width: at(pct / 100) }}
      />
      {stops.map((stop) => {
        const f = max > min ? (stop - min) / (max - min) : 0;
        return (
          <span
            key={stop}
            aria-hidden="true"
            className={`absolute size-1 -translate-x-1/2 rounded-full transition-colors duration-150 ${
              stop <= value ? "bg-background/70" : "bg-(--terminal-subtle)"
            }`}
            style={{ left: at(Math.min(1, Math.max(0, f))) }}
          />
        );
      })}
      <span
        aria-hidden="true"
        className={`bg-background pointer-events-none absolute size-4 -translate-x-1/2 rounded-full border-2 shadow-sm transition-[scale,box-shadow] duration-150 ease-out group-active:scale-115 group-has-[:focus-visible]:ring-4 group-has-[:focus-visible]:ring-(--terminal-accent)/30 motion-reduce:transition-none ${ring}`}
        style={{ left: at(pct / 100) }}
      />
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        disabled={disabled}
        aria-label={ariaLabel}
        aria-valuetext={ariaValueText}
        onChange={(event) => onChange(Number(event.target.value))}
        className={SLIDER_INPUT_CLASS}
      />
    </div>
  );
}

function Toggle({
  checked,
  onChange,
  label,
}: {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label: string;
}) {
  return (
    <label className="relative flex cursor-pointer items-center gap-2 rounded-md select-none has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-(--terminal-accent)">
      <input
        type="checkbox"
        checked={checked}
        onChange={(event) => onChange(event.target.checked)}
        className="sr-only"
      />
      <span
        aria-hidden="true"
        className={`grid size-4 place-items-center rounded-[5px] border transition-colors ${
          checked
            ? "border-(--terminal-accent) bg-(--terminal-accent)"
            : "border-border bg-transparent"
        }`}
      >
        <Check
          aria-hidden="true"
          className={`size-3 text-white transition-transform duration-150 motion-reduce:transition-none ${
            checked ? "scale-100" : "scale-0"
          }`}
          strokeWidth={3}
        />
      </span>
      <span className="text-muted-foreground text-xs">{label}</span>
    </label>
  );
}

export function OrderTicket({
  coin,
  szDecimals,
  maxLeverage,
  noCross = false,
  markPx,
  book,
  account,
  available,
  limitPx,
  kind = "perp",
  label,
  marks,
  onPlace,
}: {
  coin: string;
  /** Display name when it differs from the market id, e.g. `TSLA` for `xyz:TSLA`. */
  label?: string;
  /** Live marks for every market, so margin checks match the account panel. */
  marks?: Record<string, number>;
  szDecimals: number;
  maxLeverage: number;
  /** The market is isolated only: Cross is disabled. */
  noCross?: boolean;
  markPx: number;
  book?: Book;
  account: AccountState;
  available: number;
  limitPx?: number | null;
  kind?: "perp" | "spot";
  onPlace: (input: OrderInput, ctx: MarketCtx) => string | undefined;
}) {
  const uid = useId();
  const spot = kind === "spot";
  const [side, setSide] = useState<Side>("long");
  const [marginMode, setMarginMode] = useState<MarginMode>("cross");
  const [leverage, setLeverage] = useState(() => Math.min(10, maxLeverage));
  const [leverageOpen, setLeverageOpen] = useState(false);
  const [orderType, setOrderType] = useState<
    "market" | "limit" | "stop-market" | "stop-limit"
  >("market");
  const [limitPxStr, setLimitPxStr] = useState("");
  const [triggerPxStr, setTriggerPxStr] = useState("");
  const [sizeStr, setSizeStr] = useState("");
  // The lot count behind a USD amount filled in by the slider or unit toggle,
  // so it is not re-derived from the rounded text. Typing clears it.
  const [pickedSize, setPickedSize] = useState<number | null>(null);
  const [unit, setUnit] = useState<"coin" | "usd">("coin");
  const [reduceOnly, setReduceOnly] = useState(false);
  const [tpSl, setTpSl] = useState(false);
  const [tpStr, setTpStr] = useState("");
  const [slStr, setSlStr] = useState("");
  const [slippage, setSlippage] = useState(0.08);
  const [tif, setTif] = useState<"gtc" | "ioc" | "alo">("gtc");
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState("");
  const [sentCount, setSentCount] = useState(0);
  const statusTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (statusTimer.current) clearTimeout(statusTimer.current);
    };
  }, []);

  const [appliedLimitPx, setAppliedLimitPx] = useState(limitPx);
  if (limitPx !== appliedLimitPx) {
    setAppliedLimitPx(limitPx);
    if (limitPx !== null && limitPx !== undefined) {
      setOrderType("limit");
      setLimitPxStr(plain(limitPx));
    }
  }

  const effectiveLeverage = spot ? 1 : Math.min(leverage, maxLeverage);
  const marginModeValue = spot || noCross ? "isolated" : marginMode;
  const reduceOnlyValue = spot ? side === "short" : reduceOnly;

  const name = label ?? coin;
  const ctx: MarketCtx = {
    markPx,
    maxLeverage,
    book,
    szDecimals,
    spot,
    slippage,
    marks,
  };
  const limitValue =
    orderType === "limit" || orderType === "stop-limit"
      ? parseDecimal(limitPxStr)
      : Number.NaN;
  const triggerValue = toPositive(triggerPxStr);
  const px =
    (orderType === "limit" || orderType === "stop-limit") &&
    Number.isFinite(limitValue) &&
    limitValue > 0
      ? limitValue
      : markPx;
  const parsedSize = parseDecimal(sizeStr);
  const lot = 10 ** szDecimals;
  const tooPrecise =
    unit === "coin" &&
    (sizeStr.split(".")[1]?.replace(/0+$/, "").length ?? 0) > szDecimals;
  // The order quantity is always whole lots: coin amounts must already be, USD
  // amounts round down (the tolerance absorbs float error at a lot boundary).
  const fillSize =
    unit === "usd" && pickedSize !== null
      ? pickedSize
      : Number.isFinite(parsedSize) && parsedSize > 0 && !tooPrecise
        ? unit === "coin"
          ? parsedSize
          : Math.floor((parsedSize / px) * lot + 1e-9) / lot
        : 0;
  const tpValue = !spot && tpSl ? toLevel(tpStr) : undefined;
  const slValue = !spot && tpSl ? toLevel(slStr) : undefined;
  const orderInput: OrderInput = {
    coin,
    side,
    type: orderType,
    size: fillSize,
    limitPx:
      (orderType === "limit" || orderType === "stop-limit") &&
      Number.isFinite(limitValue) &&
      limitValue > 0
        ? limitValue
        : undefined,
    triggerPx:
      (orderType === "stop-market" || orderType === "stop-limit") &&
      Number.isFinite(triggerValue)
        ? triggerValue
        : undefined,
    leverage: effectiveLeverage,
    marginMode: marginModeValue,
    reduceOnly: reduceOnlyValue,
    tif: orderType === "limit" ? tif : undefined,
    slippage: orderType === "market" ? slippage : undefined,
    tp: tpValue,
    sl: slValue,
  };

  const estimate = estimateOrder(account, orderInput, ctx);

  const position = account.positions.find((p) => p.coin === coin);
  const levels = side === "long" ? book?.asks : book?.bids;

  // The engine's verdict on a candidate size, TP/SL aside. An unset limit price
  // sizes at the mark, and post-only sizes as GTC.
  function sizingError(size: number) {
    return estimateOrder(
      account,
      {
        ...orderInput,
        size,
        limitPx: orderInput.limitPx ?? markPx,
        tif: orderInput.tif === "alo" ? "gtc" : orderInput.tif,
        tp: undefined,
        sl: undefined,
      },
      ctx,
    ).error;
  }

  const isStop = orderType === "stop-market" || orderType === "stop-limit";

  // Price a stop is sized at: the worst it is expected to fill at.
  function stopSizingPx() {
    const trigger = orderInput.triggerPx ?? markPx;
    if (orderType === "stop-market") {
      return side === "long" ? trigger * (1 + STOP_GAP) : trigger;
    }
    const limit = orderInput.limitPx ?? markPx;
    return side === "long" ? limit : Math.max(limit, trigger);
  }

  // The engine checks a stop's margin only when it triggers, so size it here:
  // margin plus taker fee against available funds, with a tiny headroom.
  // Reduce-only needs no margin and frees isolated margin.
  function affordable(size: number) {
    if (!isStop) return sizingError(size) !== "Insufficient margin";
    const rate = (reduceOnlyValue ? 0 : 1 / effectiveLeverage) + TAKER_FEE;
    const released =
      reduceOnlyValue && position?.marginMode === "isolated"
        ? position.margin * (size / position.size)
        : 0;
    return size * stopSizingPx() * rate <= (available + released) * 0.999;
  }

  function largestSize() {
    const reducible = position && position.side !== side ? position.size : 0;
    const cap = reduceOnlyValue
      ? Math.floor(reducible * lot + 1e-9)
      : Number.MAX_SAFE_INTEGER;
    if (!(markPx > 0) || cap <= 0) return 0;
    // Cost only grows with size: double past the limit, then bisect.
    let low = 0;
    let high = 1;
    while (high < cap && affordable(high / lot)) {
      low = high;
      high *= 2;
    }
    high = Math.min(high, cap);
    if (affordable(high / lot)) low = high;
    while (high - low > 1) {
      const mid = Math.floor((low + high) / 2);
      if (affordable(mid / lot)) low = mid;
      else high = mid;
    }
    const size = low / lot;
    // The engine rejects dust before it checks margin.
    if (!isStop && size > 0 && sizingError(size) === "Minimum order is $10") {
      return 0;
    }
    if (orderType !== "market" || !levels?.length || size <= 0) return size;
    // Market orders only execute the depth inside the slippage cap.
    const { filled } = walkBook(levels, size, undefined, side, {
      markPx,
      slippage,
    });
    return Math.floor(filled * lot + 1e-9) / lot;
  }

  const maxSize = largestSize();
  const sliderPct =
    maxSize > 0 && fillSize > 0 ? Math.min(100, (fillSize / maxSize) * 100) : 0;
  // Under 200 lots a 1% step can round back to the same lot, so step by lots.
  const maxLots = Math.round(maxSize * lot);
  const byLot = maxLots > 0 && maxLots < 200;
  const sliderMax = byLot ? maxLots : 100;
  const sliderValue = byLot
    ? Math.min(maxLots, Math.round(fillSize * lot))
    : Math.round(sliderPct);

  const markSummary = summary(account, { ...marks, [coin]: markPx });
  const postMarginRatio =
    markSummary.equity > 0
      ? (markSummary.marginUsed + estimate.margin) / markSummary.equity
      : 0;
  const feePct =
    estimate.notional > 0 ? (estimate.fee / estimate.notional) * 100 : 0;

  const quickLeverages = Array.from(
    new Set([
      ...[1, 2, 5, 10, 20].filter((value) => value <= maxLeverage),
      maxLeverage,
    ]),
  );

  const leverageStops = Array.from(
    new Set([
      1,
      Math.round(1 + (maxLeverage - 1) / 4),
      Math.round(1 + (maxLeverage - 1) / 2),
      Math.round(1 + ((maxLeverage - 1) * 3) / 4),
      maxLeverage,
    ]),
  );

  // TP/SL protect the position this order results in, so validate against its
  // side and entry (the same rules as `estimateOrder`), not today's entry.
  const unprotectedInput = { ...orderInput, tp: undefined, sl: undefined };
  const unprotected = estimateOrder(account, unprotectedInput, ctx);
  // A stop fills at its trigger or limit, not at the current mark.
  const entryPx =
    orderType === "stop-market"
      ? orderInput.triggerPx!
      : orderType === "stop-limit"
        ? orderInput.limitPx!
        : unprotected.avgPx;
  // The resulting position (side, size and entry) after this order fills, so
  // TP/SL PnL and validation match the position actually being protected.
  let result: { side: Side; entryPx: number; size: number } | null = null;
  if (unprotected.error) {
    result = null;
  } else if (
    orderType === "market" ||
    (orderType === "limit" && tif === "ioc")
  ) {
    // Never rests and may fill only partly, so ask the engine what is left.
    result =
      placeOrder(account, unprotectedInput, ctx, 0).state.positions.find(
        (p) => p.coin === coin,
      ) ?? null;
  } else if (!position) {
    result = { side, entryPx, size: fillSize };
  } else if (position.side === side) {
    const size = position.size + fillSize;
    result = {
      side,
      entryPx: (position.size * position.entryPx + fillSize * entryPx) / size,
      size,
    };
  } else {
    // An opposite order leaves the rest of the position, or flips the excess.
    const left = position.size - fillSize;
    if (left > 1e-12) {
      result = { side: position.side, entryPx: position.entryPx, size: left };
    } else if (left < -1e-12) {
      result = { side, entryPx, size: -left };
    }
  }
  const tpError = isBadLevel(tpValue)
    ? "Invalid take profit"
    : result
      ? validateTpSl(result as Position, tpValue, undefined)
      : undefined;
  const slError = isBadLevel(slValue)
    ? "Invalid stop loss"
    : result
      ? validateTpSl(result as Position, undefined, slValue)
      : undefined;
  const sizeError = sizeStr.startsWith("-")
    ? "Size must be greater than 0"
    : tooPrecise
      ? szDecimals > 0
        ? `Size allows up to ${szDecimals} decimals`
        : "Size must be a whole number"
      : parsedSize > 0 && fillSize === 0
        ? "Size is below the minimum lot"
        : Number.isNaN(parsedSize) && sizeStr !== "" && sizeStr !== "."
          ? "Enter a plain number, like 1000.5"
          : undefined;
  const blocked = !!(estimate.error || tpError || slError);
  const pnlFor = (trigger: number | undefined) =>
    trigger === undefined || isBadLevel(trigger) || !result
      ? 0
      : (result.side === "long" ? 1 : -1) *
        result.size *
        (trigger - result.entryPx);
  const tpPnl = pnlFor(tpValue);
  const slPnl = pnlFor(slValue);

  function submit() {
    const nextError = onPlace(orderInput, ctx);
    if (nextError) {
      setError(nextError);
      return;
    }
    setError(null);
    setSizeStr("");
    setPickedSize(null);
    setStatus("Order sent");
    setSentCount((count) => count + 1);
    if (statusTimer.current) clearTimeout(statusTimer.current);
    statusTimer.current = setTimeout(() => setStatus(""), 3000);
  }

  const verb = spot
    ? side === "long"
      ? "Buy"
      : "Sell"
    : side === "long"
      ? "Long"
      : "Short";
  const actionLabel =
    estimate.error && fillSize > 0 ? estimate.error : `${verb} ${name}`;

  return (
    <section
      id="ticket"
      aria-label="Order ticket"
      className="border-border flex flex-col gap-2 rounded-2xl border p-2"
    >
      <div className="flex items-center gap-2">
        {spot ? (
          <span className="bg-background/60 border-border/60 ml-auto flex h-7 items-center gap-1 rounded-lg border px-2.5 text-xs font-bold tabular-nums">
            Spot · 1x
          </span>
        ) : (
          <>
            <div
              role="group"
              aria-label="Margin mode"
              className="bg-background/60 border-border/60 flex rounded-lg border p-0.5"
            >
              {(
                [
                  { id: "cross", label: "Cross" },
                  { id: "isolated", label: "Isolated" },
                ] as { id: MarginMode; label: string }[]
              ).map((option) => {
                const unavailable = noCross && option.id === "cross";
                return (
                  <button
                    key={option.id}
                    type="button"
                    onClick={() => setMarginMode(option.id)}
                    disabled={unavailable}
                    title={unavailable ? ISOLATED_ONLY : undefined}
                    aria-describedby={
                      unavailable ? `${uid}-ticket-isolated-only` : undefined
                    }
                    aria-pressed={marginModeValue === option.id}
                    className={`h-6 rounded-md px-2 text-xs font-bold transition-colors outline-none focus-visible:outline-2 focus-visible:outline-(--terminal-accent) focus-visible:outline-solid disabled:cursor-not-allowed disabled:opacity-40 ${
                      marginModeValue === option.id
                        ? "bg-background text-foreground dark:bg-muted shadow-sm"
                        : "text-muted-foreground enabled:hover:text-foreground"
                    }`}
                  >
                    {option.label}
                  </button>
                );
              })}
              {noCross ? (
                <span id={`${uid}-ticket-isolated-only`} className="sr-only">
                  {ISOLATED_ONLY}
                </span>
              ) : null}
            </div>
            <button
              type="button"
              onClick={() => setLeverageOpen((open) => !open)}
              aria-expanded={leverageOpen}
              aria-controls={`${uid}-leverage-panel`}
              className="bg-background/60 hover:bg-border border-border/60 ml-auto flex h-7 items-center gap-1 rounded-lg border px-2.5 text-xs font-bold tabular-nums transition-colors outline-none focus-visible:outline-2 focus-visible:outline-(--terminal-accent) focus-visible:outline-solid"
            >
              {effectiveLeverage}x
              <ChevronDown
                aria-hidden="true"
                className={`size-3 transition-transform duration-200 motion-reduce:transition-none ${
                  leverageOpen ? "rotate-180" : ""
                }`}
              />
            </button>
          </>
        )}
      </div>

      <div
        id={`${uid}-leverage-panel`}
        className="grid transition-[grid-template-rows] duration-200 ease-out motion-reduce:transition-none"
        style={{ gridTemplateRows: leverageOpen ? "1fr" : "0fr" }}
      >
        <div className="min-h-0 overflow-hidden" inert={!leverageOpen}>
          <div className="bg-background/60 border-border/60 flex flex-col gap-3 rounded-xl border p-3">
            <div className="flex items-center justify-between">
              <span className="text-muted-foreground text-xs">Leverage</span>
              <span className="text-xs text-(--terminal-subtle)">
                Max {maxLeverage}x
              </span>
            </div>
            <div className="flex items-center justify-between">
              <button
                type="button"
                aria-label="Decrease leverage"
                disabled={effectiveLeverage <= 1}
                onClick={() => {
                  setError(null);
                  setLeverage(Math.max(1, effectiveLeverage - 1));
                }}
                className="border-border hover:bg-border grid size-7 place-items-center rounded-lg border transition-[scale,background-color] duration-150 ease-out outline-none focus-visible:outline-2 focus-visible:outline-(--terminal-accent) focus-visible:outline-solid active:scale-90 disabled:opacity-40 disabled:active:scale-100 motion-reduce:transition-none"
              >
                <Minus
                  aria-hidden="true"
                  strokeWidth={2.5}
                  className="size-3.5"
                />
              </button>
              <span className="text-xl font-bold tabular-nums">
                {effectiveLeverage}x
              </span>
              <button
                type="button"
                aria-label="Increase leverage"
                disabled={effectiveLeverage >= maxLeverage}
                onClick={() => {
                  setError(null);
                  setLeverage(Math.min(maxLeverage, effectiveLeverage + 1));
                }}
                className="border-border hover:bg-border grid size-7 place-items-center rounded-lg border transition-[scale,background-color] duration-150 ease-out outline-none focus-visible:outline-2 focus-visible:outline-(--terminal-accent) focus-visible:outline-solid active:scale-90 disabled:opacity-40 disabled:active:scale-100 motion-reduce:transition-none"
              >
                <Plus
                  aria-hidden="true"
                  strokeWidth={2.5}
                  className="size-3.5"
                />
              </button>
            </div>
            <Slider
              value={effectiveLeverage}
              min={1}
              max={maxLeverage}
              step={1}
              onChange={(value) => {
                setError(null);
                setLeverage(Math.min(Math.max(1, value), maxLeverage));
              }}
              stops={leverageStops}
              ariaLabel="Leverage"
              ariaValueText={`${effectiveLeverage}x`}
            />
            <div className="flex flex-wrap gap-1.5">
              {quickLeverages.map((value) => (
                <button
                  key={value}
                  type="button"
                  aria-pressed={effectiveLeverage === value}
                  onClick={() => {
                    setError(null);
                    setLeverage(value);
                  }}
                  className={`border-muted h-6 rounded-md border px-1.5 text-xs font-bold transition-[color,background-color,scale] duration-150 outline-none focus-visible:outline-2 focus-visible:outline-(--terminal-accent) focus-visible:outline-solid active:scale-[0.97] ${
                    effectiveLeverage === value
                      ? "bg-muted text-foreground"
                      : "text-muted-foreground hover:bg-muted"
                  }`}
                >
                  {value === maxLeverage ? "Max" : `${value}x`}
                </button>
              ))}
            </div>
            <p className="text-[11px] text-(--terminal-subtle)">
              Higher leverage moves your liquidation price closer.
            </p>
          </div>
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        {ORDER_TYPES.map((value) => {
          const label =
            value === "market"
              ? "Market"
              : value === "limit"
                ? "Limit"
                : value === "stop-market"
                  ? "Stop Market"
                  : "Stop Limit";
          return (
            <button
              key={value}
              type="button"
              aria-pressed={orderType === value}
              onClick={() => {
                setError(null);
                setOrderType(value);
                if (value === "limit") {
                  if (orderType !== "limit") setLimitPxStr(plain(markPx));
                } else if (value !== "stop-limit") setLimitPxStr("");
                if (value !== "stop-market" && value !== "stop-limit")
                  setTriggerPxStr("");
              }}
              className={`inline-flex h-6 items-center rounded-md border px-1.5 text-xs font-bold transition-[color,background-color,scale] duration-150 focus-visible:outline-2 focus-visible:outline-(--terminal-accent) active:scale-[0.97] ${
                orderType === value
                  ? "border-muted bg-muted text-foreground"
                  : "border-muted text-muted-foreground hover:bg-muted"
              }`}
            >
              {label}
            </button>
          );
        })}
        {orderType === "market" && (
          <>
            <span className="shrink-0 self-center text-[10px] text-(--terminal-subtle)">
              Max slippage:
            </span>
            {SLIPPAGES.map((value) => {
              const label = `${+(value * 100).toFixed(1)}%`;
              return (
                <button
                  key={value}
                  type="button"
                  aria-pressed={slippage === value}
                  onClick={() => {
                    setError(null);
                    setSlippage(value);
                  }}
                  className={`inline-flex h-6 items-center rounded-md border px-1.5 text-xs font-bold transition-[color,background-color,scale] duration-150 focus-visible:outline-2 focus-visible:outline-(--terminal-accent) active:scale-[0.97] ${
                    slippage === value
                      ? "border-muted bg-background text-foreground"
                      : "border-border/60 text-muted-foreground hover:bg-background/60"
                  }`}
                >
                  {label}
                </button>
              );
            })}
          </>
        )}
      </div>

      <div className="flex gap-2">
        {SIDES.map((value) => {
          const active = side === value;
          const fill =
            value === "long"
              ? "bg-[color-mix(in_oklch,var(--terminal-long)_20%,transparent)] text-(--terminal-long)"
              : "bg-[color-mix(in_oklch,var(--terminal-short)_20%,transparent)] text-(--terminal-short)";
          const label = spot
            ? value === "long"
              ? "Buy"
              : "Sell"
            : value === "long"
              ? "Long"
              : "Short";
          return (
            <button
              key={value}
              type="button"
              aria-pressed={active}
              onClick={() => {
                setError(null);
                setSide(value);
              }}
              className={`flex-1 rounded-lg p-2 text-base font-bold transition-[scale,color,background-color] duration-150 focus-visible:outline-2 focus-visible:outline-(--terminal-accent) active:scale-[0.97] ${
                active ? fill : "bg-card text-muted-foreground hover:bg-border"
              }`}
            >
              {label}
            </button>
          );
        })}
      </div>

      {(orderType === "stop-market" || orderType === "stop-limit") && (
        <div className="bg-background/60 focus-within:border-border border-border/60 flex items-center gap-2 rounded-xl border px-3">
          <label className="flex min-w-0 flex-1 cursor-text items-center gap-2 py-2.5">
            <span className="text-muted-foreground shrink-0 text-xs">
              Trigger
            </span>
            <input
              type="text"
              value={triggerPxStr}
              onChange={(event) => {
                setError(null);
                setTriggerPxStr(numeric(event.target.value));
              }}
              placeholder="0.00"
              inputMode="decimal"
              aria-label="Trigger price"
              required
              className="text-foreground min-w-0 flex-1 [appearance:textfield] bg-transparent text-right text-base tabular-nums outline-none placeholder:text-(--terminal-subtle) [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
            />
          </label>
          <button
            type="button"
            onClick={() => setTriggerPxStr(plain(markPx))}
            className="text-xs font-bold text-(--terminal-accent) transition-[scale,color,background-color] duration-150 outline-none focus-visible:outline-2 focus-visible:outline-(--terminal-accent) focus-visible:outline-solid active:scale-[0.97]"
          >
            Mark
          </button>
        </div>
      )}
      {(orderType === "limit" || orderType === "stop-limit") && (
        <div className="bg-background/60 focus-within:border-border border-border/60 flex items-center gap-2 rounded-xl border px-3">
          <label className="flex min-w-0 flex-1 cursor-text items-center gap-2 py-2.5">
            <span className="text-muted-foreground shrink-0 text-xs">
              Price
            </span>
            <input
              type="text"
              value={limitPxStr}
              onChange={(event) => {
                setError(null);
                setLimitPxStr(numeric(event.target.value));
              }}
              placeholder="0.00"
              inputMode="decimal"
              aria-label="Limit price"
              required
              className="text-foreground min-w-0 flex-1 [appearance:textfield] bg-transparent text-right text-base tabular-nums outline-none placeholder:text-(--terminal-subtle) [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
            />
          </label>
          <button
            type="button"
            onClick={() => {
              const bestBid = book?.bids?.[0]?.px;
              const bestAsk = book?.asks?.[0]?.px;
              const mid =
                bestBid !== undefined && bestAsk !== undefined
                  ? (bestBid + bestAsk) / 2
                  : markPx;
              setLimitPxStr(plain(mid));
            }}
            className="text-xs font-bold text-(--terminal-accent) transition-[scale,color,background-color] duration-150 outline-none focus-visible:outline-2 focus-visible:outline-(--terminal-accent) focus-visible:outline-solid active:scale-[0.97]"
          >
            Mid
          </button>
        </div>
      )}
      {orderType === "limit" && (
        <div className="flex gap-2" role="group" aria-label="Time in force">
          {TIFS.map((value) => {
            const label =
              value === "gtc" ? "GTC" : value === "ioc" ? "IOC" : "Post only";
            return (
              <button
                key={value}
                type="button"
                aria-pressed={tif === value}
                onClick={() => {
                  setError(null);
                  setTif(value);
                }}
                className={`inline-flex h-6 items-center rounded-md border px-1.5 text-xs font-bold transition-[color,background-color,scale] duration-150 focus-visible:outline-2 focus-visible:outline-(--terminal-accent) active:scale-[0.97] ${
                  tif === value
                    ? "border-muted bg-background text-foreground"
                    : "border-border/60 text-muted-foreground hover:bg-background/60"
                }`}
              >
                {label}
              </button>
            );
          })}
        </div>
      )}
      <div className="bg-background/60 focus-within:border-border border-border/60 flex items-center gap-2 rounded-xl border px-3">
        <label className="flex min-w-0 flex-1 cursor-text items-center gap-2 py-2.5">
          <span className="text-muted-foreground shrink-0 text-xs">Size</span>
          <input
            type="text"
            value={
              unit === "usd" && pickedSize !== null
                ? plain(pickedSize * px)
                : sizeStr
            }
            onChange={(event) => {
              setError(null);
              setSizeStr(numeric(event.target.value));
              setPickedSize(null);
            }}
            placeholder="0"
            inputMode="decimal"
            aria-label={`Size in ${unit === "coin" ? name : "USD"}`}
            required
            aria-invalid={!!sizeError}
            aria-describedby={
              sizeError ? `${uid}-ticket-size-error` : undefined
            }
            className="text-foreground min-w-0 flex-1 [appearance:textfield] bg-transparent text-right text-base tabular-nums outline-none placeholder:text-(--terminal-subtle) [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
          />
        </label>
        <button
          type="button"
          onClick={() => {
            setError(null);
            const next = unit === "coin" ? "usd" : "coin";
            setUnit(next);
            setPickedSize(next === "usd" && fillSize > 0 ? fillSize : null);
            setSizeStr(
              fillSize > 0
                ? plain(next === "usd" ? fillSize * px : fillSize)
                : "",
            );
          }}
          className="border-border text-muted-foreground hover:text-foreground ml-2 rounded-md border px-1.5 py-0.5 text-xs font-bold transition-colors focus-visible:outline-2 focus-visible:outline-(--terminal-accent)"
        >
          {unit === "coin" ? name : "USD"}
        </button>
      </div>
      {sizeError ? (
        <p
          id={`${uid}-ticket-size-error`}
          role="alert"
          className="text-xs text-(--terminal-short)"
        >
          {sizeError}
        </p>
      ) : null}

      <div className="flex items-center gap-3 px-0.5">
        <Slider
          value={sliderValue}
          min={0}
          max={sliderMax}
          step={1}
          disabled={maxSize <= 0}
          onChange={(value) => {
            setError(null);
            const lots = byLot ? value : Math.floor((maxLots * value) / 100);
            const next = lots / lot;
            setPickedSize(unit === "usd" && next > 0 ? next : null);
            setSizeStr(
              next <= 0
                ? ""
                : unit === "coin"
                  ? plain(next)
                  : // Enough precision that a sub-cent lot does not read as 0.
                    (Math.floor(next * px * 1e6) / 1e6).toFixed(6),
            );
          }}
          stops={[0, 0.25, 0.5, 0.75, 1].map((f) => f * sliderMax)}
          ariaLabel="Order size, percent of maximum"
          ariaValueText={`${Math.round(sliderPct)}%`}
          fillClass={
            side === "long" ? "bg-(--terminal-long)" : "bg-(--terminal-short)"
          }
          ringClass={
            side === "long"
              ? "border-(--terminal-long)"
              : "border-(--terminal-short)"
          }
        />
        <span className="text-muted-foreground w-9 shrink-0 text-right text-xs tabular-nums">
          {Math.round(sliderPct)}%
        </span>
      </div>
      {maxSize <= 0 ? (
        <p className="text-[11px] text-(--terminal-subtle)">
          No size available
        </p>
      ) : null}

      {!spot && (
        <div className="flex items-center gap-4">
          <Toggle
            checked={reduceOnly}
            onChange={(value) => {
              setError(null);
              setReduceOnly(value);
            }}
            label="Reduce only"
          />
          <Toggle
            checked={tpSl}
            onChange={(value) => {
              setError(null);
              setTpSl(value);
            }}
            label="TP / SL"
          />
        </div>
      )}
      {!spot && tpSl ? (
        <div className="flex flex-col gap-2">
          <label className="bg-background/60 focus-within:border-border border-border/60 flex cursor-text items-center gap-2 rounded-xl border px-3 py-2">
            <span className="text-muted-foreground shrink-0 text-xs">
              Take profit
            </span>
            <input
              type="text"
              value={tpStr}
              onChange={(event) => {
                setError(null);
                setTpStr(numeric(event.target.value));
              }}
              placeholder="Price"
              aria-invalid={!!tpError}
              aria-describedby={tpError ? `${uid}-ticket-tp-error` : undefined}
              inputMode="decimal"
              className="text-foreground min-w-0 flex-1 [appearance:textfield] bg-transparent text-right text-sm tabular-nums outline-none placeholder:text-(--terminal-subtle) [&::-webkit-inner-spin-button]:appearance-none"
            />
            <span className="w-16 shrink-0 text-right text-xs tabular-nums">
              <Signed value={tpPnl}>{formatUsd(tpPnl)}</Signed>
            </span>
          </label>
          {tpError ? (
            <p
              id={`${uid}-ticket-tp-error`}
              role="alert"
              className="text-xs text-(--terminal-short)"
            >
              {tpError}
            </p>
          ) : null}
          <label className="bg-background/60 focus-within:border-border border-border/60 flex cursor-text items-center gap-2 rounded-xl border px-3 py-2">
            <span className="text-muted-foreground shrink-0 text-xs">
              Stop loss
            </span>
            <input
              type="text"
              value={slStr}
              onChange={(event) => {
                setError(null);
                setSlStr(numeric(event.target.value));
              }}
              placeholder="Price"
              aria-invalid={!!slError}
              aria-describedby={slError ? `${uid}-ticket-sl-error` : undefined}
              inputMode="decimal"
              className="text-foreground min-w-0 flex-1 [appearance:textfield] bg-transparent text-right text-sm tabular-nums outline-none placeholder:text-(--terminal-subtle) [&::-webkit-inner-spin-button]:appearance-none"
            />
            <span className="w-16 shrink-0 text-right text-xs tabular-nums">
              <Signed value={slPnl}>{formatUsd(slPnl)}</Signed>
            </span>
          </label>
          {slError ? (
            <p
              id={`${uid}-ticket-sl-error`}
              role="alert"
              className="text-xs text-(--terminal-short)"
            >
              {slError}
            </p>
          ) : null}
        </div>
      ) : null}

      <div className="flex flex-col gap-1 px-1">
        <div className="flex items-center justify-between text-xs">
          <span className="text-muted-foreground">Order value</span>
          <span className="tabular-nums">{formatUsd(estimate.notional)}</span>
        </div>
        <div className="flex items-center justify-between text-xs">
          <span className="text-muted-foreground">Margin required</span>
          <span className="tabular-nums">{formatUsd(estimate.margin)}</span>
        </div>
        <div className="flex items-center justify-between text-xs">
          <span className="text-muted-foreground">Est. liq. price</span>
          <span className="tabular-nums">
            {estimate.liqPx === null ? "—" : formatPrice(estimate.liqPx)}
          </span>
        </div>
        {orderType === "market" ? (
          <div className="flex items-center justify-between text-xs">
            <span className="text-muted-foreground">Slippage</span>
            <span className="tabular-nums">
              {formatPct(estimate.slippagePct * 100)}
            </span>
          </div>
        ) : null}
        <div className="flex items-center justify-between text-xs">
          <span className="text-muted-foreground">Fees</span>
          <span className="tabular-nums">
            {feePct.toFixed(3)}% · {formatUsd(estimate.fee)}
          </span>
        </div>
        <div className="flex items-center justify-between text-xs">
          <span className="text-muted-foreground">Available</span>
          <span className="tabular-nums">{formatUsd(available)}</span>
        </div>
      </div>

      <MarginGauge ratio={postMarginRatio} label="Margin usage" />

      <button
        type="button"
        onClick={submit}
        disabled={blocked}
        className={[
          "border-border/60 disabled:bg-card disabled:text-muted-foreground flex h-11 items-center justify-center gap-2 overflow-hidden rounded-xl border px-4 text-base font-bold transition-[scale,color,background-color] duration-150 focus-visible:outline-2 focus-visible:outline-(--terminal-accent) active:scale-[0.97] disabled:cursor-not-allowed disabled:active:scale-100",
          blocked
            ? "bg-card text-muted-foreground"
            : side === "long"
              ? "text-background border-transparent bg-(--terminal-long)"
              : "text-background border-transparent bg-(--terminal-short)",
        ].join(" ")}
      >
        {actionLabel}
      </button>
      {error ? (
        <p role="alert" className="text-xs text-(--terminal-short)">
          {error}
        </p>
      ) : null}

      <div
        className="grid transition-[grid-template-rows] duration-300 ease-out motion-reduce:transition-none"
        style={{ gridTemplateRows: status ? "1fr" : "0fr" }}
      >
        <div className="min-h-0 overflow-hidden">
          <p
            aria-live="polite"
            className={`px-2 text-xs text-(--terminal-long) transition-opacity duration-150 motion-reduce:transition-none ${
              status ? "opacity-100" : "opacity-0"
            }`}
            style={{ transitionDuration: status ? "150ms" : "100ms" }}
          >
            {/* Re-keyed so a repeat of the same text is announced again. */}
            <span key={sentCount}>{status}</span>
          </p>
        </div>
      </div>

      <div className="flex items-center gap-2 px-2 py-1">
        <Tag aria-hidden="true" className="size-3 text-(--terminal-accent)" />
        <span className="text-xs font-bold text-(--terminal-accent)">
          Taker {+(TAKER_FEE * 100).toFixed(3)}% · Maker{" "}
          {+(MAKER_FEE * 100).toFixed(3)}%
        </span>
      </div>
    </section>
  );
}
