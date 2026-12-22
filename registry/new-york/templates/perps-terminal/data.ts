/**
 * Seeds and market constants for the perps terminal.
 *
 * The prices below are a real Hyperliquid snapshot kept by hand. `market.ts`
 * replaces them with live REST and WebSocket data; they render on the server
 * and stay on screen whenever the public API is unreachable. The order book,
 * trades and candles are generated deterministically per coin from these
 * seeds, so a simulated session always looks the same.
 */

export const brand = { name: "Kick Perps" };

// Footer links: add your own pages (Docs, Support, Terms, Privacy Policy).
// Empty until the installer configures real destinations; no placeholder "#".
export const footerLinks: { label: string; href: string }[] = [];

// Static snapshot time: the seed book, trades and candles must render the same
// on the server and the client, so they must not read the clock.
const SEED_TIME = Date.UTC(2026, 0, 1);

export const defaultCoin = "BTC";

export const intervals = [
  { id: "1m", label: "1m" },
  { id: "5m", label: "5m" },
  { id: "15m", label: "15m" },
  { id: "1h", label: "1h" },
  { id: "4h", label: "4h" },
  { id: "1d", label: "1d" },
];

export const intervalSeconds: Record<string, number> = {
  "1m": 60,
  "5m": 300,
  "15m": 900,
  "1h": 3600,
  "4h": 14400,
  "1d": 86400,
};

export const UP_COLOR = "#21c95e";
export const DOWN_COLOR = "#ff622e";
export const VOLUME_UP = "rgba(33, 201, 94, 0.45)";
export const VOLUME_DOWN = "rgba(255, 98, 46, 0.45)";

export interface MarketSeed {
  /** Full Hyperliquid id, e.g. `BTC`, `xyz:TSLA` or `@1`. */
  coin: string;
  /** `perp` follows a futures curve; `spot` holds the underlying. */
  kind: "perp" | "spot";
  /** HIP-3 dex that lists the market; null for main perps and spot. */
  dex: string | null;
  /** Display ticker without the dex prefix, e.g. `BTC`, `TSLA`, `PURR/USDC`. */
  name: string;
  quote: string;
  szDecimals: number;
  maxLeverage: number;
  markPx: number;
  oraclePx: number;
  midPx: number;
  prevDayPx: number;
  /** Percent, e.g. `-2.43`. */
  change24h: number;
  /** USD notional traded in the last 24h. */
  volume24h: number;
  /** Open interest in coin units. */
  openInterest: number;
  openInterestUsd: number;
  /** Hourly funding rate as a fraction, e.g. `0.0000125`. */
  funding: number;
}

