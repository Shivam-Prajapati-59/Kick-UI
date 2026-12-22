import type { Variants } from "motion/react";

export interface SnapSwapToken {
  /** Token symbol, e.g. "SOL". */
  symbol: string;
  /** Token full name shown in the picker. */
  name: string;
  /** Token logo image URL. */
  logo?: string;
  /** USD price per token. */
  price: number;
  /** Wallet balance in tokens, when known. */
  balance?: number;
  /** Maximum fraction digits used when the token's amounts are displayed. */
  decimals?: number;
}

export interface SnapSwapColors {
  /** Order block colour. Any CSS colour. */
  order?: string;
  /** Slippage block colour. Any CSS colour. */
  slippage?: string;
  /** Pay block colour. Any CSS colour. */
  pay?: string;
  /** Receive block colour. Any CSS colour. */
  receive?: string;
  /** Details block colour. Any CSS colour. */
  details?: string;
  /** Action button colour. Any CSS colour. */
  action?: string;
}

export interface SnapSwapHop {
  /** Source token of the leg. */
  from: string;
  /** Destination token of the leg. */
  to: string;
  /** Exchange venue for the leg. */
  venue: string;
  /** Share of the route in percent. */
  share: number;
}

export interface SnapSwapQuote {
  /** Output amount in the receive token's base unit. */
  amountOut: number;
  /** Minimum received after slippage. */
  minReceived: number;
  /** Price impact in percent. */
  priceImpact: number;
  /** Route legs. */
  hops: SnapSwapHop[];
}

export interface SnapSwapQuoteRequest {
  /** Token being paid. */
  pay: SnapSwapToken;
  /** Token being received. */
  receive: SnapSwapToken;
  /** Amount in the pay token's base unit. */
  amount: number;
  /** The amount exactly as typed, for exact base-unit conversion. */
  amountText: string;
  /** Slippage tolerance in percent. */
  slippage: number;
  /** Abort signal for the quote request. */
  signal: AbortSignal;
}

export interface SnapSwapOrder extends SnapSwapQuote {
  /** Order mode, "market" or "limit". */
  mode: SnapSwapMode;
  /** Token being paid. */
  pay: SnapSwapToken;
  /** Token being received. */
  receive: SnapSwapToken;
  /** Input amount in the pay token's base unit. */
  amountIn: number;
  /** The amount exactly as typed, for exact base-unit conversion. */
  amountText: string;
  /** Slippage tolerance in percent. */
  slippage: number;
  /** Limit price in receive per pay, set in limit mode. */
  limitPrice?: number;
  /** Limit orders only: how long the order stays open, chosen in the expiry chips. */
  expiry?: "1h" | "1d" | "7d";
}

export type SnapSwapMode = "market" | "limit";
export type Side = "pay" | "receive";
export type SwapState = "idle" | "pending" | "success" | "error";

export const DEFAULT_COLORS = {
  order: "#dcd3fb",
  slippage: "#f4c6e6",
  pay: "#bfe9dc",
  receive: "#d9f26b",
  details: "#f9d3e9",
  action: "#9fd3f5",
};

export const SLIPPAGE_PRESETS = [0.5, 1] as const;
export const EXPIRIES = ["1h", "1d", "7d"] as const;
export const FEE = 0.003;
export const DEPTH_USD = 2_000_000;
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
export const QUOTE_TIMEOUT_MS = 10_000;
export const FOCUS =
  "outline-none focus-visible:ring-2 focus-visible:ring-neutral-950 focus-visible:ring-offset-2 focus-visible:ring-offset-neutral-950";

// Intro: pieces settle into place one after another, no overshoot.
export const INTRO: Variants = {
  hidden: {},
  show: { transition: { staggerChildren: 0.05 } },
};
const PIECE_SPRING = { type: "spring", bounce: 0, duration: 0.4 } as const;
const piece = (x = 0): Variants => ({
  hidden: { opacity: 0, x, y: 8, scale: 0.96 },
  show: { opacity: 1, x: 0, y: 0, scale: 1, transition: PIECE_SPRING },
});
export const PIECE = piece();
export const PIECE_LEFT = piece(-6);
export const PIECE_RIGHT = piece(6);
export const FLIP_PIECE: Variants = {
  hidden: { opacity: 0, scale: 0.6 },
  show: {
    opacity: 1,
    scale: 1,
    transition: { ...PIECE_SPRING, delay: 0.3 },
  },
};

const VENUES = ["Orca", "Raydium", "Meteora", "Phoenix", "Lifinity"] as const;

