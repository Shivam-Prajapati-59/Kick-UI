"use client";
import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from "react";
import {
  AnimatePresence,
  motion,
  MotionConfig,
  useReducedMotion,
} from "motion/react";
import { cn } from "@/lib/utils";
import {
  candlePalettes,
  type CandlePalette,
} from "./candlestick-chart-palettes";
import {
  ChangeBadge,
  LiveDot,
  RollingDigits,
  TimeframePicker,
} from "./candlestick-chart-parts";
import { CandlePlot, PlotContext } from "./candlestick-chart-plot";
import {
  GLIDE,
  PointerLayer,
  PriceMarker,
  useCandlePointer,
} from "./candlestick-chart-pointer";
import {
  formatCompact,
  formatPrice,
  formatStep,
  formatTagPrice,
  formatTime,
  gutterWidth,
  placeholderCandles,
  priceScale,
  stepSeconds,
  TIME_AXIS_H,
  type Candle,
} from "./candlestick-chart-utils";

export type { Candle, CandlePalette };

const NARROW_LIMIT = 40;

const SKELETON =
  "bg-muted-foreground/15 animate-pulse rounded-lg motion-reduce:animate-none";
const FADE = { duration: 0.2, ease: [0.23, 1, 0.32, 1] } as const;

export interface CandlestickChartProps extends Omit<
  React.ComponentPropsWithoutRef<"div">,
  "onChange"
> {
  /** Candles to render, oldest first. Append or update the last one to stream live data. */
  candles: Candle[];
  /** Base symbol, e.g. "BTC". */
  symbol: string;
  /** Quote symbol shown after the slash. @default "USD" */
  quote?: string;
  /** Optional icon shown left of the symbol. */
  icon?: ReactNode;
  /** Chart data state. @default "ready" */
  status?: "ready" | "loading" | "reconnecting" | "failed";
  /** Called by the Try again button in the failed state. */
  onRetry?: () => void;
  /** Show the live dot and the moving price tag. @default false */
  live?: boolean;
  /** Timeframes: pills on wide charts, a dropdown on narrow ones. Omit to hide. */
  timeframes?: string[];
  /** Active timeframe pill (controlled). */
  timeframe?: string;
  /** Called with the timeframe pill picked by the user. */
  onTimeframeChange?: (timeframe: string) => void;
  /** Buttons shown under the timeframes. */
  actions?: ReactNode;
  /** Show volume bars in the bottom of the plot. @default false */
  showVolume?: boolean;
  /** Plot height in px, excluding the time axis. @default 320 */
  height?: number;
  /** Ready-made colours with light and dark versions. @default "neon" */
  palette?: CandlePalette;
  /** Your own up colour, over the palette. Any CSS colour. */
  upColor?: string;
  /** Your own down colour, over the palette. Any CSS colour. */
  downColor?: string;
  /** Called with the scrubbed candle, or null when scrubbing ends. */
  onCandleChange?: (candle: Candle | null) => void;
  /** Maximum candles to show; defaults to every candle passed in. @default all passed candles */
  visibleCandles?: number;
  /** Formats every displayed price. @default built-in price format */
  priceFormatter?: (value: number) => string;
  /** Candle body treatment. @default "solid" */
  candleStyle?: "solid" | "hollow";
  /** Extra Recharts elements drawn in the plot, e.g. a Line or ReferenceLine. */
  children?: ReactNode;
}

/** Move of the current candle, so it always matches the timeframe. */
function changeOf(candle: Candle | null) {
  if (!candle) return { change: 0, pct: 0 };
  const change = candle.close - candle.open;
  return { change, pct: candle.open !== 0 ? (change / candle.open) * 100 : 0 };
}

