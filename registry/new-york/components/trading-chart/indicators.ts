import type {
  CandlestickData,
  HistogramData,
  UTCTimestamp,
} from "lightweight-charts";

/** Simple moving average; NaN while warming up (fewer than `period` points seen). */
export function sma(values: number[], period: number): number[] {
  const result = new Array<number>(values.length).fill(Number.NaN);
  let sum = 0;
  for (let index = 0; index < values.length; index += 1) {
    sum += values[index];
    if (index >= period) sum -= values[index - period];
    if (index >= period - 1) result[index] = sum / period;
  }
  return result;
}

/** Exponential moving average; NaN while warming up, seeded with a simple average. */
export function ema(values: number[], period: number): number[] {
  const result = new Array<number>(values.length).fill(Number.NaN);
  const firstValid = period - 1;
  if (values.length <= firstValid) return result;
  const seedSum = values
    .slice(0, period)
    .reduce((total, value) => total + value, 0);
  let previous = seedSum / period;
  result[firstValid] = previous;
  const k = 2 / (period + 1);
  for (let index = period; index < values.length; index += 1) {
    previous = values[index] * k + previous * (1 - k);
    result[index] = previous;
  }
  return result;
}

export interface BollingerBands {
  upper: number[];
  middle: number[];
  lower: number[];
}

/** Bollinger Bands (period, stdev multiplier); NaN while warming up. */
export function bollinger(
  values: number[],
  period: number,
  mult: number,
): BollingerBands {
  const middle = sma(values, period);
  const upper = new Array<number>(values.length).fill(Number.NaN);
  const lower = new Array<number>(values.length).fill(Number.NaN);
  for (let index = 0; index < values.length; index += 1) {
    const mean = middle[index];
    if (Number.isNaN(mean)) continue;
    let sum = 0;
    for (let offset = 0; offset < period; offset += 1) {
      const value = values[index - offset];
      sum += (value - mean) * (value - mean);
    }
    const std = Math.sqrt(sum / period);
    upper[index] = mean + mult * std;
    lower[index] = mean - mult * std;
  }
  return { upper, middle, lower };
}

/** Relative Strength Index (Wilder smoothing); NaN while warming up. */
export function rsi(values: number[], period: number): number[] {
  const result = new Array<number>(values.length).fill(Number.NaN);
  if (values.length <= period) return result;
  const gains: number[] = [];
  const losses: number[] = [];
  for (let index = 0; index + 1 < values.length; index += 1) {
    const change = values[index + 1] - values[index];
    gains.push(Math.max(change, 0));
    losses.push(Math.max(-change, 0));
  }
  let avgGain = 0;
  let avgLoss = 0;
  for (let index = 0; index < period; index += 1) {
    avgGain += gains[index];
    avgLoss += losses[index];
  }
  avgGain /= period;
  avgLoss /= period;
  const firstRsi = avgLoss === 0 ? 100 : 100 - 100 / (1 + avgGain / avgLoss);
  result[period] = firstRsi;
  for (let index = period + 1; index < values.length; index += 1) {
    avgGain = (avgGain * (period - 1) + gains[index - 1]) / period;
    avgLoss = (avgLoss * (period - 1) + losses[index - 1]) / period;
    result[index] = avgLoss === 0 ? 100 : 100 - 100 / (1 + avgGain / avgLoss);
  }
  return result;
}

export interface MacdResult {
  macd: number[];
  signal: number[];
  histogram: number[];
}

/** Moving Average Convergence Divergence (12/26/9); NaN while warming up. */
export function macd(
  values: number[],
  fast: number,
  slow: number,
  signal: number,
): MacdResult {
  const fastEma = ema(values, fast);
  const slowEma = ema(values, slow);
  const macdLine = new Array<number>(values.length).fill(Number.NaN);
  for (let index = 0; index < values.length; index += 1) {
    if (Number.isNaN(fastEma[index]) || Number.isNaN(slowEma[index])) continue;
    macdLine[index] = fastEma[index] - slowEma[index];
  }
  const validIndexes: number[] = [];
  const validValues: number[] = [];
  for (let index = 0; index < macdLine.length; index += 1) {
    if (!Number.isNaN(macdLine[index])) {
      validIndexes.push(index);
      validValues.push(macdLine[index]);
    }
  }
  const signalEma = ema(validValues, signal);
  const signalLine = new Array<number>(values.length).fill(Number.NaN);
  const histogram = new Array<number>(values.length).fill(Number.NaN);
  validValues.forEach((value, position) => {
    const index = validIndexes[position];
    signalLine[index] = signalEma[position];
    histogram[index] = value - signalEma[position];
  });
  return { macd: macdLine, signal: signalLine, histogram };
}

/**
 * Cumulative volume-weighted average price. Volumes match candles by time; NaN
 * where a candle has none, and until volume accumulates.
 */
export function vwap(
  candles: CandlestickData<UTCTimestamp>[],
  volumes: HistogramData<UTCTimestamp>[] | undefined,
): number[] {
  const result = new Array<number>(candles.length).fill(Number.NaN);
  let cumulative = 0;
  let volumeSum = 0;
  const volumeByTime = new Map(
    volumes?.map((entry) => [entry.time, entry.value]),
  );
  for (let index = 0; index < candles.length; index += 1) {
    const candle = candles[index];
    const volume = volumeByTime.get(candle.time);
    if (volume === undefined) continue;
    const typical = (candle.high + candle.low + candle.close) / 3;
    cumulative += typical * volume;
    volumeSum += volume;
    if (volumeSum > 0) result[index] = cumulative / volumeSum;
  }
  return result;
}

/** Heikin Ashi candles computed from the input candles; aligned, NaN-free. */
export function heikinAshi(
  candles: CandlestickData<UTCTimestamp>[],
): CandlestickData<UTCTimestamp>[] {
  const result: CandlestickData<UTCTimestamp>[] = [];
  let previous: { open: number; close: number } | null = null;
  for (const candle of candles) {
    const close = (candle.open + candle.high + candle.low + candle.close) / 4;
    const open: number = previous
      ? (previous.open + previous.close) / 2
      : (candle.open + candle.close) / 2;
    const high = Math.max(candle.high, open, close);
    const low = Math.min(candle.low, open, close);
    result.push({ time: candle.time, open, high, low, close });
    previous = { open, close };
  }
  return result;
}
