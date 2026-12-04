"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type KeyboardEvent as ReactKeyboardEvent,
} from "react";
import { TimeframeTabs } from "@/components/ui/timeframe-tabs";
import {
  AreaSeries,
  BarSeries,
  CandlestickSeries,
  HistogramSeries,
  LineSeries,
  LineStyle,
  PriceScaleMode,
  createChart,
  type AutoscaleInfoProvider,
  type CandlestickData,
  type HistogramData,
  type IChartApi,
  type ISeriesApi,
  type LineData,
  type MouseEventParams,
  type SeriesPartialOptionsMap,
  type SeriesType,
  type Time,
  type UTCTimestamp,
} from "lightweight-charts";
import {
  Activity,
  AreaChart,
  BarChart3,
  Brush,
  Camera,
  CandlestickChart,
  ChartCandlestick,
  Check,
  Circle,
  Eraser,
  LineChart,
  Maximize2,
  Minimize2,
  Minus,
  MousePointer2,
  MoveVertical,
  Percent,
  RotateCcw,
  Square,
  Trash2,
  TrendingUp,
  Undo2,
  type LucideIcon,
} from "lucide-react";
import { MotionConfig, motion } from "motion/react";
import Image from "next/image";
import { cn } from "@/lib/utils";
import {
  DRAW_COLOR,
  hitTestDrawing,
  type Drawing,
  type DrawingAnchor,
  type DrawingTool,
} from "./drawings";
import { DrawingsPrimitive } from "./drawings-primitive";
import { bollinger, ema, heikinAshi, macd, rsi, sma, vwap } from "./indicators";
import { TIMEFRAMES } from "./market-data";

export type { Drawing, DrawingAnchor, DrawingTool };
export type { UTCTimestamp };

export interface TradingChartTimeframe {
  id: string;
  label: string;
}

export type TradingFeedStatus = "live" | "connecting" | "simulated";

export type ChartType =
  "candles" | "hollow" | "bars" | "line" | "area" | "heikinAshi";

export type IndicatorId =
  "ma20" | "ema50" | "bollinger" | "vwap" | "rsi" | "macd";

interface IndicatorDef {
  id: IndicatorId;
  label: string;
  /** Renders on the main pane, or in its own sub-pane. */
  pane: "main" | "sub";
}

const INDICATORS: IndicatorDef[] = [
  { id: "ma20", label: "MA 20", pane: "main" },
  { id: "ema50", label: "EMA 50", pane: "main" },
  { id: "bollinger", label: "Bollinger Bands", pane: "main" },
  { id: "vwap", label: "VWAP", pane: "main" },
  { id: "rsi", label: "RSI 14", pane: "sub" },
  { id: "macd", label: "MACD 12/26/9", pane: "sub" },
];

const CHART_TYPES: { id: ChartType; label: string }[] = [
  { id: "candles", label: "Candles" },
  { id: "hollow", label: "Hollow candles" },
  { id: "bars", label: "Bars" },
  { id: "line", label: "Line" },
  { id: "area", label: "Area" },
  { id: "heikinAshi", label: "Heikin Ashi" },
];

const CHART_TYPE_ICONS: Record<ChartType, LucideIcon> = {
  candles: CandlestickChart,
  hollow: Circle,
  bars: BarChart3,
  line: LineChart,
  area: AreaChart,
  heikinAshi: ChartCandlestick,
};

const INDICATOR_COLORS: Record<IndicatorId, string> = {
  ma20: "#2563eb",
  ema50: "#d97706",
  bollinger: "#7c3aed",
  vwap: "#db2777",
  rsi: "#059669",
  macd: "#4f46e5",
};

const BOLLINGER_MIDDLE_COLOR = "#94a3b8";
const MACD_SIGNAL_COLOR = "#d97706";
const MACD_UP = "rgba(5, 150, 105, 0.55)";
const MACD_DOWN = "rgba(220, 38, 38, 0.55)";

// Indicator lines stay quiet: no last-value badge or price line per series.
const INDICATOR_LINE = {
  lineWidth: 1,
  priceLineVisible: false,
  lastValueVisible: false,
  crosshairMarkerVisible: false,
} as const;

/** Translucent fill from a hex colour; other formats pass through. */
function fade(color: string, alpha: string) {
  return /^#[0-9a-f]{6}$/i.test(color) ? `${color}${alpha}` : color;
}

/** MACD histogram bars take the sign colour. */
function macdBars(values: number[], times: UTCTimestamp[]) {
  return lineDataFromValues(values, times).map((point) => ({
    ...point,
    color: point.value >= 0 ? MACD_UP : MACD_DOWN,
  }));
}
const RSI_LOWER = 30;
const RSI_UPPER = 70;
// Sub-panes share the height with the price pane (stretch 1) and volume (0.25).
const SUB_PANE_STRETCH = 0.3;
// Heikin Ashi opens depend on earlier bars; this many settle a bar.
const HEIKIN_TAIL = 60;
const heikinAshiTail = (
  candles: CandlestickData<UTCTimestamp>[],
  count: number,
) => heikinAshi(candles.slice(-(HEIKIN_TAIL + count - 1))).slice(-count);
const newestHeikinAshi = (candles: CandlestickData<UTCTimestamp>[]) =>
  heikinAshiTail(candles, 1).at(-1);

/** Index of the first entry at or after `time`, searched from the newest. */
function indexSince(data: { time: UTCTimestamp }[], time: UTCTimestamp) {
  let index = data.length;
  while (index > 0 && data[index - 1].time >= time) index -= 1;
  return index;
}
const MA20_PERIOD = 20;
const EMA50_PERIOD = 50;
const BOLLINGER_PERIOD = 20;
const BOLLINGER_MULT = 2;
const MACD_FAST = 12;
const MACD_SLOW = 26;
const MACD_SIGNAL = 9;
const RSI_PERIOD = 14;

/** Map computed indicator values onto chart time points, skipping warmup NaNs. */
function lineDataFromValues(
  values: number[],
  times: UTCTimestamp[],
): LineData<UTCTimestamp>[] {
  const data: LineData<UTCTimestamp>[] = [];
  for (let index = 0; index < values.length; index += 1) {
    const value = values[index];
    if (Number.isNaN(value)) continue;
    data.push({ time: times[index], value });
  }
  return data;
}

function hollowCandleData(
  candles: CandlestickData<UTCTimestamp>[],
  upColor: string,
  downColor: string,
) {
  return candles.map((candle, index) => {
    const previousClose = candles[index - 1]?.close ?? candle.open;
    const color = candle.close >= previousClose ? upColor : downColor;
    return {
      ...candle,
      color: candle.close < candle.open ? color : "transparent",
      borderColor: color,
      wickColor: color,
    };
  });
}

