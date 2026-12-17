"use client";

import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
} from "react";
import { cn } from "@/lib/utils";

export interface OrderBookLevel {
  /** Level price. */
  px: number;
  /** Size at this level, in the base asset. */
  sz: number;
}

export interface OrderBookProps {
  /** Bids, best (highest) first. */
  bids: OrderBookLevel[];
  /** Asks, best (lowest) first. */
  asks: OrderBookLevel[];
  /** Data state. Defaults to "ready". */
  status?: "ready" | "loading" | "failed";
  /** Shown as a Retry button in the failed state, only when passed. */
  onRetry?: () => void;
  /** Size column label, such as the base asset (`BTC`). @default "Size" */
  sizeLabel?: string;
  /** Size/total column label in quote mode. @default "USD" */
  quoteLabel?: string;
  /** Show sizes and totals in the base asset or in quote notional. @default "base" */
  unit?: "base" | "quote";
  /** Levels per side. Omit to fit as many as the height allows. */
  levels?: number;
  /** Called with a level's price when it is clicked; rows are buttons only when set. */
  onPriceClick?: (px: number) => void;
  /** Bid/ask notional meter under the book. @default true */
  showImbalance?: boolean;
  /** Formats a price for display. @default defaultPrice */
  formatPrice?: (px: number) => string;
  /** Formats a size for display. @default defaultSize */
  formatSize?: (sz: number) => string;
  /** Formats a notional value for display. @default defaultNotional */
  formatNotional?: (usd: number) => string;
  /** Bid colour. @default theme-aware green (oklch(0.542 0.15 149.3) light, oklch(0.733 0.197 149.3) dark) */
  bidColor?: string;
  /** Ask colour. @default theme-aware orange-red (oklch(0.582 0.192 37.7) light, oklch(0.693 0.202 37.7) dark) */
  askColor?: string;
  /** Extra class name merged onto the root. */
  className?: string;
}

const ROW_H = 22;
const SPREAD_H = 32;
const MAX_LEVELS = 25;
const SKELETON = "bg-muted animate-pulse rounded motion-reduce:animate-none";

const numberFormats = new Map<string, Intl.NumberFormat>();

/**
 * `n.toLocaleString("en-US", options)` with the formatter built once per
 * option set: live prices re-format many cells a second.
 */
function formatNumber(
  n: number,
  options: Intl.NumberFormatOptions = {},
): string {
  const key = JSON.stringify(options);
  let format = numberFormats.get(key);
  if (!format) {
    format = new Intl.NumberFormat("en-US", options);
    numberFormats.set(key, format);
  }
  return format.format(n);
}

const COMPACT: [number, string][] = [
  [1e12, "T"],
  [1e9, "B"],
  [1e6, "M"],
  [1e3, "K"],
];

function defaultPrice(px: number): string {
  if (!Number.isFinite(px)) return "—";
  const abs = Math.abs(px);
  return formatNumber(
    px,
    abs >= 1000
      ? { minimumFractionDigits: 2, maximumFractionDigits: 2 }
      : abs >= 1
        ? { minimumFractionDigits: 2, maximumFractionDigits: 4 }
        : { maximumSignificantDigits: abs >= 0.01 ? 5 : 4 },
  );
}

function defaultSize(sz: number): string {
  return formatNumber(sz, { maximumFractionDigits: 4 });
}

function defaultNotional(usd: number): string {
  const abs = Math.abs(usd);
  for (const [unit, suffix] of COMPACT) {
    if (abs >= unit) return `$${(usd / unit).toFixed(1)}${suffix}`;
  }
  return `$${formatNumber(usd, { maximumFractionDigits: 2 })}`;
}

interface Row extends OrderBookLevel {
  total: number;
}

function withTotals(
  levels: OrderBookLevel[],
  count: number,
  quote: boolean,
): Row[] {
  let total = 0;
  return levels.slice(0, count).map((level) => {
    total += quote ? level.sz * level.px : level.sz;
    return { ...level, total };
  });
}