export function CandlestickChart({
  candles,
  symbol,
  quote = "USD",
  icon,
  status = "ready",
  onRetry,
  live = false,
  timeframes,
  timeframe,
  onTimeframeChange,
  actions,
  showVolume = false,
  height = 320,
  palette = "neon",
  upColor,
  downColor,
  onCandleChange,
  visibleCandles,
  priceFormatter,
  candleStyle = "solid",
  children,
  className,
  style,
  ...rest
}: CandlestickChartProps) {
  const [internalTimeframe, setInternalTimeframe] = useState(
    timeframes?.[0] ?? "",
  );
  const activeTimeframe = timeframe ?? internalTimeframe;
  const loading = status === "loading";
  const failed = status === "failed";
  const placeholderMode = candles.length === 0 && (loading || failed);
  // Old candles under a new timeframe are dimmed until theirs arrive.
  const dim = cn(
    "transition-opacity duration-200 ease-[cubic-bezier(0.23,1,0.32,1)]",
    candles.length > 0 && (loading || failed) && "opacity-40",
    loading && "delay-200",
  );
  // A price that replaces the skeleton fades in; one there from the start
  // does not.
  const [wasEmpty, setWasEmpty] = useState(candles.length === 0);
  if (candles.length === 0 && !wasEmpty) setWasEmpty(true);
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

  const narrow = width > 0 && width < 480;
  const wanted = Number.isFinite(visibleCandles)
    ? Math.max(1, Math.floor(visibleCandles as number))
    : Infinity;
  const limit = narrow ? Math.min(NARROW_LIMIT, wanted) : wanted;
  const display = useMemo(() => {
    if (placeholderMode) return placeholderCandles(narrow ? NARROW_LIMIT : 56);
    return candles.length > limit ? candles.slice(-limit) : candles;
  }, [candles, limit, narrow, placeholderMode]);
  const lastCandle = display.length > 0 ? display[display.length - 1] : null;
  const showPrice = priceFormatter ?? formatPrice;
  const showTag = priceFormatter ?? formatTagPrice;
  const gutter = gutterWidth(display, showTag);
  const plotW = Math.max(0, width - gutter);
  // From all candles, so one visible candle still knows its timeframe.
  const step = stepSeconds(placeholderMode ? display : candles);
  const period = formatStep(step);
  const scale = useMemo(
    () => priceScale(display, height, showVolume),
    [display, height, showVolume],
  );
  const empty = !placeholderMode && candles.length === 0;
  const interactive = !placeholderMode && !failed && !empty;
  // New data reshapes the candles; a resize or one more candle snaps.
  const [seen, setSeen] = useState({
    width,
    display,
    showVolume,
    snap: true,
    slide: 0,
  });
  if (
    seen.width !== width ||
    seen.display !== display ||
    seen.showVolume !== showVolume
  ) {
    const before = seen.display[seen.display.length - 1]?.time;
    const appended =
      before !== undefined && display[display.length - 2]?.time === before;
    const resized = seen.width !== width;
    const slides =
      appended && !resized && seen.display.length === display.length;
    setSeen({
      width,
      display,
      showVolume,
      snap: resized || appended,
      slide: slides && !reduced ? display[display.length - 1].time : seen.slide,
    });
  }
  const duration = reduced || seen.snap ? 0 : 0.25;

  const { activeIndex, keyboard, handlers } = useCandlePointer({
    candles: display,
    enabled: interactive,
    left: gutter,
    plotWidth: plotW,
    onCandleChange,
  });
  const selected = activeIndex >= 0 ? display[activeIndex] : null;
  const activeX =
    gutter + ((activeIndex + 0.5) * plotW) / Math.max(1, display.length);
  // The price line rests on the live price and moves to the chosen candle.
  const marked = selected ?? (live && interactive ? lastCandle : null);
  const markerY = marked ? scale.y(marked.close) : null;
  const glide = keyboard ? 0 : GLIDE;
  const hollow = candleStyle === "hollow";
  const muted = failed || placeholderMode;
  const plotState = useMemo(
    () => ({ activeIndex, markerY, duration, hollow, muted }),
    [activeIndex, markerY, duration, hollow, muted],
  );
  const announcement = selected
    ? `${symbol} ${formatTime(selected.time, step, "full")}, open ${showPrice(selected.open)}, high ${showPrice(selected.high)}, low ${showPrice(selected.low)}, close ${showPrice(selected.close)}${selected.volume != null ? `, volume ${formatCompact(selected.volume)}` : ""}`
    : "";
  const statusText = failed
    ? "Couldn't load prices."
    : loading
      ? "Loading prices."
      : status === "reconnecting"
        ? "Reconnecting."
        : "";
  const { change, pct } = changeOf(lastCandle);
  const sign = change >= 0 ? "+" : "-";
  const label = placeholderMode
    ? `${symbol} / ${quote} candlestick chart. ${loading ? "Loading chart." : "Couldn't load prices."}`
    : lastCandle
      ? `${symbol} / ${quote} candlestick chart. Last price ${showPrice(lastCandle.close)}, change ${sign}${showPrice(Math.abs(change))} (${sign}${Math.abs(pct).toFixed(2)}%) in the current ${period} candle. Use arrow keys to inspect candles.`
      : `${symbol} / ${quote} candlestick chart. No candles yet.`;
  const handleTimeframe = (next: string) => {
    if (next === activeTimeframe) return;
    if (timeframe === undefined) setInternalTimeframe(next);
    onTimeframeChange?.(next);
  };
  return (
    <MotionConfig reducedMotion="user">
      <div
        {...rest}
        className={cn(
          "bg-card text-card-foreground w-full overflow-hidden rounded-2xl",
          candlePalettes[palette],
          "[--cc-pointer:oklch(0.55_0.22_264)] dark:[--cc-pointer:oklch(0.62_0.21_270)]",
          className,
        )}
        style={
          {
            ...style,
            ...(upColor != null ? { "--cc-up": upColor } : {}),
            ...(downColor != null ? { "--cc-down": downColor } : {}),
          } as CSSProperties
        }
      >
        <div className="@container px-4 pt-4 sm:px-5 sm:pt-5">
          <div className="flex justify-between gap-4">
            <div className="min-w-0">
              <div className="flex h-9 items-center gap-2 @xl:h-7">
                {icon ? (
                  <span
                    aria-hidden="true"
                    className="grid h-7 w-7 shrink-0 place-items-center"
                  >
                    {icon}
                  </span>
                ) : null}
                <h3 className="truncate text-base font-semibold tracking-tight">
                  {symbol}/{quote}
                </h3>
                <LiveDot live={live} status={status} />
              </div>
              <div className="mt-2 flex min-h-15 items-center @xs:min-h-9 @xl:min-h-12">
                {placeholderMode && loading ? (
                  <span
                    aria-hidden="true"
                    className={cn(SKELETON, "h-8 w-44 @xl:h-10 @xl:w-60")}
                  />
                ) : lastCandle && !placeholderMode ? (
                  <motion.div
                    key="price"
                    initial={wasEmpty ? { opacity: 0 } : false}
                    animate={{ opacity: 1 }}
                    transition={FADE}
                    className="flex flex-wrap items-center gap-x-3 gap-y-1.5"
                  >
                    <RollingDigits
                      value={lastCandle.close}
                      formatter={showPrice}
                      className="text-3xl font-semibold tracking-tighter @xl:text-5xl"
                    />
                    <span className={cn("inline-flex", dim)}>
                      <ChangeBadge pct={pct} />
                    </span>
                  </motion.div>
                ) : (
                  <span className="text-muted-foreground text-3xl leading-none font-semibold @xl:text-5xl">
                    —
                  </span>
                )}
              </div>
            </div>
            <div className="flex shrink-0 flex-col items-end gap-2">
              {timeframes && timeframes.length > 0 ? (
                <TimeframePicker
                  items={timeframes}
                  value={activeTimeframe}
                  onValueChange={handleTimeframe}
                />
              ) : null}
              {actions ? (
                <div className="flex items-center gap-1">{actions}</div>
              ) : null}
            </div>
          </div>
        </div>
        <div
          ref={plotRef}
          role="group"
          tabIndex={0}
          aria-label={label}
          aria-busy={loading || undefined}
          className="focus-visible:outline-ring relative mx-4 mt-4 mb-4 touch-pan-y rounded-lg outline-none select-none focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-solid sm:mx-5 sm:mt-5 sm:mb-5"
          style={{ height: height + TIME_AXIS_H }}
          {...handlers}
        >
          {width > 0 && !empty ? (
            <div
              aria-hidden="true"
              className={cn(
                "pointer-events-none",
                dim,
                placeholderMode && "opacity-40",
                failed && "opacity-25 blur-[3px]",
              )}
            >
              <div
                className={cn(
                  placeholderMode &&
                    loading &&
                    "animate-pulse motion-reduce:animate-none",
                )}
              >
                <PlotContext.Provider value={plotState}>
                  <CandlePlot
                    candles={display}
                    width={width}
                    height={height}
                    gutter={gutter}
                    step={step}
                    scale={scale}
                    showVolume={showVolume}
                    slide={seen.slide}
                    priceFormatter={priceFormatter}
                  >
                    {placeholderMode ? null : children}
                  </CandlePlot>
                </PlotContext.Provider>
              </div>
            </div>
          ) : null}
          {width > 0 ? (
            <>
              <PriceMarker
                price={marked?.close ?? null}
                y={markerY ?? 0}
                left={gutter}
                rolling={!selected}
                duration={selected ? glide : duration}
                priceFormatter={showTag}
              />
              <PointerLayer
                candle={selected}
                x={activeX}
                y={markerY ?? 0}
                width={width}
                height={height}
                step={step}
                duration={glide}
                priceFormatter={showPrice}
              />
            </>
          ) : null}
          <AnimatePresence initial={false}>
            {failed ? (
              <motion.div
                key="failed"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0, transition: { duration: 0.12 } }}
                transition={FADE}
                className="absolute inset-0 flex flex-col items-center justify-center gap-3 text-center"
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
                    className="bg-foreground text-background focus-visible:outline-ring relative h-8 cursor-pointer rounded-full px-4 text-[13px] font-medium transition-[scale] duration-150 outline-none before:absolute before:-inset-1.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-solid active:scale-[0.97] motion-reduce:transition-none"
                  >
                    Try again
                  </button>
                ) : null}
              </motion.div>
            ) : null}
          </AnimatePresence>
          {empty ? (
            <p className="text-muted-foreground pointer-events-none absolute inset-0 flex items-center justify-center text-[15px]">
              No prices yet
            </p>
          ) : null}
        </div>
        <span role="status" aria-live="polite" className="sr-only">
          {statusText}
        </span>
        <span aria-live="polite" className="sr-only">
          {announcement}
        </span>
      </div>
    </MotionConfig>
  );
}