/** Colour options per chart type, shared by series creation and colour changes. */
function mainSeriesStyle(
  type: ChartType,
  upColor: string,
  downColor: string,
): SeriesPartialOptionsMap[SeriesType] {
  switch (type) {
    case "candles":
    case "heikinAshi":
      return {
        upColor,
        downColor,
        wickUpColor: upColor,
        wickDownColor: downColor,
        borderVisible: false,
      };
    case "hollow":
      // Hollow candles: transparent body, visible border + wick.
      return {
        upColor: "transparent",
        downColor: "transparent",
        wickUpColor: upColor,
        wickDownColor: downColor,
        borderVisible: true,
        borderUpColor: upColor,
        borderDownColor: downColor,
      };
    case "bars":
      return { upColor, downColor };
    case "line":
      return { color: upColor, lineWidth: 2 };
    case "area":
      return {
        topColor: fade(upColor, "47"),
        bottomColor: fade(upColor, "00"),
        lineColor: upColor,
        lineWidth: 2,
      };
  }
}

function createMainSeries(
  chart: IChartApi,
  type: ChartType,
  upColor: string,
  downColor: string,
): ISeriesApi<SeriesType, Time> {
  const definition =
    type === "bars"
      ? BarSeries
      : type === "line"
        ? LineSeries
        : type === "area"
          ? AreaSeries
          : CandlestickSeries;
  return chart.addSeries<SeriesType>(
    definition,
    mainSeriesStyle(type, upColor, downColor),
  );
}

/** Output lines of one indicator, in the order of the series they feed. */
function indicatorLines(
  id: IndicatorId,
  candles: CandlestickData<UTCTimestamp>[],
  volumes: HistogramData<UTCTimestamp>[] | undefined,
): number[][] {
  const closes = candles.map((candle) => candle.close);
  switch (id) {
    case "ma20":
      return [sma(closes, MA20_PERIOD)];
    case "ema50":
      return [ema(closes, EMA50_PERIOD)];
    case "bollinger": {
      const bands = bollinger(closes, BOLLINGER_PERIOD, BOLLINGER_MULT);
      return [bands.upper, bands.middle, bands.lower];
    }
    case "vwap":
      return [vwap(candles, volumes)];
    case "rsi":
      return [rsi(closes, RSI_PERIOD)];
    case "macd": {
      const result = macd(closes, MACD_FAST, MACD_SLOW, MACD_SIGNAL);
      return [result.macd, result.signal, result.histogram];
    }
  }
}

/** Adds an indicator's empty series; the sync effect writes their data. */
function createIndicatorSeries(
  chart: IChartApi,
  id: IndicatorId,
): ISeriesApi<SeriesType, Time>[] {
  const addLine = (color: string, paneIndex?: number) =>
    chart.addSeries(LineSeries, { ...INDICATOR_LINE, color }, paneIndex);
  const addPane = () => {
    const pane = chart.addPane();
    pane.setStretchFactor(SUB_PANE_STRETCH);
    return pane.paneIndex();
  };
  switch (id) {
    case "ma20":
    case "ema50":
    case "vwap":
      return [addLine(INDICATOR_COLORS[id])];
    case "bollinger":
      return [
        addLine(INDICATOR_COLORS.bollinger),
        addLine(BOLLINGER_MIDDLE_COLOR),
        addLine(INDICATOR_COLORS.bollinger),
      ];
    case "rsi": {
      const series = addLine(INDICATOR_COLORS.rsi, addPane());
      // Keep both guide levels in view even when the line stays inside them.
      const keepGuideLevels: AutoscaleInfoProvider = (base) => {
        const range = base()?.priceRange;
        return {
          priceRange: {
            minValue: Math.min(range?.minValue ?? RSI_LOWER, RSI_LOWER),
            maxValue: Math.max(range?.maxValue ?? RSI_UPPER, RSI_UPPER),
          },
        };
      };
      series.applyOptions({ autoscaleInfoProvider: keepGuideLevels });
      for (const price of [RSI_LOWER, RSI_UPPER]) {
        series.createPriceLine({
          price,
          color: INDICATOR_COLORS.rsi,
          lineStyle: LineStyle.Dashed,
        });
      }
      return [series];
    }
    case "macd": {
      const index = addPane();
      // Added first so the lines draw over the histogram.
      const histogram = chart.addSeries(
        HistogramSeries,
        { priceLineVisible: false, lastValueVisible: false },
        index,
      );
      return [
        addLine(INDICATOR_COLORS.macd, index),
        addLine(MACD_SIGNAL_COLOR, index),
        histogram,
      ];
    }
  }
}

function pointToAnchor(
  chart: IChartApi,
  series: ISeriesApi<SeriesType, Time>,
  point: { x: number; y: number },
): DrawingAnchor | null {
  const time = chart.timeScale().coordinateToTime(point.x);
  const price = series.coordinateToPrice(point.y);
  if (typeof time !== "number" || price == null) return null;
  return { time: time as UTCTimestamp, price: Number(price) };
}

