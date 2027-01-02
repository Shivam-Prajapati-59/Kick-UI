export interface PricePoint {
  /** Time in unix seconds. */
  time: number;
  /** Price at that time. */
  price: number;
}

/** Room above the line for the price tag, and below it for the date. */
export const TOP_SPACE = 30;
export const BOTTOM_SPACE = 36;

/** Motion settings for a move without bounce; 0 snaps into place. */
export const springTo = (duration: number) =>
  duration === 0
    ? { duration: 0 }
    : ({ type: "spring", visualDuration: duration, bounce: 0 } as const);

export interface PriceScale {
  low: number;
  high: number;
  /** Axis range: the prices plus the space above and below the line. */
  domain: [number, number];
  y: (price: number) => number;
}

/** One price scale shared by the Recharts axis and the layers above it. */
export function priceScale(data: PricePoint[], height: number): PriceScale {
  let low = Infinity;
  let high = -Infinity;
  for (const { price } of data) {
    low = Math.min(low, price);
    high = Math.max(high, price);
  }
  if (data.length === 0) [low, high] = [0, 1];
  // A flat line sits in the middle instead of dividing by zero.
  const flat = high === low ? Math.max(Math.abs(high) * 0.01, 1e-9) : 0;
  const perPixel =
    (high - low + 2 * flat) / Math.max(1, height - TOP_SPACE - BOTTOM_SPACE);
  const top = high + flat + perPixel * TOP_SPACE;
  return {
    low,
    high,
    domain: [top - perPixel * height, top],
    y: (price) => (top - price) / perPixel,
  };
}

/** Three to five evenly spaced round prices inside the range. */
export function priceTicks(min: number, max: number): number[] {
  if (!Number.isFinite(min) || !Number.isFinite(max) || max <= min) return [];
  const power = Math.floor(Math.log10(max - min));
  let best: number[] = [];
  for (const scale of [10 ** (power - 1), 10 ** power]) {
    for (const nice of [1, 2, 2.5, 5]) {
      const step = nice * scale;
      const first = Math.ceil(min / step - 1e-10);
      const amount = Math.floor(max / step + 1e-10) - first + 1;
      if (amount < 3 || amount > 5) continue;
      if (best.length > 0 && Math.abs(amount - 4) >= Math.abs(best.length - 4))
        continue;
      best = Array.from({ length: amount }, (_, index) =>
        Number(((first + index) * step).toPrecision(12)),
      );
    }
  }
  return best;
}

const usdFormats = new Map<number, Intl.NumberFormat>();

/** Dollar price; small prices keep enough decimals to read. */
export function formatUsd(value: number): string {
  if (!Number.isFinite(value)) return "\u2014";
  const size = Math.abs(value);
  const decimals =
    size === 0 || size >= 1
      ? 2
      : Math.min(12, 3 - Math.floor(Math.log10(size)));
  let format = usdFormats.get(decimals);
  if (!format) {
    format = new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: "USD",
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals,
    });
    usdFormats.set(decimals, format);
  }
  return format.format(value);
}

/** Dollar price without cents once they stop mattering. */
export function formatRounded(value: number): string {
  return Math.abs(value) >= 1000
    ? formatUsd(Math.round(value)).slice(0, -3)
    : formatUsd(value);
}

/** Short price for the axis and the tag, with the decimals `step` needs. */
export function formatShort(value: number, step: number): string {
  const size = Math.abs(value);
  const [unit, suffix] =
    size >= 1e7 && step >= 1e4
      ? [1e6, "M"]
      : size >= 1e4 && step >= 1
        ? [1e3, "k"]
        : [1, ""];
  // 0.5 needs one decimal, 0.25 needs two.
  const scaled = step / unit;
  let decimals = Math.max(0, -Math.floor(Math.log10(scaled) + 1e-9));
  const digits = scaled * 10 ** decimals;
  if (Math.abs(digits - Math.round(digits)) > 1e-6) decimals += 1;
  decimals = Math.min(decimals, 12);
  return `${(value / unit).toLocaleString("en-US", {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  })}${suffix}`;
}

const DAY = 86400;
const timeFormats = {
  hour: new Intl.DateTimeFormat("en-US", {
    hour: "numeric",
    minute: "2-digit",
  }),
  week: new Intl.DateTimeFormat("en-US", {
    weekday: "short",
    hour: "numeric",
    minute: "2-digit",
  }),
  month: new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric" }),
  year: new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  }),
};

/** Date of a point, as exact as the length of the chart needs. */
export function formatTime(data: PricePoint[], time: number): string {
  const date = new Date(time * 1000);
  if (!Number.isFinite(date.getTime())) return "";
  const span = data[data.length - 1].time - data[0].time;
  const style =
    span <= 1.5 * DAY
      ? "hour"
      : span <= 8 * DAY
        ? "week"
        : span <= 100 * DAY
          ? "month"
          : "year";
  return timeFormats[style].format(date);
}

/** Stretches a line to another number of points, so two lines can blend. */
export function resample(values: number[], count: number): number[] {
  if (values.length === count) return values;
  const last = values.length - 1;
  return Array.from({ length: count }, (_, index) => {
    const at = count > 1 ? (index / (count - 1)) * last : last;
    const left = Math.floor(at);
    const right = Math.min(last, left + 1);
    return values[left] + (values[right] - values[left]) * (at - left);
  });
}

export function linePath(ys: number[], left: number, plotWidth: number) {
  // One price draws a flat line.
  if (ys.length === 1) ys = [ys[0], ys[0]];
  const gap = plotWidth / Math.max(1, ys.length - 1);
  return ys
    .map(
      (y, index) =>
        `${index === 0 ? "M" : "L"}${(left + index * gap).toFixed(2)} ${y.toFixed(2)}`,
    )
    .join("");
}

/** Small open circles on the points, as one path so they move with the line. */
export function dotsPath(ys: number[], left: number, plotWidth: number) {
  const gap = plotWidth / Math.max(1, ys.length - 1);
  if (gap < 14) return "";
  return ys
    .map(
      (y, index) =>
        `M${(left + index * gap - 1.75).toFixed(2)} ${y.toFixed(2)}a1.75 1.75 0 1 0 3.5 0a1.75 1.75 0 1 0 -3.5 0`,
    )
    .join("");
}

export const TAG_HEIGHT = 18;
/** From the point to the near edge of its tag. */
export const TAG_GAP = 9;

/** Top of the price tag: clear of the line near the last point. */
export function tagTop(
  ys: number[],
  plotWidth: number,
  tagWidth: number,
  height: number,
): number {
  const end = ys[ys.length - 1] ?? 0;
  const gap = plotWidth / Math.max(1, ys.length - 1);
  const near = ys.slice(-Math.ceil((tagWidth + 4) / Math.max(gap, 0.1)) - 1);
  const above = Math.min(end - TAG_GAP, Math.min(...near) - 5) - TAG_HEIGHT;
  const below = Math.max(end + TAG_GAP, Math.max(...near) + 5);
  const fits = below + TAG_HEIGHT <= height;
  return fits && below - end < end - above - TAG_HEIGHT
    ? below
    : Math.max(0, above);
}

/** Calm wave shown while the first data loads. */
export const placeholderData: PricePoint[] = Array.from(
  { length: 48 },
  (_, index) => ({
    time: index * 3600,
    price: 100 + Math.sin(index * 0.35) * 1.5 + Math.sin(index * 0.13) * 2,
  }),
);
