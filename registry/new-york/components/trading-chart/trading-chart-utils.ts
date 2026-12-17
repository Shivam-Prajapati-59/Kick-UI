import type {
  CandlestickData,
  LineData,
  UTCTimestamp,
} from "lightweight-charts";
import { heikinAshi } from "./indicators";

export type TradingFeedStatus = "live" | "connecting" | "simulated";

export type ChartType =
  "candles" | "hollow" | "bars" | "line" | "area" | "heikinAshi";

export type IndicatorId =
  "ma20" | "ema50" | "bollinger" | "vwap" | "rsi" | "macd";

export interface IndicatorDef {
  /** Indicator id. */
  id: IndicatorId;
  /** Label shown in the indicators menu. */
  label: string;
  /** Renders on the main pane, or in its own sub-pane. */
  pane: "main" | "sub";
}

export const INDICATORS: IndicatorDef[] = [
  { id: "ma20", label: "MA 20", pane: "main" },
  { id: "ema50", label: "EMA 50", pane: "main" },
  { id: "bollinger", label: "Bollinger Bands", pane: "main" },
  { id: "vwap", label: "VWAP", pane: "main" },
  { id: "rsi", label: "RSI 14", pane: "sub" },
  { id: "macd", label: "MACD 12/26/9", pane: "sub" },
];

export const CHART_TYPES: { id: ChartType; label: string }[] = [
  { id: "candles", label: "Candles" },
  { id: "hollow", label: "Hollow candles" },
  { id: "bars", label: "Bars" },
  { id: "line", label: "Line" },
  { id: "area", label: "Area" },
  { id: "heikinAshi", label: "Heikin Ashi" },
];

export const INDICATOR_COLORS: Record<IndicatorId, string> = {
  ma20: "#2563eb",
  ema50: "#d97706",
  bollinger: "#7c3aed",
  vwap: "#db2777",
  rsi: "#059669",
  macd: "#4f46e5",
};

export const BOLLINGER_MIDDLE_COLOR = "#94a3b8";
export const MACD_SIGNAL_COLOR = "#d97706";
const MACD_UP = "rgba(5, 150, 105, 0.55)";
const MACD_DOWN = "rgba(220, 38, 38, 0.55)";

/** Translucent fill from a hex colour; other formats pass through. */
export function fade(color: string, alpha: string) {
  return /^#[0-9a-f]{6}$/i.test(color) ? `${color}${alpha}` : color;
}

/** MACD histogram bars take the sign colour. */
export function macdBars(values: number[], times: UTCTimestamp[]) {
  return lineDataFromValues(values, times).map((point) => ({
    ...point,
    color: point.value >= 0 ? MACD_UP : MACD_DOWN,
  }));
}
export const RSI_LOWER = 30;
export const RSI_UPPER = 70;
// Sub-panes share the height with the price pane (stretch 1) and volume (0.25).
export const SUB_PANE_STRETCH = 0.3;
// Heikin Ashi opens depend on earlier bars; this many settle a bar.
const HEIKIN_TAIL = 60;
export const heikinAshiTail = (
  candles: CandlestickData<UTCTimestamp>[],
  count: number,
) => heikinAshi(candles.slice(-(HEIKIN_TAIL + count - 1))).slice(-count);
export const newestHeikinAshi = (candles: CandlestickData<UTCTimestamp>[]) =>
  heikinAshi(candles).at(-1);

/** Index of the first entry at or after `time`, searched from the newest. */
export function indexSince(data: { time: UTCTimestamp }[], time: UTCTimestamp) {
  let index = data.length;
  while (index > 0 && data[index - 1].time >= time) index -= 1;
  return index;
}
export const MA20_PERIOD = 20;
export const EMA50_PERIOD = 50;
export const BOLLINGER_PERIOD = 20;
export const BOLLINGER_MULT = 2;
export const MACD_FAST = 12;
export const MACD_SLOW = 26;
export const MACD_SIGNAL = 9;
export const RSI_PERIOD = 14;

/** Map computed indicator values onto chart time points, skipping warmup NaNs. */
export function lineDataFromValues(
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

export function hollowCandleData(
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

export const GRID_COLOR = "rgba(140, 160, 190, 0.12)";
export const AXIS_TEXT_COLOR = "#8da1b9";
export const UP_TEXT = "text-emerald-400";
export const DOWN_TEXT = "text-red-400";

const pricedFormat = new Intl.NumberFormat("en-US", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});
const smallPriceFormat = new Intl.NumberFormat("en-US", {
  minimumSignificantDigits: 4,
  maximumSignificantDigits: 4,
});

/** 2 decimals from 1 up, 4 significant digits below 1 so memecoin prices stay readable. */
export function formatPriceByMagnitude(value: number) {
  const small = value !== 0 && Math.abs(value) < 1;
  return (small ? smallPriceFormat : pricedFormat).format(value);
}

export interface OhlcLegend {
  /** Open price. */
  open: number;
  /** High price. */
  high: number;
  /** Low price. */
  low: number;
  /** Close price. */
  close: number;
  /** Volume, or null when hidden. */
  volume: number | null;
  /** Bar time. */
  time: UTCTimestamp;
}