export interface TradingChartProps {
  /** Candles to render. Append/update the last entry to stream live data. */
  candles: CandlestickData<UTCTimestamp>[];
  /** Volumes, matched to candles by time. Omit to hide the volume pane. */
  volumes?: HistogramData<UTCTimestamp>[];
  /**
   * Identity of the dataset. A change performs a full resync (setData +
   * refit) instead of an incremental last-bar update — pass the active
   * timeframe id (or symbol+timeframe) here.
   */
  dataKey?: string;
  /** Base asset label. @default "BTC" */
  symbol?: string;
  /** Quote asset label. @default "USD" */
  quote?: string;
  /** Coin/logo image URL shown next to the symbol. Hidden when omitted. */
  logoSrc?: string;
  /** Candle and wick colour for up bars. @default "#26a69a" */
  upColor?: string;
  /** Candle and wick colour for down bars. @default "#ef5350" */
  downColor?: string;
  /** Timeframe pills. Pass `[]` to hide the selector. */
  timeframes?: TradingChartTimeframe[];
  /** Controlled active timeframe id. */
  activeTimeframe?: string;
  /** Uncontrolled initial timeframe id. @default first timeframe */
  defaultTimeframe?: string;
  /** Called with the timeframe id when the user picks one. */
  onTimeframeChange?: (id: string) => void;
  /**
   * Feed state shown as a status dot. Omit to hide the dot entirely
   * (e.g. for static datasets).
   */
  feedStatus?: TradingFeedStatus;
  /** Show the drawing-tools rail. @default true */
  showDrawingTools?: boolean;
  /** Controlled drawings. */
  drawings?: Drawing[];
  /** Uncontrolled initial drawings. */
  defaultDrawings?: Drawing[];
  /** Called with the next drawings on every add / erase / undo / clear. */
  onDrawingsChange?: (drawings: Drawing[]) => void;
  /** Chart height in px. @default 380 */
  height?: number;
  /** Price lines to display. Entries whose price is not above zero are skipped. */
  priceLines?: {
    price: number;
    color: string;
    title?: string;
    style?: "solid" | "dashed";
  }[];
  /** Show the chart toolbar (chart type, indicators, log scale, fit, screenshot, fullscreen). @default false */
  showChartToolbar?: boolean;
  /** Chart type to render. Overrides `defaultChartType` when set. */
  chartType?: ChartType;
  /** Initial chart type. @default "candles" */
  defaultChartType?: ChartType;
  /** Called with the next chart type when the user picks one. */
  onChartTypeChange?: (type: ChartType) => void;
  /** Indicators visible on the chart. */
  indicators?: IndicatorId[];
  /** Initial indicators. @default [] */
  defaultIndicators?: IndicatorId[];
  /** Called with the next indicators on toggle. */
  onIndicatorsChange?: (ids: IndicatorId[]) => void;
  className?: string;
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

const subscribeNever = () => () => {};

const GRID_COLOR = "rgba(140, 160, 190, 0.12)";
const AXIS_TEXT_COLOR = "#8da1b9";
const UP_TEXT = "text-emerald-400";
const DOWN_TEXT = "text-red-400";

interface OhlcLegend {
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number | null;
  time: UTCTimestamp;
}

// A wrapped toolbar can leave a trigger near the card's left edge, where a
// right-aligned menu would be clipped.
function keepMenuInCard(menu: HTMLDivElement | null) {
  const card = menu?.closest("[data-chart-card]");
  if (!menu || !card) return;
  const cardRect = card.getBoundingClientRect();
  const menuRect = menu.getBoundingClientRect();
  menu.style.maxHeight = `${Math.max(96, cardRect.bottom - menuRect.top - 8)}px`;
  if (menuRect.left < cardRect.left) {
    menu.style.left = "0";
    menu.style.right = "auto";
  }
}

export function TradingChart({
  candles,
  volumes,
  dataKey,
  symbol = "BTC",
  quote = "USD",
  logoSrc,
  upColor = "#26a69a",
  downColor = "#ef5350",
  timeframes = TIMEFRAMES,
  activeTimeframe,
  defaultTimeframe,
  onTimeframeChange,
  feedStatus,
  showDrawingTools = true,
  drawings: controlledDrawings,
  defaultDrawings,
  onDrawingsChange,
  priceLines,
  height = 380,
  showChartToolbar = false,
  chartType,
  defaultChartType,
  onChartTypeChange,
  indicators,
  defaultIndicators,
  onIndicatorsChange,
  className,
}: TradingChartProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const chartCardRef = useRef<HTMLDivElement>(null);
  const candleRef = useRef<ISeriesApi<SeriesType, Time> | null>(null);
  const volumeRef = useRef<ISeriesApi<"Histogram"> | null>(null);
  const chartApiRef = useRef<IChartApi | null>(null);
  const pluginRef = useRef<DrawingsPrimitive | null>(null);
  const indicatorSeriesRef = useRef<
    Map<IndicatorId, ISeriesApi<SeriesType, Time>[]>
  >(new Map());
  const toolRef = useRef<DrawingTool>("cursor");
  const drawingsRef = useRef<Drawing[]>(
    controlledDrawings ?? defaultDrawings ?? [],
  );
  const pendingRef = useRef<DrawingAnchor | null>(null);
  const lastAnchorRef = useRef<DrawingAnchor | null>(null);
  const brushDownRef = useRef(false);
  const brushStrokeRef = useRef<DrawingAnchor[] | null>(null);
  const drawingIdRef = useRef(1);
  const syncKeyRef = useRef<string | undefined>(undefined);
  const syncLenRef = useRef(0);
  const syncTimeRef = useRef<UTCTimestamp | null>(null);
  // Volumes can run ahead of or behind the candles, so they keep their own mark.
  const syncVolumeTimeRef = useRef<UTCTimestamp | null>(null);
  const syncVolumeSnapshotRef = useRef<HistogramData<UTCTimestamp>[]>([]);
  const hollowColorsRef = useRef({ upColor, downColor });
  const updateDrawingsRef = useRef<
    (fn: (prev: Drawing[]) => Drawing[]) => void
  >(() => {});

  const [tool, setTool] = useState<DrawingTool>("cursor");
  const [internalDrawings, setInternalDrawings] = useState<Drawing[]>(
    defaultDrawings ?? [],
  );
  const [internalTf, setInternalTf] = useState(
    defaultTimeframe ?? timeframes[0]?.id ?? "1H",
  );
  const [hoveredTime, setHoveredTime] = useState<UTCTimestamp | null>(null);
  const [placing, setPlacing] = useState(false);
  const [internalChartType, setInternalChartType] = useState<ChartType>(
    defaultChartType ?? "candles",
  );
  const [internalIndicators, setInternalIndicators] = useState<IndicatorId[]>(
    defaultIndicators ?? [],
  );
  const [logScale, setLogScale] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [fullscreenFailed, setFullscreenFailed] = useState(false);
  const canFullscreen = useSyncExternalStore(
    subscribeNever,
    () => Boolean(document.fullscreenEnabled),
    () => false,
  );
  const [openMenu, setOpenMenu] = useState<"chartType" | "indicators" | null>(
    null,
  );
  if (!showChartToolbar && openMenu !== null) setOpenMenu(null);
  const visibleOpenMenu = showChartToolbar ? openMenu : null;
  const chartTypeMenuRef = useRef<HTMLDivElement>(null);
  const indicatorsMenuRef = useRef<HTMLDivElement>(null);

  const drawings = controlledDrawings ?? internalDrawings;
  const timeframeId = activeTimeframe ?? internalTf;
  const activeChartType = chartType ?? internalChartType;
  const activeIndicators = useMemo(
    () => [...new Set(indicators ?? internalIndicators)],
    [indicators, internalIndicators],
  );
  const hasVolumes = volumes !== undefined && volumes.length > 0;
  const hasCandles = candles.length > 0;

  // Timestamp → row index, shared by the hover handler and the legend.
  const candleIndex = useMemo(
    () => new Map(candles.map((candle, index) => [candle.time, index])),
    [candles],
  );
  const volumeIndex = useMemo(() => {
    const index = new Map<UTCTimestamp, number>();
    for (const volume of volumes ?? []) {
      if (!index.has(volume.time)) index.set(volume.time, volume.value);
    }
    return index;
  }, [volumes]);

  // Mirror latest state into refs for chart event handlers (runs every render).
  useEffect(() => {
    toolRef.current = tool;
    drawingsRef.current = drawings;
    updateDrawingsRef.current = (fn) => {
      const next = fn(drawingsRef.current);
      drawingsRef.current = next;
      if (controlledDrawings === undefined) setInternalDrawings(next);
      onDrawingsChange?.(next);
    };
  });

  const updateDrawings = useCallback((fn: (prev: Drawing[]) => Drawing[]) => {
    updateDrawingsRef.current(fn);
  }, []);

  const commitDrawing = useCallback(
    (drawing: Drawing) => {
      drawingIdRef.current += 1;
      updateDrawings((prev) => [...prev, drawing]);
    },
    [updateDrawings],
  );

  const eraseAt = useCallback((point: { x: number; y: number }) => {
    const chart = chartApiRef.current;
    const series = candleRef.current;
    if (!chart || !series) return;
    const converters = {
      toX: (time: UTCTimestamp) => chart.timeScale().timeToCoordinate(time),
      toY: (price: number) => series.priceToCoordinate(price),
    };
    updateDrawingsRef.current((prev) => {
      const reversedIndex = [...prev]
        .reverse()
        .findIndex((drawing) =>
          hitTestDrawing(drawing, point.x, point.y, converters),
        );
      if (reversedIndex === -1) return prev;
      const next = [...prev];
      next.splice(prev.length - 1 - reversedIndex, 1);
      return next;
    });
  }, []);

  const cancelPlacement = useCallback(() => {
    pendingRef.current = null;
    brushDownRef.current = false;
    brushStrokeRef.current = null;
    pluginRef.current?.setPreview(null);
    setPlacing(false);
  }, []);

  const selectTool = (next: DrawingTool) => {
    cancelPlacement();
    setTool(next);
  };

  const undoDrawing = () => {
    cancelPlacement();
    updateDrawings((prev) => prev.slice(0, -1));
  };

  const clearDrawings = () => {
    cancelPlacement();
    updateDrawings(() => []);
  };

  const handleTimeframe = (id: string) => {
    if (id === timeframeId) return;
    if (activeTimeframe === undefined) setInternalTf(id);
    onTimeframeChange?.(id);
  };

  const selectChartType = useCallback(
    (type: ChartType) => {
      if (chartType === undefined) setInternalChartType(type);
      onChartTypeChange?.(type);
    },
    [chartType, onChartTypeChange],
  );

  const toggleIndicator = useCallback(
    (id: IndicatorId) => {
      const next = activeIndicators.includes(id)
        ? activeIndicators.filter((indicator) => indicator !== id)
        : [...activeIndicators, id];
      if (indicators === undefined) setInternalIndicators(next);
      onIndicatorsChange?.(next);
    },
    [activeIndicators, indicators, onIndicatorsChange],
  );

  const toggleLogScale = useCallback(() => setLogScale((prev) => !prev), []);

  const fitChart = useCallback(() => {
    const chart = chartApiRef.current;
    if (!chart) return;
    chart.timeScale().fitContent();
    for (const pane of chart.panes())
      pane.priceScale("right").setAutoScale(true);
  }, []);

  const takeScreenshot = useCallback(() => {
    const chart = chartApiRef.current;
    if (!chart) return;
    // The top layer holds the drawings.
    const canvas = chart.takeScreenshot(true);
    const link = document.createElement("a");
    link.download = `${symbol}-${timeframeId}.png`;
    link.href = canvas.toDataURL("image/png");
    link.click();
  }, [symbol, timeframeId]);

  const toggleFullscreen = useCallback(() => {
    const el = chartCardRef.current;
    if (!el) return;
    setFullscreenFailed(false);
    // Only exit a session this card owns; a fullscreen host keeps its own.
    const request =
      document.fullscreenElement === el
        ? document.exitFullscreen()
        : el.requestFullscreen();
    request.catch(() => setFullscreenFailed(true));
  }, []);

  /** Closes the open toolbar menu and hands focus back to its trigger. */
  const closeMenu = useCallback(() => {
    const root =
      visibleOpenMenu === "chartType" ? chartTypeMenuRef : indicatorsMenuRef;
    root.current?.querySelector<HTMLElement>('[aria-haspopup="menu"]')?.focus();
    setOpenMenu(null);
  }, [visibleOpenMenu]);

  const handleMenuKeyDown = (event: ReactKeyboardEvent<HTMLDivElement>) => {
    // Tab then moves on from the trigger.
    if (event.key === "Tab") {
      closeMenu();
      return;
    }
    const items = Array.from(
      event.currentTarget.querySelectorAll<HTMLElement>('[role^="menuitem"]'),
    );
    const current = items.indexOf(document.activeElement as HTMLElement);
    let next: number;
    if (event.key === "ArrowDown") next = current + 1;
    else if (event.key === "ArrowUp") next = current - 1;
    else if (event.key === "Home") next = 0;
    else if (event.key === "End") next = items.length - 1;
    else return;
    event.preventDefault();
    items[(next + items.length) % items.length]?.focus();
  };

  /* ---- chart setup (rebuilt when the dataset identity changes) ---- */
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    // A rebuilt chart invalidates the hovered bar of the previous one.
    setHoveredTime(null);

    const chart = createChart(container, {
      width: container.clientWidth,
      height: container.clientHeight || height,
      handleScroll: toolRef.current === "cursor",
      handleScale: toolRef.current === "cursor",
      layout: {
        background: { color: "transparent" },
        textColor: AXIS_TEXT_COLOR,
      },
      grid: {
        vertLines: { color: GRID_COLOR },
        horzLines: { color: GRID_COLOR },
      },
      crosshair: {
        vertLine: {
          color: "rgba(140, 160, 190, 0.4)",
          style: LineStyle.Dashed,
          labelBackgroundColor: "#4b5563",
        },
        horzLine: {
          color: "rgba(140, 160, 190, 0.4)",
          style: LineStyle.Dashed,
          labelBackgroundColor: "#4b5563",
        },
      },
      timeScale: {
        timeVisible: true,
        secondsVisible: false,
        borderVisible: false,
      },
      rightPriceScale: { borderVisible: false },
      localization: { locale: "en-US" },
    });
    const mainSeries = createMainSeries(
      chart,
      activeChartType,
      upColor,
      downColor,
    );
    let volumeSeries: ISeriesApi<"Histogram"> | null = null;
    if (hasVolumes) {
      const volumePane = chart.addPane();
      volumePane.setStretchFactor(0.25);
      volumeSeries = chart.addSeries(
        HistogramSeries,
        { priceFormat: { type: "volume" } },
        1,
      );
    }

    const plugin = new DrawingsPrimitive();
    mainSeries.attachPrimitive(plugin);
    pluginRef.current = plugin;
    chartApiRef.current = chart;
    plugin.setDrawings(drawingsRef.current);

    const handleDrawClick = (param: MouseEventParams) => {
      const activeTool = toolRef.current;
      if (activeTool === "cursor" || activeTool === "brush") return;
      if (!param.point || param.paneIndex !== 0) return;
      if (activeTool === "eraser") {
        eraseAt(param.point);
        return;
      }
      const anchor = pointToAnchor(chart, mainSeries, param.point);
      if (!anchor) return;
      if (activeTool === "horizontal") {
        commitDrawing({
          id: drawingIdRef.current,
          kind: "horizontal",
          price: anchor.price,
          color: DRAW_COLOR,
        });
        return;
      }
      if (activeTool === "vertical") {
        commitDrawing({
          id: drawingIdRef.current,
          kind: "vertical",
          time: anchor.time,
          color: DRAW_COLOR,
        });
        return;
      }
      const pending = pendingRef.current;
      if (!pending) {
        pendingRef.current = anchor;
        setPlacing(true);
        return;
      }
      pendingRef.current = null;
      setPlacing(false);
      plugin.setPreview(null);
      const id = drawingIdRef.current;
      if (activeTool === "trend") {
        commitDrawing({
          id,
          kind: "trend",
          p1: pending,
          p2: anchor,
          color: DRAW_COLOR,
        });
      } else if (activeTool === "rectangle") {
        commitDrawing({
          id,
          kind: "rectangle",
          p1: pending,
          p2: anchor,
          color: DRAW_COLOR,
        });
      } else {
        commitDrawing({
          id,
          kind: "fib",
          p1: pending,
          p2: anchor,
          color: DRAW_COLOR,
        });
      }
    };
    chart.subscribeClick(handleDrawClick);

    const handleCrosshair = (param: MouseEventParams) => {
      const activeTool = toolRef.current;
      const onMainPane = param.point != null && param.paneIndex === 0;
      const anchor =
        onMainPane && param.point
          ? pointToAnchor(chart, mainSeries, param.point)
          : null;
      lastAnchorRef.current = anchor;

      // In-progress drawing preview.
      if (
        (activeTool === "trend" ||
          activeTool === "rectangle" ||
          activeTool === "fib") &&
        pendingRef.current &&
        anchor
      ) {
        const pending = pendingRef.current;
        const id = -1;
        if (activeTool === "trend") {
          plugin.setPreview({
            id,
            kind: "trend",
            p1: pending,
            p2: anchor,
            color: DRAW_COLOR,
          });
        } else if (activeTool === "rectangle") {
          plugin.setPreview({
            id,
            kind: "rectangle",
            p1: pending,
            p2: anchor,
            color: DRAW_COLOR,
          });
        } else {
          plugin.setPreview({
            id,
            kind: "fib",
            p1: pending,
            p2: anchor,
            color: DRAW_COLOR,
          });
        }
      } else if (activeTool === "brush") {
        const stroke = brushStrokeRef.current;
        if (brushDownRef.current && anchor) {
          const next = stroke ? [...stroke, anchor] : [anchor];
          brushStrokeRef.current = next;
          plugin.setPreview({
            id: -1,
            kind: "brush",
            points: next,
            color: DRAW_COLOR,
          });
        }
      } else if (!pendingRef.current) {
        plugin.setPreview(null);
      }

      // Only the time is kept: the legend reads that bar from the latest data.
      setHoveredTime((param.time as UTCTimestamp | undefined) ?? null);
    };
    chart.subscribeCrosshairMove(handleCrosshair);

    // Brush uses press-and-drag: native buttons track the gesture, chart
    // events supply the coordinates so no pixel math is needed.
    const element = chart.chartElement();
    const handleMouseDown = (event: MouseEvent) => {
      if (toolRef.current !== "brush" || event.button !== 0) return;
      brushDownRef.current = true;
      const start = lastAnchorRef.current;
      if (start && !brushStrokeRef.current) {
        brushStrokeRef.current = [start];
        plugin.setPreview({
          id: -1,
          kind: "brush",
          points: [start],
          color: DRAW_COLOR,
        });
      }
    };
    const handleMouseUp = () => {
      if (toolRef.current !== "brush" || !brushDownRef.current) return;
      brushDownRef.current = false;
      const stroke = brushStrokeRef.current;
      brushStrokeRef.current = null;
      plugin.setPreview(null);
      if (stroke && stroke.length > 1) {
        commitDrawing({
          id: drawingIdRef.current,
          kind: "brush",
          points: stroke,
          color: DRAW_COLOR,
        });
      }
    };
    element.addEventListener("mousedown", handleMouseDown);
    window.addEventListener("mouseup", handleMouseUp);

    candleRef.current = mainSeries;
    volumeRef.current = volumeSeries;
    // New chart instance: forget what was synced into the previous one so
    // the data effect below performs a full setData + refit. Without this,
    // a remount (e.g. StrictMode) leaves an empty chart with a single
    // last-bar update and no fitContent.
    syncKeyRef.current = undefined;
    syncLenRef.current = 0;
    syncTimeRef.current = null;
    indicatorSeriesRef.current = new Map();

    // The container sets the size: the `height` prop, or the space left in
    // fullscreen.
    const observer = new ResizeObserver((entries) => {
      const size = entries[0]?.contentRect;
      if (size && size.width > 0 && size.height > 0) {
        chart.applyOptions({ width: size.width, height: size.height });
      }
    });
    observer.observe(container);

    return () => {
      observer.disconnect();
      element.removeEventListener("mousedown", handleMouseDown);
      window.removeEventListener("mouseup", handleMouseUp);
      chart.unsubscribeCrosshairMove(handleCrosshair);
      chart.unsubscribeClick(handleDrawClick);
      chart.remove();
      candleRef.current = null;
      volumeRef.current = null;
      chartApiRef.current = null;
      pluginRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dataKey, hasVolumes, hasCandles, activeChartType]);

