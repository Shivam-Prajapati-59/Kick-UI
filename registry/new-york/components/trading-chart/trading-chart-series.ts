import { useEffect, useRef, type RefObject } from "react";
import {
  AreaSeries,
  BarSeries,
  CandlestickSeries,
  HistogramSeries,
  LineSeries,
  LineStyle,
  type AutoscaleInfoProvider,
  type CandlestickData,
  type HistogramData,
  type IChartApi,
  type ISeriesApi,
  type SeriesPartialOptionsMap,
  type SeriesType,
  type Time,
  type UTCTimestamp,
} from "lightweight-charts";
import { bollinger, ema, heikinAshi, macd, rsi, sma, vwap } from "./indicators";
import {
  BOLLINGER_MIDDLE_COLOR,
  BOLLINGER_MULT,
  BOLLINGER_PERIOD,
  EMA50_PERIOD,
  INDICATOR_COLORS,
  MA20_PERIOD,
  MACD_FAST,
  MACD_SIGNAL,
  MACD_SIGNAL_COLOR,
  MACD_SLOW,
  RSI_LOWER,
  RSI_PERIOD,
  RSI_UPPER,
  SUB_PANE_STRETCH,
  fade,
  hollowCandleData,
  indexSince,
  lineDataFromValues,
  type ChartType,
  type IndicatorId,
} from "./trading-chart-utils";

// Indicator lines stay quiet: no last-value badge or price line per series.
const INDICATOR_LINE = {
  lineWidth: 1,
  priceLineVisible: false,
  lastValueVisible: false,
  crosshairMarkerVisible: false,
} as const;

/** Colour options per chart type, shared by series creation and colour changes. */
export function mainSeriesStyle(
  type: ChartType,
  upColor: string,
  downColor: string,
  precision = 2,
): SeriesPartialOptionsMap[SeriesType] {
  const priceFormat = {
    type: "price" as const,
    precision,
    minMove: 10 ** -precision,
  };
  switch (type) {
    case "candles":
    case "heikinAshi":
      return {
        upColor,
        downColor,
        wickUpColor: upColor,
        wickDownColor: downColor,
        borderVisible: false,
        priceFormat,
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
        priceFormat,
      };
    case "bars":
      return { upColor, downColor, priceFormat };
    case "line":
      return { color: upColor, lineWidth: 2, priceFormat };
    case "area":
      return {
        topColor: fade(upColor, "47"),
        bottomColor: fade(upColor, "00"),
        lineColor: upColor,
        lineWidth: 2,
        priceFormat,
      };
  }
}

export function createMainSeries(
  chart: IChartApi,
  type: ChartType,
  upColor: string,
  downColor: string,
  precision?: number,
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
    mainSeriesStyle(type, upColor, downColor, precision),
  );
}

/** Output lines of one indicator, in the order of the series they feed. */
export function indicatorLines(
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
export function createIndicatorSeries(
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

/** Full resync when the dataset identity changes, else only the new bars. */
export function useCandleSync({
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
}: {
  chartApiRef: RefObject<IChartApi | null>;
  candleRef: RefObject<ISeriesApi<SeriesType, Time> | null>;
  volumeRef: RefObject<ISeriesApi<"Histogram"> | null>;
  /** What the chart already holds; reset these after creating a new chart. */
  syncKeyRef: RefObject<string | undefined>;
  syncLenRef: RefObject<number>;
  syncTimeRef: RefObject<UTCTimestamp | null>;
  candles: CandlestickData<UTCTimestamp>[];
  volumes: HistogramData<UTCTimestamp>[] | undefined;
  dataKey: string | undefined;
  hasVolumes: boolean;
  activeChartType: ChartType;
  upColor: string;
  downColor: string;
}) {
  // Volumes can run ahead of or behind the candles, so they keep their own mark.
  const syncVolumeTimeRef = useRef<UTCTimestamp | null>(null);
  const syncVolumeSnapshotRef = useRef<HistogramData<UTCTimestamp>[]>([]);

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
    if (full || activeChartType === "heikinAshi") {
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
      if (full) chart?.timeScale().fitContent();
    } else {
      // Only the last synced bar and newer ones are touched, so pan and zoom
      // survive.
      const fresh = candles.slice(indexSince(candles, syncedTime));
      const bars =
        activeChartType === "line" || activeChartType === "area"
          ? fresh.map(({ time, close }) => ({ time, value: close }))
          : activeChartType === "hollow"
            ? hollowCandleData(
                candles.slice(Math.max(0, indexSince(candles, syncedTime) - 1)),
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
  ]);
}
