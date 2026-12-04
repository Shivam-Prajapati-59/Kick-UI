/**
 * Demo content for the trading terminal.
 *
 * DEMO DATA to replace with your own API: holders, swaps, thesis posts,
 * liquidity, holder counts, `topTenPct` (top-10 holder percentage), the
 * `lists` tabs, and the trading account (cash, positions, orders). All of it
 * is seeded below and generated deterministically by `getTokenDetail`.
 *
 * REFERENCE DATA: `network`, `launched`, `website`, `twitter`, `contract` and
 * the `about` copy are static facts kept by hand. `supply` is the circulating
 * supply seed that `market.ts` refreshes from CoinGecko.
 *
 * MARKET DATA is real: the per-token `price`, `change24h`, `marketCap`,
 * `volume24h` and `image` values are server-render seeds that `market.ts`
 * replaces with CoinGecko and Hyperliquid perpetual data, and falls back to
 * when the network is unavailable.
 */

export type TokenListTab = "watchlist" | "trending" | "new" | "top";

export interface Token {
  id: string;
  coingeckoId: string;
  /** Hyperliquid perpetual market for prices and candles (`BTC`, `kPEPE`). */
  hyperliquidCoin: string;
  /** Units per Hyperliquid quote, e.g. 1,000 for `kPEPE`. @default 1 */
  hyperliquidScale?: number;
  symbol: string;
  name: string;
  image?: string;
  price: number;
  change24h: number;
  marketCap: number;
  volume24h: number;
  supply: number;
  liquidity: number;
  holders: number;
  network: string;
  launched: number;
  website: string;
  twitter: string;
  contract?: string;
  topTenPct: number;
  hue: number;
  lists: TokenListTab[];
  about: string;
}

export interface TimeframeStat {
  label: "5M" | "1H" | "4H" | "1D";
  change: number;
  buys: number;
  sells: number;
  buyVolume: number;
  sellVolume: number;
  buyers: number;
  sellers: number;
}

export interface Holder {
  id: string;
  name: string;
  hue: number;
  holdTime: string;
  amount: number;
  avgEntry: number;
  entryMarketCap: number;
  thesis?: { text: string; likes: number };
}

export interface Swap {
  id: string;
  side: "buy" | "sell";
  trader: string;
  hue: number;
  amount: number;
  price: number;
  ago: string;
}

export interface Thesis {
  id: string;
  author: string;
  hue: number;
  side: "bull" | "bear";
  text: string;
  likes: number;
  ago: string;
}

export interface TokenDetail {
  stats: TimeframeStat[];
  holders: Holder[];
  swaps: Swap[];
  theses: Thesis[];
}

export interface Position {
  id: string;
  tokenId: string;
  symbol: string;
  side: "buy" | "sell";
  amount: number;
  entry: number;
  usd: number;
  collateral: number;
}

export interface ClosedPosition extends Position {
  exit: number;
  realisedPnl: number;
}

export interface Fill {
  tokenId: string;
  symbol: string;
  side: "buy" | "sell";
  type: "market";
  usd: number;
  amount: number;
  price: number;
}

export const brand = { name: "Tradeline" };

// Demo content is a static snapshot; freeze the reference year so "years ago"
// copy is identical on the server and the client.
export const snapshotYear = 2026;

export function hash(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h = Math.imul(h ^ input.charCodeAt(i), 16777619);
  }
  return h >>> 0;
}

function token(input: Omit<Token, "id">): Token {
  return {
    ...input,
    id: input.symbol.toLowerCase(),
  };
}