  /* ---- data sync: full resync on identity change, else update new bars ---- */
  useEffect(() => {
    const candleApi = candleRef.current;
    const volumeApi = volumeRef.current;
    const chart = chartApiRef.current;
    if (!candleApi || candles.length === 0) return;
    const last = candles[candles.length - 1];
    const syncedTime = syncTimeRef.current;
    const full =
      syncedTime === null || // nothing in this chart instance yet
      dataKey !== syncKeyRef.current ||
      candles.length < syncLenRef.current ||
      last.time < syncedTime;
    if (full) {
      const times = candles.map((candle) => candle.time);
      const closes = candles.map((candle) => candle.close);
      candleApi.setData(
        activeChartType === "line" || activeChartType === "area"
          ? lineDataFromValues(closes, times)
          : activeChartType === "heikinAshi"
            ? heikinAshi(candles)
            : activeChartType === "hollow"
              ? hollowCandleData(candles, upColor, downColor)
              : candles,
      );
      if (volumeApi) volumeApi.setData(volumes ?? []);
      chart?.timeScale().fitContent();
    } else {
      // Only the last synced bar and newer ones are touched, so pan and zoom
      // survive.
      const fresh = candles.slice(indexSince(candles, syncedTime));
      const bars =
        activeChartType === "line" || activeChartType === "area"
          ? fresh.map(({ time, close }) => ({ time, value: close }))
          : activeChartType === "heikinAshi"
            ? heikinAshiTail(candles, fresh.length)
            : activeChartType === "hollow"
              ? hollowCandleData(
                  candles.slice(
                    Math.max(0, indexSince(candles, syncedTime) - 1),
                  ),
                  upColor,
                  downColor,
                ).slice(indexSince(candles, syncedTime) > 0 ? 1 : 0)
              : fresh;
      for (const bar of bars) candleApi.update(bar);
      if (volumeApi && volumes && volumes.length > 0) {
        const volumeTime = volumes[volumes.length - 1].time;
        const syncedVolume = syncVolumeTimeRef.current;
        const lastSyncedIndex =
          syncedVolume === null
            ? -1
            : volumes.findIndex((volume) => volume.time === syncedVolume);
        const prefixChanged = volumes.some((volume, index) => {
          if (index >= lastSyncedIndex) return false;
          const previous = syncVolumeSnapshotRef.current[index];
          return (
            !previous ||
            previous.time !== volume.time ||
            previous.value !== volume.value ||
            previous.color !== volume.color
          );
        });
        if (
          syncedVolume === null ||
          volumeTime < syncedVolume ||
          lastSyncedIndex < 0 ||
          prefixChanged
        ) {
          // Nothing synced in this chart instance, or the snapshot went
          // backwards; replace the series so it never ends past the snapshot.
          volumeApi.setData(volumes);
        } else {
          for (const volume of volumes.slice(
            indexSince(volumes, syncedVolume),
          )) {
            volumeApi.update(volume);
          }
        }
        // Only mark the snapshot once the series holds it.
        syncVolumeTimeRef.current = volumeTime;
        syncVolumeSnapshotRef.current = volumes;
      }
    }
    syncKeyRef.current = dataKey;
    syncLenRef.current = candles.length;
    syncTimeRef.current = last.time;
    if (full) {
      syncVolumeTimeRef.current = volumes?.at(-1)?.time ?? null;
      syncVolumeSnapshotRef.current = volumes ?? [];
    }
  }, [
    candles,
    volumes,
    dataKey,
    hasVolumes,
    activeChartType,
    upColor,
    downColor,
  ]);

