"use client";

import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type PointerEvent,
} from "react";
import { useOrderBook, type BookLevel } from "../market";
import {
  formatAmount,
  formatNumber,
  formatPrice,
  formatUsd,
  Panel,
} from "../primitives";

// Grouped to 4 significant figures so the curve spans a readable price range.
const DEPTH_SIG_FIGS = 4;

interface DepthPoint {
  px: number;
  size: number;
  notional: number;
}

interface Margins {
  top: number;
  right: number;
  bottom: number;
  left: number;
}

const MARGINS: Margins = { top: 10, right: 12, bottom: 22, left: 48 };
const MIN_HEIGHT = 240;
const TEXT = { fontSize: 11, fill: "var(--muted-foreground)" } as const;

/** Cumulative size/notional away from the mid for one side. */
function bidDepth(levels: BookLevel[]): DepthPoint[] {
  const sorted = [...levels].sort((a, b) => a.px - b.px); // best bid last
  const out = new Array<DepthPoint>(sorted.length);
  let size = 0;
  let notional = 0;
  for (let i = sorted.length - 1; i >= 0; i--) {
    size += sorted[i].sz;
    notional += sorted[i].sz * sorted[i].px;
    out[i] = { px: sorted[i].px, size, notional };
  }
  return out;
}

function askDepth(levels: BookLevel[]): DepthPoint[] {
  const sorted = [...levels].sort((a, b) => a.px - b.px); // best ask first
  let size = 0;
  let notional = 0;
  return sorted.map((level) => {
    size += level.sz;
    notional += level.sz * level.px;
    return { px: level.px, size, notional };
  });
}

/**
 * Stepped (square) area path from the price axis baseline. Between two level
 * prices the depth is the cumulative size at the higher one for bids and at
 * the lower one for asks.
 */
function stepArea(
  side: "bid" | "ask",
  points: DepthPoint[],
  xOf: (px: number) => number,
  yOf: (size: number) => number,
  baseY: number,
): string {
  if (points.length === 0) return "";
  const first = points[0];
  let d = `M ${xOf(first.px)} ${baseY} L ${xOf(first.px)} ${yOf(first.size)}`;
  for (let i = 1; i < points.length; i++) {
    const x = xOf(points[i].px);
    const corner =
      side === "bid"
        ? `${xOf(points[i - 1].px)} ${yOf(points[i].size)}`
        : `${x} ${yOf(points[i - 1].size)}`;
    d += ` L ${corner} L ${x} ${yOf(points[i].size)}`;
  }
  d += ` L ${xOf(points[points.length - 1].px)} ${baseY} Z`;
  return d;
}

function ticks(min: number, max: number, count: number): number[] {
  if (!Number.isFinite(min) || !Number.isFinite(max) || max <= min)
    return [min];
  const out: number[] = [];
  for (let i = 0; i < count; i++)
    out.push(min + ((max - min) * i) / (count - 1));
  return out;
}

/** Labels for evenly spaced ticks, at the spacing's precision if any repeat. */
function tickLabels(
  values: number[],
  format: (value: number) => string,
): string[] {
  const labels = values.map(format);
  if (new Set(labels).size === labels.length) return labels;
  const step = values[1] - values[0];
  const digits = Math.min(12, Math.max(0, Math.ceil(-Math.log10(step))));
  return values.map((value) =>
    formatNumber(value, {
      minimumFractionDigits: digits,
      maximumFractionDigits: digits,
    }),
  );
}

