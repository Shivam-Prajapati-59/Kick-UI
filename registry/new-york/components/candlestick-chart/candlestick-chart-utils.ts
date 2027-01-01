export const TIME_AXIS_H = 30;
export const VOLUME_AREA = 0.18;

/** Motion settings for a move without bounce; 0 snaps into place. */
export const springTo = (duration: number) =>
  duration === 0
    ? { duration: 0 }
    : ({ type: "spring", visualDuration: duration, bounce: 0 } as const);

export interface Candle {
  /** Open time in unix seconds. */
  time: number;
  /** Opening price. */
  open: number;
  /** Highest price. */
  high: number;
  /** Lowest price. */
  low: number;
  /** Closing price. */
  close: number;
  /** Traded volume. */
  volume?: number;
}

export function upsertCandle(
  candles: Candle[],
  next: Candle,
  limit = Number.POSITIVE_INFINITY,
): Candle[] {
  const last = candles[candles.length - 1];
  if (last && next.time < last.time) return candles;
  const updated =
    last?.time === next.time
      ? [...candles.slice(0, -1), next]
      : [...candles, next];
  const size = Number.isFinite(limit)
    ? Math.max(0, Math.floor(limit))
    : updated.length;
  return updated.length > size ? updated.slice(updated.length - size) : updated;
}

export function priceDomain(
  candles: Candle[],
  padding = 0.08,
): [number, number] {
  if (candles.length === 0) return [0, 1];
  const low = Math.min(...candles.map((candle) => candle.low));
  const high = Math.max(...candles.map((candle) => candle.high));
  const range = high - low;
  const safeRange = range > 0 ? range : Math.max(Math.abs(low) * 0.02, 1);
  const pad = safeRange * Math.max(0, padding);
  return [low - pad, high + pad];
}

export interface PriceScale {
  low: number;
  high: number;
  /** Axis minimum: below `low` when volume bars sit under the prices. */
  axisLow: number;
  y: (price: number) => number;
}

/** One price scale shared by the Recharts axis and the layers above it. */
export function priceScale(
  candles: Candle[],
  height: number,
  showVolume: boolean,
): PriceScale {
  const [low, high] = priceDomain(candles);
  const priceHeight = height * (showVolume ? 1 - VOLUME_AREA : 1);
  const perPixel = (high - low) / Math.max(1, priceHeight);
  return {
    low,
    high,
    axisLow: high - perPixel * height,
    y: (price) => (high - price) / perPixel,
  };
}

/** Evenly spaced round prices inside the range: at least four, ideally five. */
export function priceTicks(min: number, max: number): number[] {
  if (!Number.isFinite(min) || !Number.isFinite(max) || max <= min) return [];
  const power = Math.floor(Math.log10(max - min));
  let best = { step: 0, first: 0, amount: Infinity };
  for (const scale of [10 ** (power - 1), 10 ** power]) {
    for (const nice of [1, 2, 2.5, 5]) {
      const step = nice * scale;
      const first = Math.ceil(min / step - 1e-10);
      const amount = Math.floor(max / step + 1e-10) - first + 1;
      if (amount >= 4 && Math.abs(amount - 5) < Math.abs(best.amount - 5))
        best = { step, first, amount };
    }
  }
  if (best.step === 0) return [];
  return Array.from({ length: best.amount }, (_, index) =>
    Number(((best.first + index) * best.step).toPrecision(12)),
  );
}

const priceFormatters = new Map<number, Intl.NumberFormat>();
const smallPriceFormatter = new Intl.NumberFormat("en-US", {
  maximumSignificantDigits: 4,
});
const compactFormatter = new Intl.NumberFormat("en-US", {
  notation: "compact",
  maximumFractionDigits: 1,
});

function formatter(decimals: number): Intl.NumberFormat {
  let cached = priceFormatters.get(decimals);
  if (!cached) {
    cached = new Intl.NumberFormat("en-US", {
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals,
    });
    priceFormatters.set(decimals, cached);
  }
  return cached;
}

export function formatPrice(value: number): string {
  if (!Number.isFinite(value)) return "\u2014";
  const magnitude = Math.abs(value);
  if (magnitude >= 1) return formatter(2).format(value);
  if (magnitude >= 0.01) return formatter(4).format(value);
  return smallPriceFormatter.format(value);
}

const axisFormats = new Map<number, Intl.NumberFormat>();