  /* ---- keep the canvas primitive in sync with drawing state ---- */
  useEffect(() => {
    pluginRef.current?.setDrawings(drawings);
  }, [drawings]);

  /* ---- series colours follow the props ---- */
  useEffect(() => {
    const colorsChanged =
      hollowColorsRef.current.upColor !== upColor ||
      hollowColorsRef.current.downColor !== downColor;
    hollowColorsRef.current = { upColor, downColor };
    if (activeChartType === "hollow" && colorsChanged) {
      const series = candleRef.current;
      if (series) series.setData(hollowCandleData(candles, upColor, downColor));
    }
    candleRef.current?.applyOptions(
      mainSeriesStyle(activeChartType, upColor, downColor),
    );
  }, [upColor, downColor, activeChartType, candles]);

  /* ---- price lines follow the prop, and are redrawn after a rebuild ---- */
  useEffect(() => {
    const series = candleRef.current;
    if (!series || !priceLines?.length) return;
    const created = priceLines
      .filter((line) => Number.isFinite(line.price) && line.price > 0)
      .map((line) =>
        series.createPriceLine({
          price: line.price,
          color: line.color,
          lineWidth: 1,
          lineStyle:
            line.style === "dashed" ? LineStyle.Dashed : LineStyle.Solid,
          axisLabelVisible: true,
          title: line.title ?? "",
        }),
      );
    return () => {
      // The series is gone after a rebuild; only clean up while it lives.
      if (candleRef.current !== series) return;
      for (const line of created) series.removePriceLine(line);
    };
  }, [priceLines, dataKey, hasVolumes, hasCandles, activeChartType]);