/** Cumulative size + notional depth, bids left, asks right, around `mid`. */
function DepthCurve({
  bids,
  asks,
  mid,
  label,
  formatPrice,
  formatSize,
  formatNotional,
  bidColor,
  askColor,
}: {
  bids: BookLevel[];
  asks: BookLevel[];
  mid: number;
  label: string;
  formatPrice: (px: number) => string;
  formatSize: (sz: number) => string;
  formatNotional: (usd: number) => string;
  bidColor: string;
  askColor: string;
}) {
  const wrapperRef = useRef<HTMLDivElement>(null);
  const [dims, setDims] = useState({ width: 0, height: 0 });
  const [hover, setHover] = useState<{ x: number; y: number } | null>(null);
  // Price picked with the keyboard; the pointer takes precedence over it.
  const [picked, setPicked] = useState<number | null>(null);

  /* ---- responsive sizing ---- */
  useEffect(() => {
    const wrapper = wrapperRef.current;
    if (!wrapper) return;
    const observer = new ResizeObserver((entries) => {
      const rect = entries[0]?.contentRect;
      setDims({
        width: rect?.width ?? wrapper.clientWidth,
        height: rect?.height ?? wrapper.clientHeight,
      });
    });
    observer.observe(wrapper);
    return () => observer.disconnect();
  }, []);

  const bidPoints = useMemo(() => bidDepth(bids), [bids]);
  const askPoints = useMemo(() => askDepth(asks), [asks]);

  const bestBid = bidPoints[bidPoints.length - 1]?.px ?? 0;
  const bestAsk = askPoints[0]?.px ?? 0;
  const fallbackMid =
    bestBid && bestAsk ? (bestBid + bestAsk) / 2 : bestBid || bestAsk;
  const safeMid = Number.isFinite(mid) && mid > 0 ? mid : fallbackMid;

  const { xMin, xMax, yMax, all } = useMemo(() => {
    const prices = [...bidPoints, ...askPoints].map((point) => point.px);
    let min = Math.min(safeMid, ...prices);
    let max = Math.max(safeMid, ...prices);
    if (!(max > min)) {
      const pad = safeMid > 0 ? safeMid * 0.001 : 1;
      min = safeMid - pad;
      max = safeMid + pad;
    }
    const peak = Math.max(
      bidPoints[0]?.size ?? 0,
      askPoints[askPoints.length - 1]?.size ?? 0,
      1e-12,
    );
    return {
      xMin: min,
      xMax: max,
      yMax: peak,
      all: [...bidPoints, ...askPoints],
    };
  }, [bidPoints, askPoints, safeMid]);

  const width = Math.max(0, Math.floor(dims.width));
  const height = Math.max(MIN_HEIGHT, Math.floor(dims.height));
  const plotW = Math.max(0, width - MARGINS.left - MARGINS.right);
  const plotH = Math.max(0, height - MARGINS.top - MARGINS.bottom);
  const baseY = MARGINS.top + plotH;
  const span = xMax - xMin || 1;

  const xOf = (px: number) => MARGINS.left + ((px - xMin) / span) * plotW;
  const yOf = (size: number) => MARGINS.top + plotH - (size / yMax) * plotH;

  const midX = xOf(safeMid);
  const xTicks = tickLabels(ticks(xMin, xMax, 5), formatPrice);
  const yTicks = ticks(0, yMax, 4);

  const bidPath = stepArea("bid", bidPoints, xOf, yOf, baseY);
  const askPath = stepArea("ask", askPoints, xOf, yOf, baseY);

  const onPointerMove = (event: PointerEvent<SVGRectElement>) => {
    const rect = event.currentTarget.getBoundingClientRect();
    const x = event.clientX - rect.left + MARGINS.left;
    const y = event.clientY - rect.top + MARGINS.top;
    if (all.length === 0 || plotW <= 0) return;
    setHover({ x, y });
  };

  // Resolve the nearest point on render so live book changes move the tooltip.
  const nearestIndex = (price: number) => {
    let nearest = 0;
    for (let i = 1; i < all.length; i++) {
      if (Math.abs(all[i].px - price) < Math.abs(all[nearest].px - price))
        nearest = i;
    }
    return nearest;
  };
  const target =
    hover && plotW > 0
      ? xMin + ((hover.x - MARGINS.left) / plotW) * span
      : picked;
  const activePoint = target == null ? undefined : all[nearestIndex(target)];
  const cursor =
    hover ??
    (activePoint ? { x: xOf(activePoint.px), y: yOf(activePoint.size) } : null);

  // The keyboard selector walks the levels in price order, from the best bid.
  const selected =
    picked == null ? Math.max(0, bidPoints.length - 1) : nearestIndex(picked);
  const selectedPoint = all[selected];

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    let next: number;
    if (event.key === "ArrowRight" || event.key === "ArrowUp")
      next = selected + 1;
    else if (event.key === "ArrowLeft" || event.key === "ArrowDown")
      next = selected - 1;
    else if (event.key === "Home") next = 0;
    else if (event.key === "End") next = all.length - 1;
    else return;
    event.preventDefault();
    const point = all[Math.min(all.length - 1, Math.max(0, next))];
    if (!point) return;
    setHover(null);
    setPicked(point.px);
  };

  return (
    <div
      ref={wrapperRef}
      className="relative min-h-[240px] min-w-0 flex-1 rounded-xl outline-none focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-(--terminal-accent) focus-visible:outline-solid"
      style={{ "--dc-bid": bidColor, "--dc-ask": askColor } as CSSProperties}
      role="slider"
      tabIndex={0}
      aria-label={`${label}, by price level`}
      aria-valuemin={0}
      aria-valuemax={Math.max(0, all.length - 1)}
      aria-valuenow={selected}
      aria-valuetext={
        selectedPoint
          ? `${selected < bidPoints.length ? "Bid" : "Ask"} ${formatPrice(selectedPoint.px)}, size ${formatSize(selectedPoint.size)}, ${formatNotional(selectedPoint.notional)}`
          : "No levels"
      }
      onKeyDown={onKeyDown}
      onBlur={() => setPicked(null)}
      onPointerLeave={() => setHover(null)}
    >
      {width > 0 ? (
        <svg
          width={width}
          height={height}
          viewBox={`0 0 ${width} ${height}`}
          className="absolute inset-0 block"
          role="img"
          aria-label={label}
        >
          {/* y ticks */}
          {yTicks.map((value, i) => (
            <g key={`y-${i}`}>
              <line
                x1={MARGINS.left}
                x2={MARGINS.left + plotW}
                y1={yOf(value)}
                y2={yOf(value)}
                stroke="var(--border)"
                strokeOpacity={0.5}
              />
              <text
                x={MARGINS.left - 6}
                y={yOf(value)}
                textAnchor="end"
                dominantBaseline="middle"
                {...TEXT}
              >
                {formatSize(value)}
              </text>
            </g>
          ))}

          {/* stepped cumulative areas */}
          {bidPath ? (
            <path
              d={bidPath}
              fill="var(--dc-bid)"
              fillOpacity={0.18}
              stroke="var(--dc-bid)"
              strokeWidth={1.5}
              strokeLinejoin="round"
            />
          ) : null}
          {askPath ? (
            <path
              d={askPath}
              fill="var(--dc-ask)"
              fillOpacity={0.18}
              stroke="var(--dc-ask)"
              strokeWidth={1.5}
              strokeLinejoin="round"
            />
          ) : null}

          {/* dashed mid line */}
          <line
            x1={midX}
            x2={midX}
            y1={MARGINS.top}
            y2={baseY}
            stroke="var(--muted-foreground)"
            strokeDasharray="4 3"
            strokeOpacity={0.7}
          />

          {/* x ticks */}
          {xTicks.map((label, i) => (
            <text
              key={`x-${i}`}
              x={MARGINS.left + (i / (xTicks.length - 1)) * plotW}
              y={baseY + 14}
              textAnchor={
                i === 0 ? "start" : i === xTicks.length - 1 ? "end" : "middle"
              }
              {...TEXT}
            >
              {label}
            </text>
          ))}

          {/* baseline */}
          <line
            x1={MARGINS.left}
            x2={MARGINS.left + plotW}
            y1={baseY}
            y2={baseY}
            stroke="var(--border)"
          />

          {/* crosshair */}
          {cursor ? (
            <g pointerEvents="none">
              <line
                x1={cursor.x}
                x2={cursor.x}
                y1={MARGINS.top}
                y2={baseY}
                stroke="var(--muted-foreground)"
                strokeDasharray="3 3"
                strokeOpacity={0.5}
              />
              <line
                x1={MARGINS.left}
                x2={MARGINS.left + plotW}
                y1={cursor.y}
                y2={cursor.y}
                stroke="var(--muted-foreground)"
                strokeDasharray="3 3"
                strokeOpacity={0.5}
              />
            </g>
          ) : null}

          {/* pointer capture */}
          <rect
            x={MARGINS.left}
            y={MARGINS.top}
            width={plotW}
            height={plotH}
            fill="transparent"
            onPointerMove={onPointerMove}
            onPointerLeave={() => setHover(null)}
          />
        </svg>
      ) : null}

      {/* tooltip */}
      {cursor && activePoint ? (
        <div
          className="bg-popover border-border pointer-events-none absolute z-10 rounded-md border px-2 py-1 text-[11px] tabular-nums shadow-sm"
          style={{
            left: Math.min(cursor.x + 10, Math.max(0, width - 150)),
            top: Math.max(0, cursor.y - 44),
          }}
        >
          <div className="text-muted-foreground">
            {formatPrice(activePoint.px)}
          </div>
          <div>Size {formatSize(activePoint.size)}</div>
          <div className="text-muted-foreground">
            {formatNotional(activePoint.notional)}
          </div>
        </div>
      ) : null}
    </div>
  );
}