/** Formats an axis tick with as many decimals as its tick step needs. */
export function formatAxisPrice(value: number, step: number): string {
  if (!Number.isFinite(value)) return "\u2014";
  const safe = step > 0 && Number.isFinite(step) ? step : 1;
  const magnitude = 10 ** Math.floor(Math.log10(safe));
  const mantissa = safe / magnitude;
  const extra = Math.abs(mantissa - 2.5) < 1e-9 ? 1 : 0;
  const decimals = Math.max(
    0,
    Math.min(12, -Math.floor(Math.log10(safe)) + extra),
  );
  let format = axisFormats.get(decimals);
  if (!format) {
    format = new Intl.NumberFormat("en-US", {
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals,
    });
    axisFormats.set(decimals, format);
  }
  return format.format(value);
}

/** Short price for the axis tag; the card shows the exact one. */
export function formatTagPrice(value: number): string {
  return Math.abs(value) >= 10000
    ? formatter(0).format(value)
    : formatPrice(value);
}

export function formatCompact(value: number): string {
  if (!Number.isFinite(value)) return "\u2014";
  return compactFormatter.format(value);
}

const axisTime = new Intl.DateTimeFormat("en-US", {
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});
const monthDayTime = new Intl.DateTimeFormat("en-US", {
  day: "numeric",
  month: "short",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});
// Daily candles open at midnight UTC; local time would show the day before.
const monthDay = new Intl.DateTimeFormat("en-US", {
  day: "numeric",
  month: "short",
  timeZone: "UTC",
});
const fullDate = new Intl.DateTimeFormat("en-US", {
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "UTC",
});

export function formatTime(
  time: number,
  stepSeconds: number,
  style: "axis" | "full",
): string {
  const date = new Date(time * 1000);
  if (!Number.isFinite(date.getTime())) return "";
  const dailyOrLonger = stepSeconds >= 86400;
  if (style === "axis")
    return dailyOrLonger ? monthDay.format(date) : axisTime.format(date);
  return dailyOrLonger ? fullDate.format(date) : monthDayTime.format(date);
}

/** Seconds per candle: the smallest gap, so market closures don't count. */
export function stepSeconds(candles: Candle[]): number {
  let step = Infinity;
  for (let index = 1; index < candles.length; index += 1)
    step = Math.min(step, candles[index].time - candles[index - 1].time);
  return Number.isFinite(step) && step > 0 ? step : 60;
}

export function gutterWidth(
  candles: Candle[],
  format: (value: number) => string = formatTagPrice,
): number {
  let longest = 0;
  for (const candle of candles) {
    longest = Math.max(
      longest,
      format(candle.open).length,
      format(candle.high).length,
      format(candle.low).length,
      format(candle.close).length,
    );
  }
  return Math.max(48, Math.min(120, Math.ceil(longest * 6.6 + 22)));
}

/** Candle length as written on timeframe tabs: "15m", "4h", "1d". */
export function formatStep(step: number): string {
  if (step < 3600) return `${Math.max(1, Math.round(step / 60))}m`;
  if (step < 86400) return `${Math.round(step / 3600)}h`;
  const days = Math.round(step / 86400);
  return days % 7 === 0 ? `${days / 7}w` : `${days}d`;
}

export function placeholderCandles(count: number): Candle[] {
  const length = Math.max(0, Math.floor(count));
  const result: Candle[] = [];
  let previous = 100;
  for (let index = 0; index < length; index += 1) {
    const wave = Math.sin(index * 0.43) * 1.2 + Math.sin(index * 0.17) * 0.6;
    const open = previous;
    const close = 100 + wave;
    const wick = 0.35 + (index % 4) * 0.08;
    result.push({
      time: index * 3600,
      open,
      high: Math.max(open, close) + wick,
      low: Math.min(open, close) - wick,
      close,
    });
    previous = close;
  }
  return result;
}

const axisDateFormat = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
});

export function timeAxisLabels(
  candles: Candle[],
  step: number,
  plotWidth: number,
) {
  const count = candles.length;
  if (count === 0 || plotWidth <= 0) return [];
  const slotWidth = plotWidth / count;
  const every = Math.max(1, Math.ceil(64 / slotWidth), Math.ceil(count / 7));
  const datesOnly = step >= 86400;
  const labels: {
    key: number;
    x: number;
    text: string;
  }[] = [];
  // Labels are centred on their candle, so the last one keeps clear of the edge.
  const first = Math.max(0, Math.ceil(20 / slotWidth - 0.5));
  for (let slot = first; slot < count; slot += every) {
    const candle = candles[count - 1 - slot];
    const day = axisDateFormat.format(candle.time * 1000);
    const prevLabel = candles[count - 1 - (slot + every)];
    const older = candles[count - 2 - slot];
    const ref = prevLabel ?? older;
    const newDay = ref ? axisDateFormat.format(ref.time * 1000) !== day : false;
    const text =
      newDay && !datesOnly ? day : formatTime(candle.time, step, "axis");
    labels.push({
      key: candle.time,
      x: plotWidth - (slot + 0.5) * slotWidth,
      text,
    });
  }
  return labels;
}