  // Computed once per data snapshot, for both the series and the legend.
  const indicatorValues = useMemo(
    () =>
      new Map(
        activeIndicators.map((id) => [
          id,
          indicatorLines(id, candles, volumes),
        ]),
      ),
    [candles, volumes, activeIndicators],
  );

  /* ---- indicator series: create on demand, drop on remove, push data ---- */
  useEffect(() => {
    const chart = chartApiRef.current;
    if (!chart) return;
    const live = indicatorSeriesRef.current;

    for (const [id, seriesList] of live) {
      if (indicatorValues.has(id)) continue;
      for (const series of seriesList) chart.removeSeries(series);
      live.delete(id);
    }

    const times = candles.map((candle) => candle.time);
    for (const { id } of INDICATORS) {
      const lines = indicatorValues.get(id);
      if (!lines) continue;
      const seriesList = live.get(id) ?? createIndicatorSeries(chart, id);
      live.set(id, seriesList);
      seriesList.forEach((series, index) => {
        series.setData(
          id === "macd" && index === 2
            ? macdBars(lines[index], times)
            : lineDataFromValues(lines[index], times),
        );
      });
    }
  }, [indicatorValues, candles, activeChartType, dataKey, hasVolumes]);

  /* ---- log scale follows the toggle, and is reapplied after a rebuild ---- */
  useEffect(() => {
    chartApiRef.current?.priceScale("right").applyOptions({
      mode: logScale ? PriceScaleMode.Logarithmic : PriceScaleMode.Normal,
    });
  }, [logScale, dataKey, hasVolumes, hasCandles, activeChartType]);

  /* ---- track whether this card is the fullscreen element ---- */
  useEffect(() => {
    const onFullscreenChange = () => {
      const card = chartCardRef.current;
      setIsFullscreen(card !== null && document.fullscreenElement === card);
      setFullscreenFailed(false);
    };
    document.addEventListener("fullscreenchange", onFullscreenChange);
    return () =>
      document.removeEventListener("fullscreenchange", onFullscreenChange);
  }, []);