const seedRows: Omit<MarketSeed, "kind" | "dex" | "name" | "quote">[] = [
  {
    coin: "BTC",
    szDecimals: 5,
    maxLeverage: 40,
    markPx: 59584,
    oraclePx: 59603,
    midPx: 59584,
    prevDayPx: 61069,
    change24h: -2.43,
    volume24h: 3_870_838_385,
    openInterest: 34_908.03,
    openInterestUsd: 2_079_500_000,
    funding: 0.0000125,
  },
  {
    coin: "ETH",
    szDecimals: 4,
    maxLeverage: 25,
    markPx: 1664.5,
    oraclePx: 1665.42,
    midPx: 1664.5,
    prevDayPx: 1705.5,
    change24h: -2.4,
    volume24h: 811_548_525,
    openInterest: 633_053.33,
    openInterestUsd: 1_053_800_000,
    funding: -0.0000011064,
  },
  {
    coin: "HYPE",
    szDecimals: 2,
    maxLeverage: 10,
    markPx: 66.149,
    oraclePx: 66.1905,
    midPx: 66.149,
    prevDayPx: 69.682,
    change24h: -5.07,
    volume24h: 446_419_523,
    openInterest: 18_960_631.28,
    openInterestUsd: 1_254_300_000,
    funding: 0.0000125,
  },
  {
    coin: "SOL",
    szDecimals: 2,
    maxLeverage: 20,
    markPx: 72.332,
    oraclePx: 72.365,
    midPx: 72.332,
    prevDayPx: 73.307,
    change24h: -1.33,
    volume24h: 110_106_759,
    openInterest: 3_879_689.86,
    openInterestUsd: 280_700_000,
    funding: 0.0000114927,
  },
  {
    coin: "XRP",
    szDecimals: 0,
    maxLeverage: 20,
    markPx: 0.93794,
    oraclePx: 0.93845,
    midPx: 0.93794,
    prevDayPx: 0.95727,
    change24h: -2.02,
    volume24h: 19_313_408,
    openInterest: 60_540_128,
    openInterestUsd: 56_770_000,
    funding: -0.0000032462,
  },
  {
    coin: "kPEPE",
    szDecimals: 0,
    maxLeverage: 10,
    markPx: 0.003427,
    oraclePx: 0.003432,
    midPx: 0.003427,
    prevDayPx: 0.003662,
    change24h: -6.42,
    volume24h: 9_019_465,
    openInterest: 4_339_562_630,
    openInterestUsd: 14_870_000,
    funding: -0.0000795437,
  },
  {
    coin: "DOGE",
    szDecimals: 0,
    maxLeverage: 10,
    markPx: 0.058959,
    oraclePx: 0.058995,
    midPx: 0.058959,
    prevDayPx: 0.059039,
    change24h: -0.14,
    volume24h: 5_988_678,
    openInterest: 413_861_422,
    openInterestUsd: 24_400_000,
    funding: -0.0000031343,
  },
  {
    coin: "SUI",
    szDecimals: 1,
    maxLeverage: 10,
    markPx: 0.66677,
    oraclePx: 0.66725,
    midPx: 0.66677,
    prevDayPx: 0.68281,
    change24h: -2.35,
    volume24h: 5_335_656,
    openInterest: 26_137_912,
    openInterestUsd: 17_430_000,
    funding: -0.0000147052,
  },
  {
    coin: "BNB",
    szDecimals: 3,
    maxLeverage: 10,
    markPx: 563.93,
    oraclePx: 564.235,
    midPx: 563.93,
    prevDayPx: 564.61,
    change24h: -0.12,
    volume24h: 4_504_769,
    openInterest: 37_417.75,
    openInterestUsd: 21_100_000,
    funding: 0.0000000937,
  },
  {
    coin: "LINK",
    szDecimals: 1,
    maxLeverage: 10,
    markPx: 8.9085,
    oraclePx: 8.91459,
    midPx: 8.9085,
    prevDayPx: 9.3202,
    change24h: -4.42,
    volume24h: 7_484_572,
    openInterest: 3_503_247,
    openInterestUsd: 31_210_000,
    funding: 0.000004234,
  },
  {
    coin: "AVAX",
    szDecimals: 2,
    maxLeverage: 10,
    markPx: 6.4621,
    oraclePx: 6.4675,
    midPx: 6.4621,
    prevDayPx: 6.6428,
    change24h: -2.72,
    volume24h: 1_685_274,
    openInterest: 1_790_109,
    openInterestUsd: 11_570_000,
    funding: -0.0000107567,
  },
  {
    coin: "WIF",
    szDecimals: 0,
    maxLeverage: 5,
    markPx: 0.13574,
    oraclePx: 0.1359,
    midPx: 0.13574,
    prevDayPx: 0.13929,
    change24h: -2.55,
    volume24h: 410_434,
    openInterest: 14_728_382,
    openInterestUsd: 2_000_000,
    funding: 0.0000020949,
  },
];

export const seedMarkets: MarketSeed[] = seedRows.map((market) => ({
  kind: "perp",
  dex: null,
  name: market.coin,
  quote: "USDC",
  ...market,
}));

export interface BookLevel {
  px: number;
  sz: number;
  n: number;
}

export interface Trade {
  id: string;
  side: "buy" | "sell";
  px: number;
  sz: number;
  time: number;
}

export interface SeedCandle {
  time: number;
  open: number;
  high: number;
  low: number;
  close: number;
}

export interface SeedVolume {
  time: number;
  value: number;
  color: string;
}

export function hash(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h = Math.imul(h ^ input.charCodeAt(i), 16777619);
  }
  return h >>> 0;
}

export function createRng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** False for markets `seedMarket` only has generic values for. */
export function hasSeed(coin: string) {
  return seedMarkets.some((market) => market.coin === coin);
}

export function seedMarket(coin: string): MarketSeed {
  return (
    seedMarkets.find((market) => market.coin === coin) ?? {
      coin,
      kind: "perp",
      dex: null,
      name: coin,
      quote: "USDC",
      szDecimals: 2,
      maxLeverage: 1,
      markPx: 1,
      oraclePx: 1,
      midPx: 1,
      prevDayPx: 1,
      change24h: 0,
      volume24h: 0,
      openInterest: 0,
      openInterestUsd: 0,
      funding: 0,
    }
  );
}