const STATE_LABELS = {
  live: "Live",
  loading: "Loading",
  stale: "Stale",
  simulated: "Simulated",
} as const;

/** Moves a stand-in book so its own midpoint sits at `mid`. */
function recentre(bids: BookLevel[], asks: BookLevel[], mid: number) {
  const own = ((bids[0]?.px ?? 0) + (asks[0]?.px ?? 0)) / 2;
  if (!(mid > 0) || !(own > 0)) return { bids, asks };
  const move = (level: BookLevel) => ({ ...level, px: (level.px * mid) / own });
  return { bids: bids.map(move), asks: asks.map(move) };
}

export function DepthChart({ coin, mid }: { coin: string; mid: number }) {
  const { bids, asks, status, source } = useOrderBook(coin, DEPTH_SIG_FIGS);
  // The seed is recentred on the mid; retained live levels keep their prices.
  const state =
    source === "live"
      ? status === "live"
        ? "live"
        : "stale"
      : status === "simulated"
        ? "simulated"
        : "loading";
  const standIn = source === "seed";
  const book = useMemo(
    () => (standIn ? recentre(bids, asks, mid) : { bids, asks }),
    [standIn, bids, asks, mid],
  );
  return (
    <Panel className="relative flex h-full min-h-[240px] min-w-0 flex-col">
      <DepthCurve
        bids={book.bids}
        asks={book.asks}
        // A stale book centres on its own prices: the market has moved on.
        mid={state === "stale" ? 0 : mid}
        label={`Cumulative depth for ${coin}`}
        formatPrice={formatPrice}
        formatSize={formatAmount}
        formatNotional={formatUsd}
        bidColor="var(--terminal-long)"
        askColor="var(--terminal-short)"
      />
      <p
        role="status"
        className="bg-card pointer-events-none absolute top-2 left-1/2 flex -translate-x-1/2 items-center gap-1 rounded px-1.5 text-[11px] text-(--terminal-subtle)"
      >
        <span aria-hidden="true" className="size-1.5 rounded-full bg-current" />
        {STATE_LABELS[state]}
      </p>
    </Panel>
  );
}