  /* ---- drawing tools lock pan/zoom so placement clicks don't move the chart ---- */
  useEffect(() => {
    const panning = tool === "cursor";
    chartApiRef.current?.applyOptions({
      handleScroll: panning,
      handleScale: panning,
    });
    const element = chartApiRef.current?.chartElement();
    if (element) {
      element.style.cursor = panning
        ? ""
        : tool === "eraser"
          ? "pointer"
          : "crosshair";
    }
  }, [tool, dataKey, hasVolumes, hasCandles, activeChartType]);

  /* ---- Escape cancels an in-progress drawing, closes open menus ---- */
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      if (visibleOpenMenu) {
        closeMenu();
        return;
      }
      pendingRef.current = null;
      brushDownRef.current = false;
      brushStrokeRef.current = null;
      pluginRef.current?.setPreview(null);
      setPlacing(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [visibleOpenMenu, closeMenu]);

  /* ---- an opened menu takes focus ---- */
  useEffect(() => {
    if (visibleOpenMenu === null) return;
    const root =
      visibleOpenMenu === "chartType" ? chartTypeMenuRef : indicatorsMenuRef;
    root.current?.querySelector<HTMLElement>('[role^="menuitem"]')?.focus();
  }, [visibleOpenMenu]);

  /* ---- close popovers on outside click ---- */
  useEffect(() => {
    if (visibleOpenMenu === null) return;
    const onPointerDown = (event: MouseEvent) => {
      const target = event.target as Node;
      if (
        chartTypeMenuRef.current?.contains(target) ||
        indicatorsMenuRef.current?.contains(target)
      ) {
        return;
      }
      setOpenMenu(null);
    };
    document.addEventListener("mousedown", onPointerDown);
    return () => document.removeEventListener("mousedown", onPointerDown);
  }, [visibleOpenMenu]);

  const lastCandle = candles[candles.length - 1];
  // The hovered bar, or the newest one when nothing valid is hovered.
  const legendRow =
    (hoveredTime === null ? undefined : candleIndex.get(hoveredTime)) ??
    candles.length - 1;
  // The legend must match the drawn bar.
  const legendCandle = useMemo(
    () =>
      activeChartType === "heikinAshi"
        ? newestHeikinAshi(candles.slice(0, legendRow + 1))
        : candles[legendRow],
    [candles, activeChartType, legendRow],
  );
  // The volume must belong to that candle, not merely be the newest.
  const legendVolume = useMemo(
    () => volumeIndex.get(legendCandle?.time as UTCTimestamp) ?? null,
    [volumeIndex, legendCandle],
  );
  const shown: OhlcLegend = {
    open: legendCandle?.open ?? 0,
    high: legendCandle?.high ?? 0,
    low: legendCandle?.low ?? 0,
    close: legendCandle?.close ?? 0,
    volume: legendVolume,
    time: legendCandle?.time ?? (0 as UTCTimestamp),
  };
  const shownIndex = candleIndex.get(shown.time) ?? -1;
  const firstOpen = candles[0]?.open ?? 0;
  const lastClose = lastCandle?.close ?? 0;
  const change = lastClose - firstOpen;
  const changePct = firstOpen !== 0 ? (change / firstOpen) * 100 : 0;
  const up = change >= 0;
  const barUp = shown.close >= shown.open;
  const barColor = barUp ? UP_TEXT : DOWN_TEXT;
  const activeLabel =
    timeframes.find((timeframe) => timeframe.id === timeframeId)?.label ??
    timeframeId;
  const ChartTypeIcon = CHART_TYPE_ICONS[activeChartType];

  if (!hasCandles) return null;