export function OrderBook({
  bids,
  asks,
  status = "ready",
  onRetry,
  sizeLabel = "Size",
  quoteLabel = "USD",
  unit = "base",
  levels,
  onPriceClick,
  showImbalance = true,
  formatPrice = defaultPrice,
  formatSize = defaultSize,
  formatNotional = defaultNotional,
  bidColor,
  askColor,
  className,
}: OrderBookProps) {
  const listRef = useRef<HTMLDivElement>(null);
  const [fitted, setFitted] = useState(12);
  const perSide = levels ?? fitted;
  const quote = unit === "quote";
  const loading = status === "loading";
  const failed = status === "failed";
  const empty = status === "ready" && bids.length === 0 && asks.length === 0;
  // The ladder and meter keep their space, unseen, so nothing shifts.
  const blank = failed || empty;

  // Fit as many levels per side as the list height holds around the spread.
  useEffect(() => {
    const list = listRef.current;
    if (!list || levels != null) return;
    const observer = new ResizeObserver(() => {
      const rows = Math.floor((list.clientHeight - SPREAD_H) / ROW_H / 2);
      // At least one: with no rows the imbalance meter would read a fake 50/50.
      setFitted(Math.min(MAX_LEVELS, Math.max(1, rows)));
    });
    observer.observe(list);
    return () => observer.disconnect();
  }, [levels]);

  const bestBid = bids[0]?.px ?? 0;
  const bestAsk = asks[0]?.px ?? 0;
  const mid = bestBid && bestAsk ? (bestBid + bestAsk) / 2 : bestBid || bestAsk;
  const spread = bestBid && bestAsk ? bestAsk - bestBid : 0;

  const rows = useMemo(() => {
    const askRows = withTotals(asks, perSide, quote);
    const bidRows = withTotals(bids, perSide, quote);
    const notional = (list: Row[]) =>
      list.reduce((sum, row) => sum + row.sz * row.px, 0);
    const bidUsd = notional(bidRows);
    const askUsd = notional(askRows);
    return {
      asks: askRows.reverse(),
      bids: bidRows,
      maxTotal: Math.max(
        askRows[0]?.total ?? 0,
        bidRows[bidRows.length - 1]?.total ?? 0,
        1e-12,
      ),
      bidShare: bidUsd + askUsd > 0 ? bidUsd / (bidUsd + askUsd) : 0.5,
    };
  }, [asks, bids, perSide, quote]);

  const amount = (sz: number, px: number) =>
    quote ? formatNotional(sz * px) : formatSize(sz);
  const total = (value: number) =>
    quote ? formatNotional(value) : formatSize(value);
  const unitLabel = quote ? quoteLabel : sizeLabel;

  const levelRow = (row: Row, side: "bid" | "ask") => {
    const tone = side === "bid" ? "var(--ob-bid)" : "var(--ob-ask)";
    const content = (
      <>
        <span
          aria-hidden="true"
          className="absolute inset-y-0 right-0 transition-[width] duration-150 motion-reduce:transition-none"
          style={{
            width: `${(row.total / rows.maxTotal) * 100}%`,
            backgroundColor: `color-mix(in oklch, ${tone} var(--ob-tint), transparent)`,
          }}
        />
        <span className="relative" style={{ color: tone }}>
          {formatPrice(row.px)}
        </span>
        <span className="relative text-right">{amount(row.sz, row.px)}</span>
        <span className="relative text-right">{total(row.total)}</span>
      </>
    );
    const rowClass =
      "hover:bg-muted/60 relative grid h-[22px] w-full shrink-0 grid-cols-3 items-center px-3 text-xs tabular-nums transition-colors duration-100";
    return onPriceClick ? (
      <button
        key={`${side}-${row.px}`}
        type="button"
        onClick={() => onPriceClick(row.px)}
        aria-label={`Price ${formatPrice(row.px)}, size ${amount(row.sz, row.px)}, total ${total(row.total)}`}
        className={cn(
          rowClass,
          "focus-visible:outline-ring text-left outline-none focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-solid",
        )}
      >
        {content}
      </button>
    ) : (
      <div key={`${side}-${row.px}`} className={rowClass}>
        {content}
      </div>
    );
  };

  const padding = (count: number, side: "bid" | "ask") =>
    Array.from({ length: Math.max(0, count) }, (_, i) => (
      <div
        key={`${side}-empty-${i}`}
        aria-hidden="true"
        className="h-[22px] shrink-0"
      />
    ));

  const skeletonRows = (side: "bid" | "ask") =>
    Array.from({ length: perSide }, (_, i) => (
      <div
        key={`${side}-skeleton-${i}`}
        aria-hidden="true"
        className="grid h-[22px] shrink-0 grid-cols-3 items-center px-3"
      >
        <span className={cn(SKELETON, "h-2.5 w-14")} />
        <span className={cn(SKELETON, "h-2.5 w-10 justify-self-end")} />
        <span className={cn(SKELETON, "h-2.5 w-12 justify-self-end")} />
      </div>
    ));

  return (
    <div
      className={cn(
        "flex min-h-0 flex-col",
        bidColor == null &&
          "[--ob-bid:oklch(0.542_0.150_149.3)] dark:[--ob-bid:oklch(0.733_0.197_149.3)]",
        askColor == null &&
          "[--ob-ask:oklch(0.582_0.192_37.7)] dark:[--ob-ask:oklch(0.693_0.202_37.7)]",
        "[--ob-tint:12%] dark:[--ob-tint:18%]",
        className,
      )}
      style={
        {
          ...(bidColor != null ? { "--ob-bid": bidColor } : {}),
          ...(askColor != null ? { "--ob-ask": askColor } : {}),
        } as CSSProperties
      }
    >
      <div className="text-muted-foreground grid shrink-0 grid-cols-3 px-3 py-1 text-xs">
        <span>Price</span>
        <span className="text-right">Size ({unitLabel})</span>
        <span className="text-right">Total ({unitLabel})</span>
      </div>
      <div
        ref={listRef}
        aria-busy={loading || undefined}
        className="relative flex min-h-0 flex-1 flex-col justify-center overflow-hidden"
      >
        <div className={cn("flex flex-col", blank && "invisible")}>
          <div className="flex flex-col">
            {loading ? (
              skeletonRows("ask")
            ) : (
              <>
                {/* Empty slots hold the spread row in place. */}
                {padding(perSide - rows.asks.length, "ask")}
                {rows.asks.map((row) => levelRow(row, "ask"))}
              </>
            )}
          </div>
          <div className="bg-muted/50 flex h-8 shrink-0 items-center justify-between px-3">
            {loading ? (
              <>
                <span
                  aria-hidden="true"
                  className={cn(SKELETON, "h-3.5 w-16")}
                />
                <span aria-hidden="true" className={cn(SKELETON, "h-3 w-28")} />
              </>
            ) : (
              <>
                <span className="text-sm font-medium tabular-nums">
                  {formatPrice(mid)}
                </span>
                <span className="text-muted-foreground text-xs tabular-nums">
                  Spread {formatPrice(spread)} (
                  {mid > 0 ? ((spread / mid) * 100).toFixed(3) : "0.000"}%)
                </span>
              </>
            )}
          </div>
          <div className="flex flex-col">
            {loading ? (
              skeletonRows("bid")
            ) : (
              <>
                {rows.bids.map((row) => levelRow(row, "bid"))}
                {padding(perSide - rows.bids.length, "bid")}
              </>
            )}
          </div>
        </div>
        {failed ? (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 px-3 text-center">
            <p className="text-muted-foreground text-sm">
              Couldn&apos;t load the order book.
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
        ) : null}
        {empty ? (
          <p
            aria-hidden="true"
            className="text-muted-foreground absolute inset-0 flex items-center justify-center text-sm"
          >
            No orders yet
          </p>
        ) : null}
      </div>
      <span role="status" className="sr-only">
        {loading
          ? "Loading order book…"
          : failed
            ? "Couldn't load the order book."
            : empty
              ? "No orders yet"
              : ""}
      </span>
      {showImbalance ? (
        <div
          aria-hidden={loading || undefined}
          className={cn("shrink-0 px-3 py-2", blank && "invisible")}
        >
          <div className="mb-1 flex justify-between text-[11px] tabular-nums">
            {loading ? (
              <>
                <span className={cn(SKELETON, "w-10")}>&nbsp;</span>
                <span className={cn(SKELETON, "w-10")}>&nbsp;</span>
              </>
            ) : (
              <>
                <span style={{ color: "var(--ob-bid)" }}>
                  B {Math.round(rows.bidShare * 100)}%
                </span>
                <span style={{ color: "var(--ob-ask)" }}>
                  S {100 - Math.round(rows.bidShare * 100)}%
                </span>
              </>
            )}
          </div>
          {loading ? (
            <div className={cn(SKELETON, "h-1 rounded-full")} />
          ) : (
            <div className="flex h-1 gap-0.5 overflow-hidden rounded-full">
              <span
                className="rounded-full transition-[width] duration-300 motion-reduce:transition-none"
                style={{
                  width: `${rows.bidShare * 100}%`,
                  backgroundColor: "var(--ob-bid)",
                }}
              />
              <span
                className="flex-1 rounded-full"
                style={{ backgroundColor: "var(--ob-ask)" }}
              />
            </div>
          )}
        </div>
      ) : null}
    </div>
  );
}

export default OrderBook;