export const FALLBACK_TOKEN: SnapSwapToken = {
  symbol: "TOKEN",
  name: "Unknown token",
  price: 0,
};

/** Local fallback route used when no live quote is available. */
export function demoHops(pay: string, receive: string): SnapSwapHop[] {
  const hash = (pay + receive)
    .split("")
    .reduce((sum, char) => sum + char.charCodeAt(0), 0);
  const isSolOrUsdc = (token: string) => token === "SOL" || token === "USDC";
  if (!isSolOrUsdc(pay) && !isSolOrUsdc(receive)) {
    return [
      { from: pay, to: "USDC", venue: VENUES[hash % 5], share: 100 },
      { from: "USDC", to: receive, venue: VENUES[(hash + 1) % 5], share: 100 },
    ];
  }
  const a = VENUES[hash % 5];
  const b = VENUES[(hash + 2) % 5];
  const shareA = 55 + (hash % 30);
  return [
    { from: pay, to: receive, venue: a, share: shareA },
    { from: pay, to: receive, venue: b, share: 100 - shareA },
  ];
}

/* -------------------------------------------------------------------------- */
/*  Helpers (copied from swap-panel)                                          */
/* -------------------------------------------------------------------------- */

/** Accepts plain decimals only ("1", "1.", ".5"); anything else (signs,
 *  exponents, letters) returns null so the caller keeps the previous value. */
export function parseDecimalInput(raw: string) {
  const value = raw.trim();
  if (value.length > 24 || !/^\d*\.?\d*$/.test(value)) return null;
  return value;
}

/** Shortest plain decimal text for a number, expanding exponent notation
 *  ("1e+21", "1e-7") into digits. */
function plainDecimal(value: number) {
  const match = /^(-?)(\d+)(?:\.(\d+))?e([+-]\d+)$/.exec(String(value));
  if (!match) return String(value);
  const [, sign, whole, fraction = "", exp] = match;
  const digits = whole + fraction;
  const point = whole.length + Number(exp);
  const text =
    point <= 0
      ? `0.${"0".repeat(-point)}${digits}`
      : point >= digits.length
        ? digits + "0".repeat(point - digits.length)
        : `${digits.slice(0, point)}.${digits.slice(point)}`;
  return sign + text;
}

/** True when a plain decimal amount is above the balance. Compares integers
 *  at a shared scale, so an amount equal to the balance is never rejected. */
export function exceedsBalance(
  amountText: string,
  balance: number,
  decimals?: number,
) {
  if (decimals === undefined || !Number.isFinite(balance)) {
    return Number.parseFloat(amountText) > balance;
  }
  const balanceText = plainDecimal(balance);
  const scale = Math.max(
    decimals,
    amountText.split(".")[1]?.length ?? 0,
    balanceText.split(".")[1]?.length ?? 0,
  );
  const units = (text: string) => {
    const [whole = "", fraction = ""] = text.split(".");
    return BigInt((whole || "0") + fraction.padEnd(scale, "0"));
  };
  return units(amountText) > units(balanceText);
}

export function formatAmount(
  value: number,
  maxFractionDigits = 6,
  roundDown = false,
) {
  if (!Number.isFinite(value) || value <= 0) return "0";
  const digits =
    maxFractionDigits === 0
      ? 0
      : value >= 1000
        ? Math.min(maxFractionDigits, 2)
        : value >= 1
          ? Math.min(maxFractionDigits, 4)
          : maxFractionDigits;
  if (roundDown) {
    value = Math.floor(value * 10 ** digits) / 10 ** digits;
  }
  const smallest = 10 ** -Math.max(0, digits);
  // Never let a positive amount round down to "0".
  if (value < smallest) {
    return digits > 0 ? `<0.${"0".repeat(digits - 1)}1` : "<1";
  }
  return value.toLocaleString("en-US", {
    maximumFractionDigits: Math.max(0, digits),
  });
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

export function compactNumber(value: number, roundDown = false) {
  if (!Number.isFinite(value) || value < 100000) return null;
  const opts: Intl.NumberFormatOptions & { roundingMode?: string } = {
    notation: "compact",
    maximumFractionDigits: 2,
  };
  if (roundDown) opts.roundingMode = "floor";
  return new Intl.NumberFormat("en-US", opts).format(value);
}

export function amountTextSize(value: string) {
  const len = value.length;
  if (len <= 12) return "text-4xl";
  if (len <= 15) return "text-3xl";
  return "text-2xl";
}