  return (
    <MotionConfig reducedMotion="user">
      <motion.div
        ref={chartCardRef}
        data-chart-card
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35, ease: "easeOut" }}
        className={cn(
          "border-border bg-card w-full overflow-hidden rounded-xl border",
          className,
          isFullscreen && "flex flex-col",
        )}
      >
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 p-4 pb-0">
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
              <span className="text-muted-foreground font-medium">
                / {quote}
              </span>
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
            <span className="font-mono text-xl font-semibold tabular-nums sm:text-2xl">
              {lastClose.toLocaleString("en-US", {
                minimumFractionDigits: 2,
                maximumFractionDigits: 2,
              })}
            </span>
            <span
              className={cn(
                "font-mono text-sm tabular-nums",
                up ? UP_TEXT : DOWN_TEXT,
              )}
            >
              {up ? "+" : ""}
              {change.toLocaleString("en-US", {
                minimumFractionDigits: 2,
                maximumFractionDigits: 2,
              })}{" "}
              ({up ? "+" : ""}
              {changePct.toFixed(2)}%)
            </span>
          </div>

          {showChartToolbar && (
            <div className="flex flex-wrap items-center gap-1">
              <div className="relative" ref={chartTypeMenuRef}>
                <button
                  type="button"
                  aria-haspopup="menu"
                  aria-expanded={visibleOpenMenu === "chartType"}
                  onClick={() =>
                    setOpenMenu((current) =>
                      current === "chartType" ? null : "chartType",
                    )
                  }
                  className="text-muted-foreground hover:text-foreground hover:bg-muted focus-visible:ring-ring inline-flex h-7 items-center gap-1.5 rounded-md px-2 text-xs font-medium transition-colors outline-none focus-visible:ring-2"
                >
                  <ChartTypeIcon className="h-3.5 w-3.5" />
                  {
                    CHART_TYPES.find((entry) => entry.id === activeChartType)
                      ?.label
                  }
                </button>
                {visibleOpenMenu === "chartType" && (
                  <div
                    role="menu"
                    ref={keepMenuInCard}
                    aria-label="Chart type"
                    onKeyDown={handleMenuKeyDown}
                    className="border-border bg-popover absolute top-full right-0 z-30 mt-1 max-h-[calc(100%-8px)] min-w-[11rem] overflow-y-auto rounded-lg border p-1 shadow-lg"
                  >
                    {CHART_TYPES.map(({ id, label }) => {
                      const Icon = CHART_TYPE_ICONS[id];
                      const selected = activeChartType === id;
                      return (
                        <button
                          key={id}
                          type="button"
                          role="menuitemradio"
                          tabIndex={-1}
                          aria-checked={selected}
                          onClick={() => {
                            selectChartType(id);
                            closeMenu();
                          }}
                          className="text-foreground hover:bg-muted focus-visible:bg-muted focus-visible:ring-ring flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-xs outline-none focus-visible:ring-2"
                        >
                          <Icon className="h-3.5 w-3.5" />
                          {label}
                          {selected ? (
                            <Check
                              className="ml-auto h-3 w-3"
                              aria-hidden="true"
                            />
                          ) : null}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              <div className="relative" ref={indicatorsMenuRef}>
                <button
                  type="button"
                  aria-haspopup="menu"
                  aria-expanded={visibleOpenMenu === "indicators"}
                  onClick={() =>
                    setOpenMenu((current) =>
                      current === "indicators" ? null : "indicators",
                    )
                  }
                  className="text-muted-foreground hover:text-foreground hover:bg-muted focus-visible:ring-ring inline-flex h-7 items-center gap-1.5 rounded-md px-2 text-xs font-medium transition-colors outline-none focus-visible:ring-2"
                >
                  <Activity className="h-3.5 w-3.5" />
                  Indicators
                  {activeIndicators.length > 0 && (
                    <span className="text-muted-foreground">
                      {activeIndicators.length}
                    </span>
                  )}
                </button>
                {visibleOpenMenu === "indicators" && (
                  <div
                    ref={keepMenuInCard}
                    role="menu"
                    aria-label="Indicators"
                    onKeyDown={handleMenuKeyDown}
                    className="border-border bg-popover absolute top-full right-0 z-30 mt-1 max-h-[calc(100%-8px)] min-w-[11rem] overflow-y-auto rounded-lg border p-1 shadow-lg"
                  >
                    {INDICATORS.map(({ id, label }) => {
                      const checked = activeIndicators.includes(id);
                      return (
                        <button
                          key={id}
                          type="button"
                          role="menuitemcheckbox"
                          tabIndex={-1}
                          aria-checked={checked}
                          onClick={() => toggleIndicator(id)}
                          className="text-foreground hover:bg-muted focus-visible:bg-muted focus-visible:ring-ring flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-xs outline-none focus-visible:ring-2"
                        >
                          {label}
                          {checked ? (
                            <Check
                              className="ml-auto h-3 w-3"
                              aria-hidden="true"
                            />
                          ) : null}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              <button
                type="button"
                aria-pressed={logScale}
                onClick={toggleLogScale}
                className="text-muted-foreground hover:text-foreground hover:bg-muted focus-visible:ring-ring h-7 rounded-md px-2 text-xs font-medium transition-colors outline-none focus-visible:ring-2"
              >
                Log
              </button>
              <button
                type="button"
                onClick={fitChart}
                title="Auto fit"
                aria-label="Auto fit"
                className="text-muted-foreground hover:text-foreground hover:bg-muted focus-visible:ring-ring inline-flex h-7 w-7 items-center justify-center rounded-md transition-colors outline-none focus-visible:ring-2"
              >
                <RotateCcw className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={takeScreenshot}
                title="Screenshot chart"
                aria-label="Screenshot chart"
                className="text-muted-foreground hover:text-foreground hover:bg-muted focus-visible:ring-ring inline-flex h-7 w-7 items-center justify-center rounded-md transition-colors outline-none focus-visible:ring-2"
              >
                <Camera className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={toggleFullscreen}
                disabled={!canFullscreen}
                title={isFullscreen ? "Exit fullscreen" : "Fullscreen"}
                aria-label={isFullscreen ? "Exit fullscreen" : "Fullscreen"}
                className="text-muted-foreground hover:text-foreground hover:bg-muted focus-visible:ring-ring inline-flex h-7 w-7 items-center justify-center rounded-md transition-colors outline-none focus-visible:ring-2 disabled:pointer-events-none disabled:opacity-40"
              >
                {isFullscreen ? (
                  <Minimize2 className="h-3.5 w-3.5" />
                ) : (
                  <Maximize2 className="h-3.5 w-3.5" />
                )}
              </button>
            </div>
          )}

          {timeframes.length > 0 && (
            <TimeframeTabs
              items={timeframes.map((timeframe) => timeframe.label)}
              value={activeLabel}
              onValueChange={(label) => {
                const match = timeframes.find(
                  (timeframe) => timeframe.label === label,
                );
                if (match) handleTimeframe(match.id);
              }}
              label="Chart timeframe"
              className="ml-auto"
            />
          )}
        </div>

        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 px-4 pt-2 font-mono text-xs tabular-nums">
          <span className="text-muted-foreground">
            O{" "}
            <span className={barColor}>
              {shown.open.toLocaleString("en-US", {
                minimumFractionDigits: 2,
                maximumFractionDigits: 2,
              })}
            </span>
          </span>
          <span className="text-muted-foreground">
            H{" "}
            <span className={barColor}>
              {shown.high.toLocaleString("en-US", {
                minimumFractionDigits: 2,
                maximumFractionDigits: 2,
              })}
            </span>
          </span>
          <span className="text-muted-foreground">
            L{" "}
            <span className={barColor}>
              {shown.low.toLocaleString("en-US", {
                minimumFractionDigits: 2,
                maximumFractionDigits: 2,
              })}
            </span>
          </span>
          <span className="text-muted-foreground">
            C{" "}
            <span className={barColor}>
              {shown.close.toLocaleString("en-US", {
                minimumFractionDigits: 2,
                maximumFractionDigits: 2,
              })}
            </span>
          </span>
          {shown.volume != null && (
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
          )}
          {activeIndicators.map((id) => {
            const label =
              INDICATORS.find((indicator) => indicator.id === id)?.label ?? id;
            // The Bollinger legend reads the middle band.
            const value =
              indicatorValues.get(id)?.[id === "bollinger" ? 1 : 0][shownIndex];
            if (value === undefined || Number.isNaN(value)) return null;
            return (
              <span key={id} className="text-muted-foreground">
                {label}{" "}
                <span style={{ color: INDICATOR_COLORS[id] }}>
                  {value.toLocaleString("en-US", {
                    minimumFractionDigits: 2,
                    maximumFractionDigits: 2,
                  })}
                </span>
              </span>
            );
          })}
          {placing && (
            <span className="text-muted-foreground ml-auto font-mono text-[11px]">
              Click chart to place · Esc to cancel
            </span>
          )}
          {fullscreenFailed && (
            <span
              role="alert"
              className="text-muted-foreground ml-auto text-[11px]"
            >
              Couldn&apos;t switch fullscreen
            </span>
          )}
        </div>

        <div className={cn("flex", isFullscreen && "min-h-0 flex-1")}>
          {showDrawingTools && (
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
                        layoutId="trading-chart-tool-active"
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
                    disabled={drawings.length === 0}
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
                    disabled={drawings.length === 0}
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
          )}

          <div
            className={cn(
              "min-w-0 flex-1 p-2",
              isFullscreen && "flex min-h-0 flex-col",
            )}
          >
            <div
              ref={containerRef}
              className={cn("w-full", isFullscreen && "min-h-0 flex-1")}
              style={isFullscreen ? undefined : { height }}
            />
          </div>
        </div>
      </motion.div>
    </MotionConfig>
  );
}

export default TradingChart;
