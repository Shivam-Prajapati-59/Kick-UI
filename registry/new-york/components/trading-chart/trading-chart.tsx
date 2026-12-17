"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { TimeframeTabs } from "@/components/ui/timeframe-tabs";
import {
  HistogramSeries,
  LineStyle,
  PriceScaleMode,
  createChart,
  type CandlestickData,
  type HistogramData,
  type IChartApi,
  type ISeriesApi,
  type SeriesType,
  type Time,
  type UTCTimestamp,
} from "lightweight-charts";
import { MotionConfig, motion } from "motion/react";
import { cn } from "@/lib/utils";
import {
  hitTestDrawing,
  type Drawing,
  type DrawingAnchor,
  type DrawingTool,
} from "./drawings";
import { DrawingsPrimitive } from "./drawings-primitive";
import { TIMEFRAMES } from "./market-data";
import {
  DrawingRail,
  OhlcRow,
  PairPrice,
  SKELETON,
} from "./trading-chart-parts";
import { attachDrawingHandlers } from "./trading-chart-pointer";
import {
  createIndicatorSeries,
  createMainSeries,
  indicatorLines,
  mainSeriesStyle,
  useCandleSync,
} from "./trading-chart-series";
import {
  ChartToolbar,
  useChartMenus,
  useFullscreen,
} from "./trading-chart-toolbar";
import {
  AXIS_TEXT_COLOR,
  GRID_COLOR,
  INDICATORS,
  hollowCandleData,
  lineDataFromValues,
  macdBars,
  newestHeikinAshi,
  type ChartType,
  type IndicatorId,
  type OhlcLegend,
  type TradingFeedStatus,
} from "./trading-chart-utils";

export type { ChartType, Drawing, DrawingAnchor, DrawingTool, IndicatorId };
export type { TradingFeedStatus, UTCTimestamp };

export interface TradingChartTimeframe {
  /** Timeframe id, e.g. "1H". */
  id: string;
  /** Label shown on the timeframe pill. */
  label: string;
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
  /** Data state. Defaults to "ready". */
  status?: "ready" | "loading" | "failed";
  /** Shown as a Retry button in the failed state, only when passed. */
  onRetry?: () => void;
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
  /** Extra class name merged onto the card. */
  className?: string;
}

// Stands in for prices and volume while there are no candles.
const PLACEHOLDER = 10_000;

