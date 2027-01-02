"use client";
import {
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from "react";
import {
  animate,
  AnimatePresence,
  motion,
  MotionConfig,
  useMotionValue,
  useReducedMotion,
} from "motion/react";
import { cn } from "@/lib/utils";
import { pricePalettes, type PricePalette } from "./price-chart-palettes";
import { PricePlot } from "./price-chart-plot";
import { PriceMarker, usePricePointer } from "./price-chart-pointer";
import {
  formatRounded,
  formatShort,
  formatTime,
  formatUsd,
  placeholderData,
  priceScale,
  priceTicks,
  springTo,
  tagTop,
  type PricePoint,
} from "./price-chart-utils";

export type { PricePalette, PricePoint };

const PERIODS: Record<string, string> = {
  "1H": "Hour",
  "1D": "Today's",
  "1W": "Week",
  "1M": "Month",
  "1Y": "Year",
  All: "All-time",
};
/** Price with its currency sign small and raised. */
function Money({ children }: { children: string }) {
  const [, sign, amount] = /^([^\d\s.-]*)(.*)$/.exec(children) ?? [];
  return (
    <>
      {sign ? (
        <span className="relative -top-[0.42em] mr-px text-[0.6em] leading-none">
          {sign}
        </span>
      ) : null}
      {amount}
    </>
  );
}

/** Space right of the last point, so its dot is not cut off. */
const RIGHT = 7;
/** Active timeframe: the line colour, a little richer towards the bottom. */
const TAB_FILL =
  "linear-gradient(oklch(from var(--tone) calc(l + 0.03) calc(c * 1.1) calc(h + 7)), oklch(from var(--tone) l calc(c * 1.2) calc(h - 3)))";
/** Pointer glide in seconds. Keyboard steps use 0, so held keys never lag. */
const GLIDE = 0.12;
const SKELETON =
  "bg-muted-foreground/15 block animate-pulse rounded-[5px] motion-reduce:animate-none";
const FADE = { duration: 0.2, ease: [0.23, 1, 0.32, 1] } as const;

export interface PriceChartProps extends Omit<
  React.ComponentPropsWithoutRef<"div">,
  "onChange"
> {
  /** Prices to draw, oldest first. */
  data: PricePoint[];
  /** Token name, e.g. "Bitcoin". */
  name: string;
  /** Token symbol, e.g. "BTC". */
  symbol: string;
  /** Optional token logo, shown in a round well. */
  icon?: ReactNode;
  /** Amount the user owns. Adds its value to the bottom strip. */
  holdings?: number;
  /** Chart data state. @default "ready" */
  status?: "ready" | "loading" | "failed";
  /** Called by the Try again button in the failed state. */
  onRetry?: () => void;
  /** Timeframes under the chart. Omit to hide. */
  timeframes?: string[];
  /** Active timeframe (controlled). */
  timeframe?: string;
  /** Called with the timeframe picked by the user. */
  onTimeframeChange?: (timeframe: string) => void;
  /** Plot height in px. @default 182 */
  height?: number;
  /** Ready-made colours with light and dark versions. @default "ember" */
  palette?: PricePalette;
  /** Your own colour for a rise. Any CSS colour. */
  upColor?: string;
  /** Your own colour for a fall. Any CSS colour. */
  downColor?: string;
  /** One colour for the line and the active timeframe. Any CSS colour. */
  lineColor?: string;
  /** Formats every displayed price. @default US dollars */
  priceFormatter?: (value: number) => string;
  /** Called with the point under the pointer, or null when it leaves. */
  onPointChange?: (point: PricePoint | null) => void;
  /** Extra Recharts elements drawn in the plot, e.g. a ReferenceLine. */
  children?: ReactNode;
}

export function PriceChart({
  data,
  name,
  symbol,
  icon,
  holdings,
  status = "ready",
  onRetry,
  timeframes,
  timeframe,
  onTimeframeChange,
  height = 182,
  palette = "ember",
  upColor,
  downColor,
  lineColor,
  priceFormatter,
  onPointChange,
  children,
  className,
  style,
  ...rest
}: PriceChartProps) {
  const [ownTimeframe, setOwnTimeframe] = useState(timeframes?.[0] ?? "");
  const activeTimeframe = timeframe ?? ownTimeframe;
  const loading = status === "loading";
  const failed = status === "failed";
  const empty = data.length === 0;
  const waiting = empty && (loading || failed);
  /** Nothing to show and nothing on its way: dashes, not a skeleton. */
  const blank = empty && !loading;
  // Old prices under a new timeframe are dimmed until theirs arrive.
  const dim = cn(
    "transition-opacity duration-200 ease-[cubic-bezier(0.23,1,0.32,1)]",
    !empty && (loading || failed) && "opacity-40",
    loading && "delay-200",
  );
  // Values that replace a skeleton fade in; ones there from the start do not.
  const [wasEmpty, setWasEmpty] = useState(empty);
  if (empty && !wasEmpty) setWasEmpty(true);
  const enter = wasEmpty ? { opacity: 0 } : false;
  const shown = waiting ? placeholderData : data;
  const reduced = useReducedMotion() ?? false;

  const plotRef = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  useEffect(() => {
    const element = plotRef.current;
    if (!element) return;
    const observer = new ResizeObserver(([entry]) =>
      setWidth(Math.round(entry.contentRect.width)),
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  const scale = useMemo(() => priceScale(shown, height), [shown, height]);
  const ys = useMemo(
    () => shown.map((point) => scale.y(point.price)),
    [shown, scale],
  );
  const ticks = useMemo(
    // Down to the bottom edge, so the axis runs past the lowest price.
    () =>
      waiting
        ? []
        : priceTicks(
            scale.domain[0] +
              ((scale.domain[1] - scale.domain[0]) * 6) / height,
            scale.high,
          ),
    [waiting, scale, height],
  );
  const step = ticks.length > 1 ? ticks[1] - ticks[0] : 0;
  const showPrice = priceFormatter ?? formatUsd;
  const axisLabel = (value: number) =>
    priceFormatter ? priceFormatter(value) : formatShort(value, step || 1);
  const left = Math.max(
    40,
    ...ticks.map((tick) => Math.ceil(axisLabel(tick).length * 7.6 + 8)),
  );
  const plotWidth = Math.max(0, width - left - RIGHT);

  // New data reshapes the line; a resize or one more point snaps.
  const [seen, setSeen] = useState({ width, data: shown, snap: true });
  if (seen.width !== width || seen.data !== shown) {
    const before = seen.data[seen.data.length - 1]?.time;
    setSeen({
      width,
      data: shown,
      snap:
        seen.width !== width ||
        seen.data.length === 0 ||
        (before !== undefined && shown[shown.length - 2]?.time === before),
    });
  }
  const reshape = reduced || seen.snap ? 0 : 0.3;

  const { activeIndex, keyboard, handlers } = usePricePointer({
    data: shown,
    enabled: !waiting && !failed && !empty,
    left,
    plotWidth,
    onPointChange,
  });
  const selected = activeIndex >= 0 ? shown[activeIndex] : null;
  const index = selected ? activeIndex : shown.length - 1;
  const x =
    left +
    (shown.length > 1 ? (index / (shown.length - 1)) * plotWidth : plotWidth);
  // Leaving the chart glides back; a new timeframe moves with the line.
  const glide = reduced || keyboard ? 0 : GLIDE;
  const [wasSelected, setWasSelected] = useState(false);
  if (wasSelected !== (selected !== null) && selected) setWasSelected(true);
  if (wasSelected && seen.data !== shown) setWasSelected(false);
  const move = selected || wasSelected ? glide : reshape;
  const cut = useMotionValue(0);
  useEffect(() => {
    const controls = animate(cut, x, springTo(selected ? glide : reshape));
    return () => controls.stop();
  }, [cut, x, selected, glide, reshape]);

  const first = shown[0]?.price ?? 0;
  const last = shown[shown.length - 1]?.price ?? 0;
  const price = selected?.price ?? last;
  const changeTo = (to: number) =>
    first !== 0 ? ((to - first) / first) * 100 : 0;
  const pct = changeTo(price);
  const lastPct = changeTo(last);
  const toneOf = (up: boolean) => (up ? "var(--pc-up)" : "var(--pc-down)");
  const trend = toneOf(last >= first);
  const tone = waiting
    ? "var(--color-muted-foreground)"
    : `var(--pc-line, ${trend})`;
  // Your own up and down colours replace the palette's line colour too.
  const ownColors = upColor != null || downColor != null;
  // Three digits, or more when the axis steps are finer.
  const size = 10 ** Math.floor(Math.log10(Math.abs(price) || 1));
  const tagStep = Math.min(size / 100, step ? step / 10 : Infinity);
  const tag = priceFormatter
    ? priceFormatter(price)
    : formatShort(price, tagStep);
  const tagWidth = Math.ceil(tag.length * 6.2 + 8);
  const date = selected ? formatTime(shown, selected.time) : null;

  const period = PERIODS[activeTimeframe] ?? activeTimeframe;
  const strip = [
    [period ? `${period} Low` : "Low", scale.low],
    ...(holdings != null ? [["Your Holdings", price * holdings]] : []),
    [period ? `${period} High` : "High", scale.high],
  ] as [string, number][];
  const pillId = useId();
  const ready = !waiting && !empty;
  const label = ready
    ? `${name} price chart. ${showPrice(last)}, ${lastPct >= 0 ? "up" : "down"} ${Math.abs(lastPct).toFixed(2)}%${activeTimeframe ? ` over ${activeTimeframe}` : ""}. Use arrow keys to read earlier prices.`
    : `${name} price chart. ${loading ? "Loading." : failed ? "Couldn't load prices." : "No prices yet."}`;

  return (
    <MotionConfig reducedMotion="user">
      <div
        {...rest}
        className={cn(
          "bg-card text-card-foreground border-border @container w-full rounded-[50px] border-[3px] p-1.5",
          pricePalettes[palette],
          className,
        )}
        style={
          {
            ...style,
            ...(upColor != null ? { "--pc-up": upColor } : {}),
            ...(downColor != null ? { "--pc-down": downColor } : {}),
            ...(ownColors
              ? { "--pc-line": trend, "--pc-on": "var(--color-card)" }
              : {}),
            ...(lineColor != null ? { "--pc-line": lineColor } : {}),
          } as CSSProperties
        }
      >
        <div className="px-[15px] pt-[15px] pb-3">
          <div className="flex items-center justify-between gap-3">
            <div className="flex min-w-0 items-center gap-3 @sm:gap-4">
              {icon ? (
                <span
                  aria-hidden="true"
                  className="bg-muted/70 border-muted grid h-14 w-14 shrink-0 place-items-center rounded-full border-2 @sm:h-[68px] @sm:w-[68px]"
                >
                  {icon}
                </span>
              ) : null}
              <div className="min-w-0">
                <h3 className="truncate text-[22px] leading-7 font-normal tracking-tight @sm:text-[30px] @sm:leading-8">
                  {name}
                </h3>
                <p className="text-muted-foreground truncate text-[15px] leading-6 @sm:text-[18px]">
                  {symbol}
                </p>
              </div>
            </div>
            {empty && loading ? (
              <div aria-hidden="true" className="shrink-0 space-y-2.5 pr-1">
                <span className={cn(SKELETON, "ml-auto h-4 w-14")} />
                <span className={cn(SKELETON, "h-5 w-24")} />
              </div>
            ) : (
              <motion.div
                key={blank ? "blank" : "price"}
                initial={enter}
                animate={{ opacity: 1 }}
                transition={FADE}
                className="shrink-0 pr-1 text-right tabular-nums"
              >
                {empty ? null : (
                  <p
                    data-slot="price-change"
                    className={cn(
                      "text-[15px] leading-6 tracking-tight @sm:text-[19px]",
                      dim,
                    )}
                    style={{ color: toneOf(pct >= 0) }}
                  >
                    {pct >= 0 ? "+" : "-"}
                    {Math.abs(pct).toFixed(2)}%
                  </p>
                )}
                <p className="text-lg leading-7 font-medium tracking-tight @sm:text-[23px]">
                  {empty ? "\u2014" : <Money>{showPrice(price)}</Money>}
                </p>
              </motion.div>
            )}
          </div>

          <div
            ref={plotRef}
            role="group"
            tabIndex={0}
            aria-label={label}
            aria-busy={loading || undefined}
            className="focus-visible:outline-ring relative mt-3.5 touch-pan-y rounded-lg outline-none select-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-solid"
            style={{ height }}
            {...handlers}
          >
            {width > 0 && !(empty && !waiting) ? (
              <div
                className={cn(
                  dim,
                  waiting && "opacity-40",
                  failed && "opacity-25 blur-[3px]",
                )}
              >
                <div
                  aria-hidden="true"
                  className={cn(
                    "pointer-events-none",
                    waiting &&
                      loading &&
                      "animate-pulse motion-reduce:animate-none",
                  )}
                >
                  <PricePlot
                    data={shown}
                    ys={ys}
                    width={width}
                    height={height}
                    left={left}
                    right={RIGHT}
                    scale={scale}
                    ticks={ticks}
                    duration={reshape}
                    tone={tone}
                    cut={cut}
                    priceFormatter={priceFormatter}
                  >
                    {waiting ? null : children}
                  </PricePlot>
                </div>
                {ready ? (
                  // Waits for the line to arrive before landing on its end.
                  <motion.div
                    initial={enter}
                    animate={{ opacity: 1 }}
                    transition={{ ...FADE, delay: wasEmpty ? 0.2 : 0 }}
                  >
                    <PriceMarker
                      x={x}
                      y={ys[index]}
                      left={left}
                      width={width}
                      tone={tone}
                      tagTone={toneOf(pct >= 0)}
                      tag={tag}
                      tagWidth={tagWidth}
                      tagY={tagTop(ys, plotWidth, tagWidth, height)}
                      date={date}
                      duration={move}
                    />
                  </motion.div>
                ) : null}
              </div>
            ) : null}
            <AnimatePresence initial={false}>
              {failed ? (
                <motion.div
                  key="failed"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0, transition: { duration: 0.12 } }}
                  transition={FADE}
                  className="absolute inset-0 flex flex-col items-center justify-center gap-3"
                >
                  <p className="text-[15px] font-medium">
                    Couldn&apos;t load prices
                  </p>
                  {onRetry ? (
                    <button
                      type="button"
                      onClick={() => {
                        // The button is about to go; keep the keyboard here.
                        plotRef.current?.focus({ preventScroll: true });
                        onRetry();
                      }}
                      className="bg-foreground text-background focus-visible:outline-ring relative h-8 cursor-pointer rounded-[7px] px-4 text-[13px] font-medium transition-[scale] duration-150 outline-none before:absolute before:-inset-1.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-solid active:scale-[0.97] motion-reduce:transition-none"
                    >
                      Try again
                    </button>
                  ) : null}
                </motion.div>
              ) : null}
            </AnimatePresence>
            {empty && !waiting ? (
              <p className="text-muted-foreground absolute inset-0 grid place-items-center text-[15px]">
                No prices yet
              </p>
            ) : null}
          </div>

          {timeframes && timeframes.length > 0 ? (
            <div
              role="group"
              aria-label="Chart timeframe"
              className="isolate mt-4 flex gap-2"
              style={
                {
                  "--tone": `var(--pc-line, ${waiting ? "var(--pc-up)" : trend})`,
                } as CSSProperties
              }
            >
              {timeframes.map((item) => {
                const active = item === activeTimeframe;
                return (
                  <button
                    key={item}
                    type="button"
                    aria-pressed={active}
                    onClick={() => {
                      if (active) return;
                      if (timeframe === undefined) setOwnTimeframe(item);
                      onTimeframeChange?.(item);
                    }}
                    className="bg-muted text-muted-foreground hover:text-foreground focus-visible:outline-ring relative h-7 min-w-0 flex-1 cursor-pointer rounded-[7px] text-[13px] font-medium transition-[color,scale] duration-150 outline-none before:absolute before:-inset-x-1 before:-inset-y-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-solid active:scale-[0.97] aria-pressed:z-[1] aria-pressed:text-[var(--pc-on,var(--color-card))] motion-reduce:transition-none"
                  >
                    {active ? (
                      <motion.span
                        layoutId={pillId}
                        className="absolute inset-0 inset-ring inset-ring-white/25"
                        style={{ borderRadius: 7, backgroundImage: TAB_FILL }}
                        transition={springTo(0.25)}
                      />
                    ) : null}
                    <span className="relative">{item}</span>
                  </button>
                );
              })}
            </div>
          ) : null}
        </div>

        <dl className="flex gap-1.5">
          {strip.map(([title, value], position) => {
            const middle = position === 1 && strip.length === 3;
            const text =
              middle || priceFormatter
                ? showPrice(value)
                : formatRounded(value);
            return (
              <div
                key={position}
                className={cn(
                  "bg-muted min-w-0 flex-1 rounded-[7px] px-1 py-3 text-center first:rounded-bl-[41px] last:rounded-br-[41px]",
                  middle && "flex-[1.25]",
                )}
              >
                <dt
                  className={cn(
                    "truncate text-xs leading-4 @sm:text-[13px]",
                    !middle && "text-muted-foreground",
                  )}
                >
                  {title}
                </dt>
                <dd
                  className={cn(
                    "h-7 truncate text-[15px] font-medium tracking-tight tabular-nums @sm:text-[18px]",
                    middle && "text-[17px] @sm:text-[21px]",
                    text.length > 9 && !middle && "text-[13px] @sm:text-[14px]",
                    // Last, or a font size above would drop it.
                    "leading-7",
                  )}
                  style={
                    middle && ready ? { color: toneOf(pct >= 0) } : undefined
                  }
                >
                  {empty && loading ? (
                    <span
                      className={cn(
                        SKELETON,
                        "mx-auto mt-1.5 h-4 w-16 max-w-full",
                      )}
                    />
                  ) : (
                    <motion.span
                      key={blank ? "blank" : "value"}
                      initial={enter}
                      animate={{ opacity: 1 }}
                      transition={FADE}
                    >
                      <span className={dim}>
                        {empty ? "\u2014" : <Money>{text}</Money>}
                      </span>
                    </motion.span>
                  )}
                </dd>
              </div>
            );
          })}
        </dl>
        <span role="status" aria-live="polite" className="sr-only">
          {failed ? "Couldn't load prices." : loading ? "Loading prices." : ""}
        </span>
        <span aria-live="polite" className="sr-only">
          {selected ? `${date}, ${showPrice(selected.price)}` : ""}
        </span>
      </div>
    </MotionConfig>
  );
}
