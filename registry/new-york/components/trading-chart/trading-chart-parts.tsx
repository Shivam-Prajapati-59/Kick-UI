import { useId, type ReactNode } from "react";
import {
  Brush,
  Eraser,
  Minus,
  MousePointer2,
  MoveVertical,
  Percent,
  Square,
  Trash2,
  TrendingUp,
  Undo2,
  type LucideIcon,
} from "lucide-react";
import { motion } from "motion/react";
import Image from "next/image";
import { cn } from "@/lib/utils";
import type { DrawingTool } from "./drawings";
import {
  DOWN_TEXT,
  INDICATORS,
  INDICATOR_COLORS,
  UP_TEXT,
  formatPriceByMagnitude,
  type IndicatorId,
  type OhlcLegend,
  type TradingFeedStatus,
} from "./trading-chart-utils";

export const SKELETON =
  "bg-muted animate-pulse rounded motion-reduce:animate-none";

/**
 * Holds the exact box of a figure that must not be read yet: a skeleton while
 * loading, empty space otherwise.
 */
export function Veil({
  hidden,
  loading,
  children,
}: {
  hidden: boolean;
  loading: boolean;
  children: ReactNode;
}) {
  if (!hidden) return children;
  return (
    <span aria-hidden="true" className={cn(loading && SKELETON)}>
      <span className="invisible">{children}</span>
    </span>
  );
}

const DRAW_TOOLS: { id: DrawingTool; label: string; icon: LucideIcon }[] = [
  { id: "cursor", label: "Pan", icon: MousePointer2 },
  { id: "trend", label: "Trend line", icon: TrendingUp },
  { id: "horizontal", label: "Horizontal line", icon: Minus },
  { id: "vertical", label: "Vertical line", icon: MoveVertical },
  { id: "rectangle", label: "Rectangle", icon: Square },
  { id: "fib", label: "Fib retracement", icon: Percent },
  { id: "brush", label: "Brush (drag to draw)", icon: Brush },
  { id: "eraser", label: "Eraser (click a drawing to delete)", icon: Eraser },
];

export function DrawingRail({
  tool,
  selectTool,
  undoDrawing,
  clearDrawings,
  hasDrawings,
}: {
  tool: DrawingTool;
  selectTool: (tool: DrawingTool) => void;
  undoDrawing: () => void;
  clearDrawings: () => void;
  hasDrawings: boolean;
}) {
  const uid = useId();
  return (
    <>
      <div
        role="toolbar"
        aria-label="Drawing tools"
        className="flex flex-col items-center gap-1 px-2 py-3"
      >
        {DRAW_TOOLS.map(({ id, label, icon: Icon }) => (
          <motion.button
            key={id}
            type="button"
            title={label}
            aria-label={label}
            aria-pressed={tool === id}
            onClick={() => selectTool(id)}
            whileTap={{ scale: 0.9 }}
            transition={{ duration: 0.15 }}
            className={cn(
              "focus-visible:ring-ring relative grid h-8 w-8 place-items-center rounded-md transition-colors outline-none focus-visible:ring-2",
              tool === id
                ? "text-foreground"
                : "text-muted-foreground hover:text-foreground hover:bg-secondary/50",
            )}
          >
            {tool === id && (
              <motion.span
                layoutId={`trading-chart-tool-${uid}`}
                className="bg-secondary absolute inset-0 rounded-md"
                transition={{
                  type: "spring",
                  stiffness: 500,
                  damping: 45,
                }}
              />
            )}
            <Icon className="relative z-10 h-4 w-4" />
          </motion.button>
        ))}
        <div className="mt-auto flex flex-col items-center gap-1 pt-2">
          <motion.button
            type="button"
            title="Undo last drawing"
            aria-label="Undo last drawing"
            onClick={undoDrawing}
            disabled={!hasDrawings}
            whileTap={{ scale: 0.9 }}
            transition={{ duration: 0.15 }}
            className="focus-visible:ring-ring text-muted-foreground hover:text-foreground hover:bg-secondary/50 grid h-8 w-8 place-items-center rounded-md transition-colors outline-none focus-visible:ring-2 disabled:pointer-events-none disabled:opacity-40"
          >
            <Undo2 className="h-4 w-4" />
          </motion.button>
          <motion.button
            type="button"
            title="Delete all drawings"
            aria-label="Delete all drawings"
            onClick={clearDrawings}
            disabled={!hasDrawings}
            whileTap={{ scale: 0.9 }}
            transition={{ duration: 0.15 }}
            className="focus-visible:ring-ring text-muted-foreground hover:text-foreground hover:bg-secondary/50 grid h-8 w-8 place-items-center rounded-md transition-colors outline-none focus-visible:ring-2 disabled:pointer-events-none disabled:opacity-40"
          >
            <Trash2 className="h-4 w-4" />
          </motion.button>
        </div>
      </div>
      <span
        aria-hidden="true"
        className="bg-border my-3 w-px shrink-0 self-stretch"
      />
    </>
  );
}