// Seed prices and 24h figures are a CoinGecko snapshot: the live hooks in
// market.ts replace them, these keep the first server render real-looking.
export const tokens: Token[] = [
  token({
    coingeckoId: "bitcoin",
    hyperliquidCoin: "BTC",
    symbol: "BTC",
    name: "Bitcoin",
    image:
      "https://coin-images.coingecko.com/coins/images/1/large/bitcoin.png?1696501400",
    price: 60557,
    change24h: 2.72,
    marketCap: 1.2185e12,
    volume24h: 35.58e9,
    supply: 20_119_731,
    liquidity: 1.2e9,
    holders: 58_400_000,
    network: "Bitcoin",
    launched: 2009,
    website: "https://bitcoin.org",
    twitter: "bitcoin",
    topTenPct: 5.2,
    hue: 40,
    lists: ["watchlist", "top"],
    about:
      "The first decentralized cryptocurrency, launched in 2009 under the pseudonym Satoshi Nakamoto. It settles peer-to-peer payments on a proof-of-work blockchain with a fixed cap of 21 million coins.",
  }),
  token({
    coingeckoId: "ethereum",
    hyperliquidCoin: "ETH",
    symbol: "ETH",
    name: "Ethereum",
    image:
      "https://coin-images.coingecko.com/coins/images/279/large/ethereum.png?1696501628",
    price: 1699.07,
    change24h: 4.1,
    marketCap: 207.78e9,
    volume24h: 13.51e9,
    supply: 122_268_512,
    liquidity: 410e6,
    holders: 132_000_000,
    network: "Ethereum",
    launched: 2015,
    website: "https://www.ethereum.org/",
    twitter: "ethereum",
    topTenPct: 42,
    hue: 230,
    lists: ["watchlist", "top"],
    about:
      "A programmable proof-of-stake blockchain launched in 2015 that runs smart contracts and settles most of the on-chain applications built on it. Ether pays for execution and secures the network through staking.",
  }),
  token({
    coingeckoId: "solana",
    hyperliquidCoin: "SOL",
    symbol: "SOL",
    name: "Solana",
    image:
      "https://coin-images.coingecko.com/coins/images/4128/large/solana.png?1718769756",
    price: 73.14,
    change24h: 3.85,
    marketCap: 43.34e9,
    volume24h: 2.48e9,
    supply: 592_595_428,
    liquidity: 340e6,
    holders: 12_800_000,
    network: "Solana",
    launched: 2020,
    website: "https://solana.com/",
    twitter: "solana",
    topTenPct: 33,
    hue: 280,
    lists: ["watchlist", "trending", "top"],
    about:
      "A layer 1 blockchain launched in 2020 that processes transactions in parallel and orders them with a proof-of-history clock. Its native token pays fees and secures the network through staking.",
  }),
  token({
    coingeckoId: "binancecoin",
    hyperliquidCoin: "BNB",
    symbol: "BNB",
    name: "BNB",
    image:
      "https://coin-images.coingecko.com/coins/images/825/large/bnb-icon2_2x.png?1696501970",
    price: 561.23,
    change24h: 2.15,
    marketCap: 73.82e9,
    volume24h: 761e6,
    supply: 131_509_602,
    liquidity: 92e6,
    holders: 2_100_000,
    network: "BNB Chain",
    launched: 2017,
    website: "https://www.binance.com",
    twitter: "binance",
    topTenPct: 60,
    hue: 50,
    lists: ["watchlist", "top"],
    about:
      "The native asset of BNB Chain, an EVM-compatible network run by Binance. It pays transaction fees and is used across the exchange's ecosystem.",
  }),
  token({
    coingeckoId: "ripple",
    hyperliquidCoin: "XRP",
    symbol: "XRP",
    name: "XRP",
    image:
      "https://coin-images.coingecko.com/coins/images/44/large/xrp-symbol-white-128.png?1696501442",
    price: 0.95048,
    change24h: 2.2,
    marketCap: 60.38e9,
    volume24h: 1.39e9,
    supply: 63_516_606_953,
    liquidity: 110e6,
    holders: 6_400_000,
    network: "XRP Ledger",
    launched: 2012,
    website: "https://ripple.com/currency/",
    twitter: "Ripple",
    topTenPct: 40,
    hue: 210,
    lists: ["watchlist", "trending", "top"],
    about:
      "The native asset of the XRP Ledger, a payment blockchain launched in 2012. It is used to bridge and settle transfers between exchanges and financial institutions.",
  }),
  token({
    coingeckoId: "dogecoin",
    hyperliquidCoin: "DOGE",
    symbol: "DOGE",
    name: "Dogecoin",
    image:
      "https://coin-images.coingecko.com/coins/images/5/large/dogecoin.png?1696501409",
    price: 0.058978,
    change24h: 2.17,
    marketCap: 9.26e9,
    volume24h: 506e6,
    supply: 156_964_212_859,
    liquidity: 46e6,
    holders: 7_900_000,
    network: "Dogecoin",
    launched: 2013,
    website: "https://dogecoin.com",
    twitter: "dogecoin",
    topTenPct: 45,
    hue: 75,
    lists: ["watchlist", "trending"],
    about:
      "A proof-of-work cryptocurrency launched in 2013 as a joke fork of Litecoin. It has a fixed annual issuance and is used mainly for small payments and tipping.",
  }),
  token({
    coingeckoId: "cardano",
    hyperliquidCoin: "ADA",
    symbol: "ADA",
    name: "Cardano",
    image:
      "https://coin-images.coingecko.com/coins/images/975/large/cardano.png?1696502090",
    price: 0.150057,
    change24h: 5.37,
    marketCap: 5.64e9,
    volume24h: 249e6,
    supply: 37_591_229_825,
    liquidity: 28e6,
    holders: 4_500_000,
    network: "Cardano",
    launched: 2017,
    website: "https://cardano.org/",
    twitter: "Cardano_CF",
    topTenPct: 25,
    hue: 220,
    lists: ["trending"],
    about:
      "The native token of Cardano, a proof-of-stake blockchain launched in 2017. It is used for staking and fees on a network developed through peer-reviewed research.",
  }),
  token({
    coingeckoId: "avalanche-2",
    hyperliquidCoin: "AVAX",
    symbol: "AVAX",
    name: "Avalanche",
    image:
      "https://coin-images.coingecko.com/coins/images/12559/large/Avalanche_Circle_RedWhite_Trans.png?1696512369",
    price: 6.57,
    change24h: 3.91,
    marketCap: 2.94e9,
    volume24h: 161e6,
    supply: 446_798_977,
    liquidity: 19e6,
    holders: 1_700_000,
    network: "Avalanche",
    launched: 2020,
    website: "https://www.avax.network",
    twitter: "avax",
    topTenPct: 60,
    hue: 10,
    lists: ["trending"],
    about:
      "The native token of Avalanche, a proof-of-stake network launched in 2020. It secures the primary chain, pays fees and can be staked to validate the network's subnets.",
  }),
  token({
    coingeckoId: "chainlink",
    hyperliquidCoin: "LINK",
    symbol: "LINK",
    name: "Chainlink",
    image:
      "https://coin-images.coingecko.com/coins/images/877/large/Chainlink_Logo_500.png?1760023405",
    price: 9.16,
    change24h: 1.8,
    marketCap: 7.03e9,
    volume24h: 281e6,
    supply: 766_849_970,
    liquidity: 31e6,
    holders: 780_000,
    network: "Ethereum",
    launched: 2017,
    website: "https://chain.link/",
    twitter: "chainlink",
    contract: "0x514910771af9ca656af840dff83e8264ecf986ca",
    topTenPct: 45,
    hue: 240,
    lists: ["watchlist", "top"],
    about:
      "The token of Chainlink, a decentralized oracle network. Node operators are paid in LINK to deliver off-chain data and price feeds to smart contracts.",
  }),
  token({
    coingeckoId: "sui",
    hyperliquidCoin: "SUI",
    symbol: "SUI",
    name: "Sui",
    image:
      "https://coin-images.coingecko.com/coins/images/26375/large/sui-ocean-square.png?1727791290",
    price: 0.67607,
    change24h: 4.89,
    marketCap: 2.8e9,
    volume24h: 255e6,
    supply: 4_139_043_544,
    liquidity: 24e6,
    holders: 2_900_000,
    network: "Sui",
    launched: 2023,
    website: "https://sui.io/",
    twitter: "SuiNetwork",
    topTenPct: 55,
    hue: 200,
    lists: ["trending", "top"],
    about:
      "The native token of Sui, a layer 1 blockchain launched in 2023 that uses the Move language and an object-based data model. It pays fees and is staked to secure the network.",
  }),
  token({
    coingeckoId: "pepe",
    hyperliquidCoin: "kPEPE",
    hyperliquidScale: 1_000,
    symbol: "PEPE",
    name: "Pepe",
    image:
      "https://coin-images.coingecko.com/coins/images/29850/large/pepe-token.jpeg?1696528776",
    price: 0.00000357,
    change24h: 3.7,
    marketCap: 1.5e9,
    volume24h: 419e6,
    supply: 420_690_000_000_000,
    liquidity: 38e6,
    holders: 390_000,
    network: "Ethereum",
    launched: 2023,
    website: "https://www.pepe.vip/",
    twitter: "pepecoineth",
    contract: "0x6982508145454ce325ddbe47a25d4ec3d2311933",
    topTenPct: 40,
    hue: 140,
    lists: ["trending", "new"],
    about:
      "An Ethereum token launched in April 2023 and themed on the Pepe the Frog meme. It has a fixed supply and no attached product or roadmap.",
  }),
  token({
    coingeckoId: "dogwifcoin",
    hyperliquidCoin: "WIF",
    symbol: "WIF",
    name: "dogwifhat",
    image:
      "https://coin-images.coingecko.com/coins/images/33566/large/dogwifhat.jpg?1702499428",
    price: 0.137897,
    change24h: 1.11,
    marketCap: 138e6,
    volume24h: 29.7e6,
    supply: 998_926_392,
    liquidity: 4.2e6,
    holders: 148_000,
    network: "Solana",
    launched: 2023,
    website: "https://dogwifcoin.org",
    twitter: "dogwifcoin",
    contract: "EKpQGSJtjMFqKZ9KQanSqYXRcF8fBopzLHYxdM65zcjm",
    topTenPct: 35,
    hue: 300,
    lists: ["new", "trending"],
    about:
      "A Solana token launched in late 2023 around the dog-with-a-hat meme. It has a fixed supply and no utility beyond trading.",
  }),
  token({
    coingeckoId: "bonk",
    hyperliquidCoin: "kBONK",
    hyperliquidScale: 1_000,
    symbol: "BONK",
    name: "Bonk",
    image:
      "https://coin-images.coingecko.com/coins/images/28600/large/bonk.jpg?1696527587",
    price: 0.00000216,
    change24h: 5.24,
    marketCap: 190e6,
    volume24h: 20.6e6,
    supply: 87_994_264_489_674,
    liquidity: 2.9e6,
    holders: 210_000,
    network: "Solana",
    launched: 2022,
    website: "https://www.bonkcoin.com/",
    twitter: "bonk_inu",
    contract: "DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263",
    topTenPct: 30,
    hue: 25,
    lists: ["new"],
    about:
      "A Solana meme token airdropped to the ecosystem in December 2022. It is used for community rewards and trades against SOL on Solana venues.",
  }),
  token({
    coingeckoId: "shiba-inu",
    hyperliquidCoin: "kSHIB",
    hyperliquidScale: 1_000,
    symbol: "SHIB",
    name: "Shiba Inu",
    image:
      "https://coin-images.coingecko.com/coins/images/11939/large/shiba.png?1696511800",
    price: 0.00000372,
    change24h: 2.69,
    marketCap: 2.19e9,
    volume24h: 50.2e6,
    supply: 589_237_927_414_694,
    liquidity: 6.1e6,
    holders: 1_400_000,
    network: "Ethereum",
    launched: 2020,
    website: "https://shibatoken.com/",
    twitter: "shibarium_",
    contract: "0x95ad61b0a150d79219dcf64e1e6cc01f0b64c4ce",
    topTenPct: 45,
    hue: 20,
    lists: ["new", "watchlist"],
    about:
      "An Ethereum token launched in 2020 that references the Shiba Inu dog meme. Its ecosystem includes the ShibaSwap exchange and the LEASH and BONE tokens.",
  }),
];