// Zero closes are skipped so they cannot hide smaller nonzero prices.
function chartPricePrecision(candles: CandlestickData<UTCTimestamp>[]) {
  const smallest = candles.reduce((min, candle) => {
    const price = Math.abs(candle.close);
    return price > 0 ? Math.min(min, price) : min;
  }, Infinity);
  return smallest < 1
    ? Math.min(12, Math.max(4, Math.ceil(-Math.log10(smallest)) + 3))
    : 2;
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
  status = "ready",
  onRetry,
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
  const menus = useChartMenus(showChartToolbar);
  const fullscreen = useFullscreen(chartCardRef);
  const isFullscreen = fullscreen.active;
  const { visibleOpenMenu, closeMenu } = menus;

  const drawings = controlledDrawings ?? internalDrawings;
  const timeframeId = activeTimeframe ?? internalTf;
  const activeChartType = chartType ?? internalChartType;
  const activeIndicators = useMemo(
    () => [...new Set(indicators ?? internalIndicators)],
    [indicators, internalIndicators],
  );
  const hasVolumes = volumes !== undefined && volumes.length > 0;
  const hasCandles = candles.length > 0;
  const loading = status === "loading";
  const failed = status === "failed";
  const empty = status === "ready" && !hasCandles;
  // The plot and figures keep their space, unseen, so nothing shifts.
  const showData = status === "ready" && hasCandles;

  // Changes only when the precision does, so the colour effect ignores ticks.
  const precision = useMemo(() => chartPricePrecision(candles), [candles]);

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
    if (!showData) return;
    const chart = chartApiRef.current;
    if (!chart) return;
    // The top layer holds the drawings.
    const canvas = chart.takeScreenshot(true);
    const link = document.createElement("a");
    link.download = `${symbol}-${timeframeId}.png`;
    link.href = canvas.toDataURL("image/png");
    link.click();
  }, [showData, symbol, timeframeId]);

  /* ---- chart setup (rebuilt when the dataset identity changes) ---- */
  useEffect(() => {
    const container = containerRef.current;
    if (!container || !hasCandles) return;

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
      precision,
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

    const detachDrawing = attachDrawingHandlers(chart, mainSeries, plugin, {
      toolRef,
      pendingRef,
      lastAnchorRef,
      brushDownRef,
      brushStrokeRef,
      drawingIdRef,
      setPlacing,
      setHoveredTime,
      eraseAt,
      commitDrawing,
    });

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
      detachDrawing();
      pendingRef.current = null;
      lastAnchorRef.current = null;
      brushDownRef.current = false;
      brushStrokeRef.current = null;
      setPlacing(false);
      chart.remove();
      candleRef.current = null;
      volumeRef.current = null;
      chartApiRef.current = null;
      pluginRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dataKey, hasVolumes, hasCandles, activeChartType]);

  /* ---- data sync: full resync on identity change, else update new bars ---- */
  useCandleSync({
    chartApiRef,
    candleRef,
    volumeRef,
    syncKeyRef,
    syncLenRef,
    syncTimeRef,
    candles,
    volumes,
    dataKey,
    hasVolumes,
    activeChartType,
    upColor,
    downColor,
  });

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
      mainSeriesStyle(activeChartType, upColor, downColor, precision),
    );
    // Reads the latest candles without re-running on every tick.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [upColor, downColor, activeChartType, precision]);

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
  // Stand-in figures hold the header and legend at full size before data.
  const shown: OhlcLegend = {
    open: legendCandle?.open ?? PLACEHOLDER,
    high: legendCandle?.high ?? PLACEHOLDER,
    low: legendCandle?.low ?? PLACEHOLDER,
    close: legendCandle?.close ?? PLACEHOLDER,
    volume: hasCandles ? legendVolume : hasVolumes ? PLACEHOLDER : null,
    time: legendCandle?.time ?? (0 as UTCTimestamp),
  };
  const shownIndex = candleIndex.get(shown.time) ?? -1;
  const firstOpen = candles[0]?.open ?? PLACEHOLDER;
  const lastClose = lastCandle?.close ?? PLACEHOLDER;
  const change = lastClose - firstOpen;
  const changePct = firstOpen !== 0 ? (change / firstOpen) * 100 : 0;
  const activeLabel =
    timeframes.find((timeframe) => timeframe.id === timeframeId)?.label ??
    timeframeId;

  return (
    <MotionConfig reducedMotion="user">
      <motion.div
        ref={chartCardRef}
        data-chart-card
        tabIndex={-1}
        // A skeleton mounts as is, so server HTML already shows it.
        initial={loading ? false : { opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35, ease: "easeOut" }}
        className={cn(
          "border-border bg-card w-full overflow-hidden rounded-xl border",
          className,
          isFullscreen && "flex flex-col",
        )}
      >
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 p-4 pb-0">
          <PairPrice
            symbol={symbol}
            quote={quote}
            logoSrc={logoSrc}
            feedStatus={failed ? undefined : feedStatus}
            lastClose={lastClose}
            change={change}
            changePct={changePct}
            hidden={!showData}
            loading={loading}
          />

          {showChartToolbar && (
            <ChartToolbar
              menus={menus}
              activeChartType={activeChartType}
              selectChartType={selectChartType}
              activeIndicators={activeIndicators}
              toggleIndicator={toggleIndicator}
              logScale={logScale}
              toggleLogScale={toggleLogScale}
              fitChart={fitChart}
              takeScreenshot={takeScreenshot}
              showData={showData}
              toggleFullscreen={fullscreen.toggle}
              canFullscreen={fullscreen.supported}
              isFullscreen={isFullscreen}
            />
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

        <OhlcRow
          shown={shown}
          indicators={activeIndicators.map((id) => ({
            id,
            // The Bollinger legend reads the middle band.
            value:
              indicatorValues.get(id)?.[id === "bollinger" ? 1 : 0][shownIndex],
          }))}
          hidden={!showData}
          loading={loading}
        >
          {placing && (
            <span className="text-muted-foreground ml-auto font-mono text-[11px]">
              Click chart to place · Esc to cancel
            </span>
          )}
          {fullscreen.failed && (
            <span
              role="alert"
              className="text-muted-foreground ml-auto text-[11px]"
            >
              Couldn&apos;t switch fullscreen
            </span>
          )}
        </OhlcRow>

        <div className={cn("flex", isFullscreen && "min-h-0 flex-1")}>
          {showDrawingTools && (
            <DrawingRail
              tool={tool}
              selectTool={selectTool}
              undoDrawing={undoDrawing}
              clearDrawings={clearDrawings}
              hasDrawings={drawings.length > 0}
            />
          )}

          <div
            aria-busy={loading || undefined}
            className={cn(
              "relative min-w-0 flex-1 p-2",
              isFullscreen && "flex min-h-0 flex-col",
            )}
          >
            <div
              ref={containerRef}
              className={cn(
                "w-full",
                isFullscreen && "min-h-0 flex-1",
                !showData && "invisible",
              )}
              style={isFullscreen ? undefined : { height }}
            />
            {loading ? (
              <div
                aria-hidden="true"
                className={cn(SKELETON, "absolute inset-2")}
              />
            ) : null}
            {failed ? (
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 px-3 text-center">
                <p className="text-muted-foreground text-sm">
                  Couldn&apos;t load the chart.
                </p>
                {onRetry ? (
                  <button
                    type="button"
                    onClick={() => {
                      if (
                        chartCardRef.current?.contains(document.activeElement)
                      ) {
                        chartCardRef.current.focus();
                      }
                      onRetry();
                    }}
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
                No data yet
              </p>
            ) : null}
          </div>
        </div>
        <span role="status" className="sr-only">
          {loading
            ? "Loading chart…"
            : failed
              ? "Couldn't load the chart."
              : empty
                ? "No data yet"
                : ""}
        </span>
      </motion.div>
    </MotionConfig>
  );
}

export default TradingChart;