export function PairPrice({
  symbol,
  quote,
  logoSrc,
  feedStatus,
  lastClose,
  change,
  changePct,
  hidden,
  loading,
}: {
  symbol: string;
  quote: string;
  logoSrc: string | undefined;
  feedStatus: TradingFeedStatus | undefined;
  lastClose: number;
  change: number;
  changePct: number;
  hidden: boolean;
  loading: boolean;
}) {
  const up = change >= 0;
  return (
    <>
      <div className="flex items-center gap-2">
        {logoSrc && (
          <Image
            src={logoSrc}
            alt={`${symbol} logo`}
            width={24}
            height={24}
            className="h-6 w-6 rounded-full"
          />
        )}
        <h2 className="text-lg font-bold tracking-tight">
          {symbol}{" "}
          <span className="text-muted-foreground font-medium">/ {quote}</span>
        </h2>
        {feedStatus && (
          <span
            className="relative flex h-2 w-2 shrink-0"
            title={
              feedStatus === "live"
                ? "Live feed"
                : feedStatus === "connecting"
                  ? "Connecting to live feed…"
                  : "Simulated feed"
            }
          >
            {feedStatus !== "simulated" && (
              <span
                className={cn(
                  "absolute inline-flex h-full w-full animate-ping rounded-full opacity-60 motion-reduce:animate-none",
                  feedStatus === "live" ? "bg-emerald-400" : "bg-amber-400",
                )}
              />
            )}
            <span
              className={cn(
                "relative inline-flex h-2 w-2 rounded-full",
                feedStatus === "live"
                  ? "bg-emerald-400"
                  : feedStatus === "connecting"
                    ? "bg-amber-400"
                    : "bg-zinc-500",
              )}
            />
          </span>
        )}
      </div>
      <div className="flex items-baseline gap-2">
        <Veil hidden={hidden} loading={loading}>
          <span className="inline-block min-w-[10ch] font-mono text-xl font-semibold tabular-nums sm:text-2xl">
            {formatPriceByMagnitude(lastClose)}
          </span>
        </Veil>
        <Veil hidden={hidden} loading={loading}>
          <span
            className={cn(
              "font-mono text-sm tabular-nums",
              up ? UP_TEXT : DOWN_TEXT,
            )}
          >
            {up ? "+" : ""}
            {formatPriceByMagnitude(change)} ({up ? "+" : ""}
            {changePct.toFixed(2)}%)
          </span>
        </Veil>
      </div>
    </>
  );
}

export function OhlcRow({
  shown,
  indicators,
  hidden,
  loading,
  children,
}: {
  shown: OhlcLegend;
  indicators: { id: IndicatorId; value: number | undefined }[];
  hidden: boolean;
  loading: boolean;
  /** Trailing hints, never veiled. */
  children: ReactNode;
}) {
  const barColor = shown.close >= shown.open ? UP_TEXT : DOWN_TEXT;
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 px-4 pt-2 font-mono text-xs tabular-nums">
      <Veil hidden={hidden} loading={loading}>
        <span className="text-muted-foreground">
          O{" "}
          <span className={barColor}>{formatPriceByMagnitude(shown.open)}</span>
        </span>
      </Veil>
      <Veil hidden={hidden} loading={loading}>
        <span className="text-muted-foreground">
          H{" "}
          <span className={barColor}>{formatPriceByMagnitude(shown.high)}</span>
        </span>
      </Veil>
      <Veil hidden={hidden} loading={loading}>
        <span className="text-muted-foreground">
          L{" "}
          <span className={barColor}>{formatPriceByMagnitude(shown.low)}</span>
        </span>
      </Veil>
      <Veil hidden={hidden} loading={loading}>
        <span className="text-muted-foreground">
          C{" "}
          <span className={barColor}>
            {formatPriceByMagnitude(shown.close)}
          </span>
        </span>
      </Veil>
      {shown.volume != null && (
        <Veil hidden={hidden} loading={loading}>
          <span className="text-muted-foreground">
            Vol{" "}
            <span className="text-foreground">
              {shown.volume >= 1_000_000
                ? `${(shown.volume / 1_000_000).toFixed(2)}M`
                : shown.volume >= 1_000
                  ? `${(shown.volume / 1_000).toFixed(2)}K`
                  : shown.volume.toFixed(2)}
            </span>
          </span>
        </Veil>
      )}
      {indicators.map(({ id, value }) => {
        const available = value !== undefined && !Number.isNaN(value);
        if (!available && !loading) return null;
        const label =
          INDICATORS.find((indicator) => indicator.id === id)?.label ?? id;
        return (
          <Veil key={id} hidden={hidden || !available} loading={loading}>
            <span className="text-muted-foreground">
              {label}{" "}
              <span
                className="inline-block min-w-[7ch] text-right"
                style={{ color: INDICATOR_COLORS[id] }}
              >
                {available ? formatPriceByMagnitude(value) : "0.000"}
              </span>
            </span>
          </Veil>
        );
      })}
      {children}
    </div>
  );
}
