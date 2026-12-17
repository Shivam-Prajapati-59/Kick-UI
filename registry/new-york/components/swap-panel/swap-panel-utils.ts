export interface SwapToken {
  /** Token symbol, e.g. "SOL". */
  symbol: string;
  /** Token full name shown in the picker. */
  name: string;
  /** Token logo. Without it the symbol's first letter is shown. */
  logo?: string;
  /** USD price per token. */
  price: number;
  /** Wallet balance in tokens, when known. */
  balance?: number;
  /** Maximum fraction digits used when the token's amounts are displayed. */
  decimals?: number;
}

export interface SwapQuote {
  /** Quote mode, "market" or "limit". */
  mode: "market" | "limit";
  /** Token being paid. */
  pay: SwapToken;
  /** Token being received. */
  receive: SwapToken;
  /** Input amount in the pay token's base unit. */
  amountIn: number;
  /** Exact sanitized amount entered by the user, for precision-safe base-unit conversion. */
  amountText: string;
  /** Estimated output amount in the receive token's base unit. */
  amountOut: number;
  /** Minimum amount received after slippage. */
  minReceived: number;
  /** Slippage tolerance in percent. */
  slippage: number;
  /** Limit price in receive per pay, set in limit mode. */
  limitPrice?: number;
}
export type Side = "pay" | "receive";
export type SwapMode = "market" | "limit";

export const SPRING = { type: "spring", bounce: 0, duration: 0.32 } as const;
export const FLIP_SPRING = {
  type: "spring",
  bounce: 0.2,
  duration: 0.45,
} as const;
export const SHEET_SPRING = {
  type: "spring",
  bounce: 0.15,
  duration: 0.35,
} as const;
export const FOCUS =
  "outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background";
export const CHIP =
  "rounded-full border border-border/60 bg-background/70 px-2 py-0.5 text-[11px] font-medium text-foreground active:scale-[0.97] transition-[transform,background-color,color] duration-100 ease-out hover:bg-background focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none";
export const TOKEN_PILL =
  "flex h-9 shrink-0 items-center gap-2 rounded-full border border-border/60 bg-card pr-2 pl-[5px] active:scale-[0.97] transition-[transform,background-color,color] duration-100 ease-out hover:bg-background focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background focus-visible:outline-none";
export const SLIPPAGE_PRESETS = [0.1, 0.5, 1] as const;
export const RING_RADIUS = 7.5;
export const RING_LENGTH = 2 * Math.PI * RING_RADIUS;
export const FALLBACK_TOKEN: SwapToken = {
  symbol: "TOKEN",
  name: "Unknown token",
  price: 0,
};

export const DEFAULT_ACCENT =
  "radial-gradient(120% 140% at 18% 0%, color-mix(in oklab, var(--primary) 70%, white) 0%, transparent 60%), linear-gradient(135deg, var(--primary) 0%, color-mix(in oklab, var(--primary) 82%, white) 100%)";

export const NOISE_URI = `data:image/svg+xml;utf8,${encodeURIComponent(
  "<svg xmlns='http://www.w3.org/2000/svg' width='120' height='120'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='1.1' numOctaves='2' stitchTiles='stitch'/><feColorMatrix type='matrix' values='0 0 0 0 1 0 0 0 0 1 0 0 0 0 1 0 0 0 1 0'/></filter><rect width='100%' height='100%' filter='url(#n)'/></svg>",
)}`;

// Removes grouping, keeps plain decimals, and expands valid non-negative scientific input.
export function sanitizeNumber(raw: string): string | null {
  const cleaned = raw.trim().replace(/[,\s_]/g, "");
  if (/^\d*\.?\d*$/.test(cleaned)) return cleaned.length <= 24 ? cleaned : null;
  const sci = /^(\d*)\.?(\d*)e([+-]?\d+)$/i.exec(cleaned);
  if (!sci) return null;
  const [, whole, fraction, exp] = sci;
  const shift = Number(exp);
  const digits = whole + fraction;
  if (!digits || Math.abs(shift) > 24) return null;
  // Move the decimal point by hand so the digits never pass through Number.
  const point = whole.length + shift;
  const plain =
    point <= 0
      ? `0.${"0".repeat(-point)}${digits}`
      : point >= digits.length
        ? digits + "0".repeat(point - digits.length)
        : `${digits.slice(0, point)}.${digits.slice(point)}`;
  const expanded = plain.replace(/^0+(?=\d)/, "");
  return expanded.length <= 24 ? expanded : null;
}

export function formatMinimumAmount(value: number, maxFractionDigits = 6) {
  if (!Number.isFinite(value) || value <= 0) return "0";
  const digits = Number.isFinite(maxFractionDigits)
    ? Math.min(20, Math.max(0, Math.floor(maxFractionDigits)))
    : 6;
  const scale = 10 ** digits;
  return formatAmount(Math.floor(value * scale) / scale, digits);
}

export function formatAmount(value: number, maxFractionDigits = 6) {
  if (!Number.isFinite(value) || value <= 0) return "0";
  const digits = Number.isFinite(maxFractionDigits)
    ? Math.min(20, Math.max(0, Math.floor(maxFractionDigits)))
    : 6;
  const text = value.toLocaleString("en-US", {
    maximumFractionDigits: digits,
  });
  if (text !== "0") return text;
  return digits > 0
    ? `<${(10 ** -digits).toLocaleString("en-US", { maximumFractionDigits: digits })}`
    : "<1";
}

export function formatRate(value: number) {
  if (!Number.isFinite(value) || value <= 0) return "0";
  return value >= 1
    ? value.toLocaleString("en-US", {
        maximumFractionDigits: value >= 1000 ? 2 : 4,
      })
    : value.toLocaleString("en-US", { maximumSignificantDigits: 4 });
}

export function plainNumber(value: number) {
  if (!Number.isFinite(value) || value <= 0) return "";
  return value.toLocaleString("en-US", {
    useGrouping: false,
    maximumSignificantDigits: 8,
  });
}

export function exactNumber(value: number) {
  if (!Number.isFinite(value) || value <= 0) return "";
  const s = String(value);
  return s.includes("e")
    ? value.toLocaleString("en-US", {
        useGrouping: false,
        maximumSignificantDigits: 17,
      })
    : s;
}

export function formatUsd(value: number) {
  if (!Number.isFinite(value) || value <= 0) return "$0.00";
  if (value < 0.01) return "<$0.01";
  return value.toLocaleString("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 2,
  });
}

export function impactTone(impact: number) {
  if (impact <= 0) return "text-muted-foreground";
  if (impact < 1) return "text-emerald-600 dark:text-emerald-400";
  if (impact <= 3) return "text-amber-600 dark:text-amber-400";
  return "text-red-600 dark:text-red-400";
}

export function amountTextSize(value: string) {
  const len = value.length;
  if (len <= 9) return "text-4xl";
  if (len <= 12) return "text-3xl";
  return "text-2xl";
}