const roundPrice = (value: number) =>
  value >= 1000
    ? Number(value.toFixed(1))
    : value >= 1
      ? Number(value.toFixed(3))
      : Number(value.toPrecision(5));

export function createSeedBook(
  coin: string,
  price: number,
  szDecimals: number,
): { bids: BookLevel[]; asks: BookLevel[]; time: number } {
  const rng = createRng(hash(`${coin}:book`));
  // The smallest step `roundPrice` keeps. Each level moves at least 0.7 tick,
  // so a tick of 1.5 increments never rounds two levels onto one price.
  const increment =
    price >= 1000
      ? 0.1
      : price >= 1
        ? 0.001
        : 10 ** (Math.floor(Math.log10(price)) - 4);
  const tick = Math.max(price * 0.00012, increment * 1.5);
  const sizeScale = Math.max(1, 50 / price);
  const ladder = (side: 1 | -1): BookLevel[] => {
    let distance = 0;
    return Array.from({ length: 12 }, () => {
      distance += tick * (0.7 + rng() * 0.6);
      return {
        px: roundPrice(price + side * distance),
        sz: Number(((0.05 + rng() * 2) * sizeScale).toFixed(szDecimals)),
        n: 1 + Math.floor(rng() * 8),
      };
    });
  };
  return { bids: ladder(-1), asks: ladder(1), time: SEED_TIME };
}

export function createSeedTrades(coin: string, price: number): Trade[] {
  const rng = createRng(hash(`${coin}:trades`));
  const now = SEED_TIME;
  const szDecimals = seedMarket(coin).szDecimals;
  const sizeScale = Math.max(1, 50 / price);
  return Array.from({ length: 40 }, (_, index) => ({
    id: `seed-${coin}-${index}`,
    side: rng() > 0.48 ? "buy" : "sell",
    px: roundPrice(price * (1 + (rng() - 0.5) * 0.0012)),
    sz: Number(((0.01 + rng() * 0.9) * sizeScale).toFixed(szDecimals)),
    time: now - index * 1_700,
  }));
}

const VOLATILITY: Record<string, number> = {
  "1m": 0.0035,
  "5m": 0.006,
  "15m": 0.009,
  "1h": 0.014,
  "4h": 0.02,
  "1d": 0.035,
};

export function createSeedCandles(
  coin: string,
  interval: string,
  price: number,
  volume24h: number,
): { candles: SeedCandle[]; volumes: SeedVolume[] } {
  // Own properties only: an inherited key like `constructor` is not a configured
  // interval and falls back to the same defaults as an unknown interval.
  const seconds = Object.hasOwn(intervalSeconds, interval)
    ? intervalSeconds[interval]
    : 900;
  const volatility = Object.hasOwn(VOLATILITY, interval)
    ? VOLATILITY[interval]
    : 0.012;
  const rng = createRng(hash(`${coin}:${interval}`));
  const count = 300;
  const end = Math.floor(SEED_TIME / 1000 / seconds) * seconds;
  // volume24h is USD notional; candle volumes are base-asset units, so
  // convert with the relevant price before spreading across `count` bars.
  const baseVolume = volume24h / (price > 0 ? price : 1);
  const barVolume = (baseVolume / count) * 0.35;

  const closes: number[] = [];
  let level = 1;
  for (let i = 0; i < count; i++) {
    level *= 1 + (rng() - 0.495) * volatility * 1.8;
    closes.push(level);
  }
  const scale = price / closes[count - 1];

  const candles: SeedCandle[] = [];
  const volumes: SeedVolume[] = [];
  for (let i = 0; i < count; i++) {
    const close = closes[i] * scale;
    const open =
      i === 0
        ? close * (1 - (rng() - 0.5) * volatility)
        : closes[i - 1] * scale;
    const high = Math.max(open, close) * (1 + rng() * volatility * 0.7);
    const low = Math.min(open, close) * (1 - rng() * volatility * 0.7);
    const time = end - (count - 1 - i) * seconds;
    candles.push({ time, open, high, low, close });
    volumes.push({
      time,
      value: Math.round(barVolume * (0.25 + rng() * 1.75)),
      color: close >= open ? VOLUME_UP : VOLUME_DOWN,
    });
  }

  return { candles, volumes };
}