export const startingCash = 2500;

export const presets = [10, 100, 500, 1000];

export const feeRate = 0.0005;

/* ------------------------------------------------------------------ */
/*  Token detail                                                      */
/* ------------------------------------------------------------------ */

const HOLDER_NAMES = [
  "bitcruncher",
  "0xMoss",
  "satsuma",
  "green candle",
  "perp warlord",
  "quiet whale",
  "tape reader",
  "candlekeeper",
];

const HOLD_TIMES = [
  "1d 20h avg. hold",
  "12h 37m avg. hold",
  "No hold time",
  "4d 02h avg. hold",
  "6h 11m avg. hold",
  "19d avg. hold",
];

const THESIS_TEXTS = [
  "Distribution looks clean above the 4H range high. Adding on the retest, not the candle.",
  "Thin book on the ask side. A market buy of size clears three levels, so I am bidding, not chasing.",
  "The wallet cluster that bought the low has not sold a single token. That is the whole trade.",
  "Volume is fading while price holds. Either a quiet accumulation or a slow bleed, and the funding says accumulation.",
  "This is a chart with no reason to be up today. Taking the other side with a tight stop.",
  "Every holder from launch is still in profit. That is usually where the first real test shows up.",
];

const TRADER_NAMES = [
  "tapefiend",
  "0xLint",
  "solsniper",
  "mochi",
  "green candle",
  "blockrunner",
  "notafund",
  "pixel",
  "lowtimeframe",
  "sardine",
];

const SWAP_AGES = [
  "4s",
  "11s",
  "28s",
  "52s",
  "1m",
  "2m",
  "3m",
  "6m",
  "9m",
  "14m",
];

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

const round = (value: number, digits = 2) => Number(value.toFixed(digits));

interface CachedDetail {
  inputs: Pick<Token, "price" | "marketCap" | "volume24h" | "change24h">;
  detail: TokenDetail;
}

const detailCache = new Map<string, CachedDetail>();

export function getTokenDetail(token: Token): TokenDetail {
  const inputs = {
    price: token.price,
    marketCap: token.marketCap,
    volume24h: token.volume24h,
    change24h: token.change24h,
  };
  const cached = detailCache.get(token.id);
  if (
    cached &&
    cached.inputs.price === inputs.price &&
    cached.inputs.marketCap === inputs.marketCap &&
    cached.inputs.volume24h === inputs.volume24h &&
    cached.inputs.change24h === inputs.change24h
  ) {
    return cached.detail;
  }

  const rng = createRng(hash(token.id));
  const price = token.price;

  const labels = ["5M", "1H", "4H", "1D"] as const;
  const breadth = [0.08, 0.24, 0.55, 1];
  const volumeShare = [0.006, 0.048, 0.21, 1];
  const stats: TimeframeStat[] = labels.map((label, index) => {
    const drift = token.change24h * breadth[index];
    const change = round(drift + (rng() - 0.5) * (index === 3 ? 0.2 : 0.6));
    const buyers = Math.round(90 + rng() * 280);
    const sellers = Math.round(90 + rng() * 280 * (change >= 0 ? 0.9 : 1.15));
    const volume = token.volume24h * volumeShare[index];
    const buyShare = 0.45 + rng() * 0.2 + (change >= 0 ? 0.04 : -0.04);
    const buyVolume = volume * buyShare;
    const buys = Math.round(40 + rng() * 320);
    const sells = Math.round(buys * (0.7 + rng() * 0.75));
    return {
      label,
      change,
      buys,
      sells,
      buyVolume: round(buyVolume),
      sellVolume: round(volume - buyVolume),
      buyers,
      sellers,
    };
  });

  const holders: Holder[] = Array.from({ length: 6 }, (_, index) => {
    const pnlPct = round((rng() - 0.42) * 160);
    const valueUsd = round(18_000 + rng() * 380_000);
    const entryDivisor = Math.max(0.02, 1 + pnlPct / 100);
    const hasThesis = rng() > 0.45;
    return {
      id: `${token.id}-holder-${index}`,
      name: HOLDER_NAMES[Math.floor(rng() * HOLDER_NAMES.length)],
      hue: Math.floor(rng() * 360),
      holdTime: HOLD_TIMES[index % HOLD_TIMES.length],
      amount: round(valueUsd / price, 4),
      avgEntry: round(price / entryDivisor, 8),
      entryMarketCap: round(token.marketCap / entryDivisor),
      thesis: hasThesis
        ? {
            text: THESIS_TEXTS[Math.floor(rng() * THESIS_TEXTS.length)],
            likes: Math.floor(rng() * 42),
          }
        : undefined,
    };
  });

  const swaps: Swap[] = Array.from({ length: 10 }, (_, index) => {
    const side: Swap["side"] = rng() > 0.46 ? "buy" : "sell";
    const valueUsd = round(120 + rng() * 24_000);
    return {
      id: `${token.id}-swap-${index}`,
      side,
      trader: TRADER_NAMES[Math.floor(rng() * TRADER_NAMES.length)],
      hue: Math.floor(rng() * 360),
      amount: round(valueUsd / price, 4),
      price: round(price * (1 + (rng() - 0.5) * 0.008), 8),
      ago: SWAP_AGES[index % SWAP_AGES.length],
    };
  });

  const theses: Thesis[] = Array.from({ length: 4 }, (_, index) => ({
    id: `${token.id}-thesis-${index}`,
    author: TRADER_NAMES[Math.floor(rng() * TRADER_NAMES.length)],
    hue: Math.floor(rng() * 360),
    side: rng() > 0.34 ? "bull" : "bear",
    text: THESIS_TEXTS[Math.floor(rng() * THESIS_TEXTS.length)],
    likes: Math.floor(rng() * 120) + 3,
    ago: `${Math.floor(rng() * 50) + 2}m`,
  }));

  const detail: TokenDetail = { stats, holders, swaps, theses };
  detailCache.set(token.id, { inputs, detail });
  return detail;
}
