"use client";

/**
 * Live market data for the terminal, behind one `MarketDataSource`.
 *
 * The default source is keyless and works from the browser in every region:
 * - live prices: Hyperliquid `allMids` WebSocket (perpetual mid prices, a
 *   proxy for spot)
 * - candles: Hyperliquid perpetual `candleSnapshot`, refreshed, with the last
 *   bar following the live price
 * - market cap, volume, 24h change and logos: CoinGecko `/coins/markets`
 *
 * Pass your own source to `<TradingTerminal dataSource={...} />` to use a DEX
 * feed or your backend. Every hook fails soft: on an error the seeded values
 * in data.ts keep rendering and the request is retried with backoff.
 */

import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import type { CandlestickData, UTCTimestamp } from "lightweight-charts";
import type { Token } from "./data";

export type FeedStatus = "live" | "connecting" | "simulated";

export const UP_COLOR = "#21c95e";
export const DOWN_COLOR = "#ff622e";
export const VOLUME_UP = "rgba(33, 201, 94, 0.45)";
export const VOLUME_DOWN = "rgba(255, 98, 46, 0.45)";

/** Stats the source doesn't know stay unset, so the seeds keep showing. */
export interface MarketQuote {
  price: number;
  change24h?: number;
  marketCap?: number;
  volume24h?: number;
  supply?: number;
  image?: string;
}

/** A streamed price and when it arrived (ms since the epoch). */
export interface LiveQuote {
  price: number;
  at: number;
}

/** A raw price, or one already stamped with its arrival time. */
export type PriceUpdate = number | LiveQuote;

/** Quotes by token id, so `useCandles` can tell a live price from a seed. */
export const LiveQuotesContext = createContext<Record<string, LiveQuote>>({});

export type Candle = CandlestickData<UTCTimestamp>;

export interface VolumePoint {
  time: UTCTimestamp;
  value: number;
  color: string;
}

export interface CandleHistory {
  candles: Candle[];
  volumes: VolumePoint[];
  /** Source snapshot time in milliseconds since epoch, when available. */
  snapshotAt?: number;
}

/**
 * Where the terminal's market data comes from. Define it once, outside a
 * component: the terminal reads it when it mounts, so give the terminal a new
 * `key` to switch sources.
 */
export interface MarketDataSource {
  /**
   * Streams live prices keyed by token id; report feed health through
   * `onStatus`. Returns a cleanup that closes the stream.
   */
  subscribePrices(
    tokens: Token[],
    onPrices: (prices: Record<string, PriceUpdate>) => void,
    onStatus: (status: FeedStatus) => void,
  ): () => void;
  /**
   * Chart history for a timeframe (`1m`, `5m`, `15m`, `1h`, `4h`, `1D`),
   * oldest first. Throw to fall back to the seeded chart.
   */
  fetchCandles(
    token: Token,
    timeframe: string,
    signal: AbortSignal,
  ): Promise<CandleHistory>;
  /** Market cap, volume, 24h change, supply and logo per token id. Optional. */
  fetchMarkets?(
    tokens: Token[],
    signal: AbortSignal,
  ): Promise<Record<string, MarketQuote>>;
}

/* ------------------------------------------------------------------ */
/*  Default source: Hyperliquid + CoinGecko                           */
/* ------------------------------------------------------------------ */

const HYPERLIQUID_WS_URL = "wss://api.hyperliquid.xyz/ws";
const HYPERLIQUID_INFO_URL = "https://api.hyperliquid.xyz/info";
const COINGECKO_MARKETS_URL = "https://api.coingecko.com/api/v3/coins/markets";
const PRICE_FLUSH_MS = 1_000;
const REQUEST_TIMEOUT_MS = 10_000;
const CANDLE_LIMIT = 200;

// The chart's timeframe ids, in seconds and as Hyperliquid interval codes.
const TIMEFRAMES: Record<string, { seconds: number; code: string }> = {
  "1m": { seconds: 60, code: "1m" },
  "5m": { seconds: 300, code: "5m" },
  "15m": { seconds: 900, code: "15m" },
  "1h": { seconds: 3_600, code: "1h" },
  "4h": { seconds: 14_400, code: "4h" },
  "1D": { seconds: 86_400, code: "1d" },
};

interface HyperliquidCandle {
  t: number;
  o: string;
  h: string;
  l: string;
  c: string;
  v: string;
}

interface CoinGeckoCoin {
  id: string;
  current_price: number | null;
  price_change_percentage_24h: number | null;
  market_cap: number | null;
  total_volume: number | null;
  circulating_supply: number | null;
  image: string | null;
}

function subscribeHyperliquidPrices(
  tokens: Token[],
  onPrices: (prices: Record<string, PriceUpdate>) => void,
  onStatus: (status: FeedStatus) => void,
): () => void {
  const listed = tokens.filter((token) => token.hyperliquidCoin);
  if (listed.length === 0) {
    onStatus("simulated");
    return () => {};
  }
  const tokensByCoin = new Map(
    listed.map((token) => [token.hyperliquidCoin, token]),
  );
  const pending: Record<string, LiveQuote> = {};
  let socket: WebSocket | null = null;
  let retry: ReturnType<typeof setTimeout> | null = null;
  let attempt = 0;
  let stopped = false;

  // Mids arrive several times a second; React hears about it once.
  const flushPending = () => {
    const entries = Object.entries(pending);
    if (entries.length === 0) return;
    for (const [id] of entries) delete pending[id];
    onPrices(Object.fromEntries(entries));
  };
  const flush = setInterval(flushPending, PRICE_FLUSH_MS);

  const close = () => {
    if (!socket) return;
    for (const id of Object.keys(pending)) delete pending[id];
    socket.onopen = null;
    socket.onmessage = null;
    socket.onclose = null;
    socket.onerror = null;
    socket.close();
    socket = null;
  };

  const connect = () => {
    if (stopped || document.hidden || socket) return;
    socket = new WebSocket(HYPERLIQUID_WS_URL);
    let quoted = false;
    socket.onopen = () => {
      socket?.send(
        JSON.stringify({
          method: "subscribe",
          subscription: { type: "allMids" },
        }),
      );
    };
    socket.onmessage = (event) => {
      let mapped = false;
      try {
        const message = JSON.parse(event.data as string) as {
          channel?: string;
          data?: { mids?: Record<string, string> };
        };
        if (message.channel !== "allMids" || !message.data?.mids) return;
        for (const [coin, raw] of Object.entries(message.data.mids)) {
          const token = tokensByCoin.get(coin);
          const mid = Number(raw);
          if (!token || !(mid > 0)) continue;
          // `kPEPE`-style markets quote 1,000 units: scale back to one token.
          // Stamp each mid when it arrives, not when the batch is flushed.
          pending[token.id] = {
            price: mid / (token.hyperliquidScale ?? 1),
            at: Date.now(),
          };
          mapped = true;
        }
      } catch {
        // Ignore a malformed frame; the socket stays open.
      }
      if (!mapped || quoted) return;
      // The feed is healthy once a quote lands, not when the socket opens.
      quoted = true;
      attempt = 0;
      flushPending();
      onStatus("live");
    };
    socket.onclose = () => {
      socket = null;
      for (const id of Object.keys(pending)) delete pending[id];
      if (stopped) return;
      attempt += 1;
      onStatus(attempt > 2 ? "simulated" : "connecting");
      if (retry) clearTimeout(retry);
      retry = setTimeout(connect, Math.min(1_000 * 2 ** attempt, 30_000));
    };
    socket.onerror = () => socket?.close();
  };

  const onVisibility = () => {
    if (document.hidden) {
      if (retry) clearTimeout(retry);
      close();
    } else {
      attempt = 0;
      if (!socket) onStatus("connecting");
      connect();
    }
  };

  connect();
  document.addEventListener("visibilitychange", onVisibility);
  return () => {
    stopped = true;
    clearInterval(flush);
    if (retry) clearTimeout(retry);
    close();
    document.removeEventListener("visibilitychange", onVisibility);
  };
}

async function fetchHyperliquidCandles(
  token: Token,
  timeframe: string,
  signal: AbortSignal,
): Promise<CandleHistory> {
  const frame = TIMEFRAMES[timeframe] ?? TIMEFRAMES["15m"];
  if (!token.hyperliquidCoin)
    throw new Error(`no Hyperliquid market for ${token.id}`);
  const endTime = Date.now();
  const response = await fetch(HYPERLIQUID_INFO_URL, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      type: "candleSnapshot",
      req: {
        coin: token.hyperliquidCoin,
        interval: frame.code,
        startTime: endTime - frame.seconds * 1000 * CANDLE_LIMIT,
        endTime,
      },
    }),
    signal,
  });
  if (!response.ok) throw new Error(`candles ${response.status}`);
  const rows = (await response.json()) as HyperliquidCandle[];
  // `kPEPE`-style markets quote 1,000 units: scale back to one token.
  const scale = token.hyperliquidScale ?? 1;
  const candles: Candle[] = [];
  const volumes: VolumePoint[] = [];
  for (const row of rows) {
    const open = Number(row.o) / scale;
    const close = Number(row.c) / scale;
    if (!Number.isFinite(open) || !Number.isFinite(close)) continue;
    const time = Math.floor(row.t / 1000) as UTCTimestamp;
    candles.push({
      time,
      open,
      high: Number(row.h) / scale,
      low: Number(row.l) / scale,
      close,
    });
    volumes.push({
      time,
      value: Number(row.v) * scale,
      color: close >= open ? VOLUME_UP : VOLUME_DOWN,
    });
  }
  if (candles.length === 0) throw new Error("empty candles");
  return { candles, volumes, snapshotAt: endTime };
}

async function fetchCoinGeckoMarkets(
  tokens: Token[],
  signal: AbortSignal,
): Promise<Record<string, MarketQuote>> {
  const ids = tokens
    .map((token) => token.coingeckoId)
    .filter(Boolean)
    .join(",");
  if (!ids) return {};
  const tokenByCoinId = new Map(tokens.map((t) => [t.coingeckoId, t.id]));
  const response = await fetch(
    `${COINGECKO_MARKETS_URL}?vs_currency=usd&ids=${ids}&price_change_percentage=24h`,
    { signal },
  );
  if (!response.ok) throw new Error(`markets ${response.status}`);
  const coins = (await response.json()) as CoinGeckoCoin[];
  const next: Record<string, MarketQuote> = {};
  for (const coin of coins) {
    const id = tokenByCoinId.get(coin.id);
    if (!id || typeof coin.current_price !== "number") continue;
    next[id] = {
      price: coin.current_price,
      change24h: coin.price_change_percentage_24h ?? undefined,
      marketCap: coin.market_cap ?? undefined,
      volume24h: coin.total_volume ?? undefined,
      supply: coin.circulating_supply ?? undefined,
      image: coin.image ?? undefined,
    };
  }
  return next;
}

/** Hyperliquid perpetual prices and candles, CoinGecko market stats. */
export const defaultDataSource: MarketDataSource = {
  subscribePrices: subscribeHyperliquidPrices,
  fetchCandles: fetchHyperliquidCandles,
  fetchMarkets: fetchCoinGeckoMarkets,
};

/* ------------------------------------------------------------------ */
/*  Hooks                                                             */
/* ------------------------------------------------------------------ */

const MARKET_POLL_MS = 60_000;

/**
 * Runs one request with a deadline. Expiry aborts it and rejects, so it takes
 * the retry path; aborting `cancel` only stops the request.
 */
async function withDeadline<T>(
  cancel: AbortSignal,
  run: (signal: AbortSignal) => Promise<T>,
): Promise<T> {
  const request = new AbortController();
  const abort = () => request.abort();
  cancel.addEventListener("abort", abort);
  let timer: ReturnType<typeof setTimeout> | undefined;
  const deadline = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      reject(new Error("request timed out"));
      abort();
    }, REQUEST_TIMEOUT_MS);
  });
  try {
    // The race also covers a source that ignores its signal.
    return await Promise.race([run(request.signal), deadline]);
  } finally {
    clearTimeout(timer);
    cancel.removeEventListener("abort", abort);
  }
}

/** Market stats, refreshed every 60s. Empty until the first response. */
export function useMarkets(
  tokens: Token[],
  source: MarketDataSource,
): Record<string, MarketQuote> {
  const [markets, setMarkets] = useState<Record<string, MarketQuote>>({});

  useEffect(() => {
    const fetchMarkets = source.fetchMarkets?.bind(source);
    if (!fetchMarkets) return;
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | null = null;
    let controller: AbortController | null = null;
    let attempt = 0;

    const schedule = (delay: number) => {
      if (cancelled) return;
      if (timer) clearTimeout(timer);
      timer = setTimeout(load, delay);
    };

    async function load() {
      if (cancelled) return;
      if (document.hidden) {
        schedule(MARKET_POLL_MS);
        return;
      }
      const request = new AbortController();
      controller = request;
      try {
        const next = await withDeadline(request.signal, (signal) =>
          fetchMarkets!(tokens, signal),
        );
        if (cancelled || request.signal.aborted) return;
        if (Object.keys(next).length > 0) {
          setMarkets((current) => ({ ...current, ...next }));
        }
        attempt = 0;
        schedule(MARKET_POLL_MS);
      } catch {
        if (cancelled || request.signal.aborted) return;
        attempt += 1;
        schedule(Math.min(5_000 * 2 ** attempt, MARKET_POLL_MS));
      }
    }

    const onVisibility = () => {
      if (document.hidden) {
        if (timer) clearTimeout(timer);
        timer = null;
        controller?.abort();
      } else {
        schedule(0);
      }
    };

    load();
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      cancelled = true;
      if (timer) clearTimeout(timer);
      controller?.abort();
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [tokens, source]);

  return markets;
}

/**
 * Live prices for every listed token, flushed to React about once a second.
 * Empty while the feed is simulated, so callers fall back to `token.price`.
 */
export function useLivePrices(
  tokens: Token[],
  source: MarketDataSource,
): {
  prices: Record<string, number>;
  quotes: Record<string, LiveQuote>;
  status: FeedStatus;
} {
  const [quotes, setQuotes] = useState<Record<string, LiveQuote>>({});
  const [status, setStatus] = useState<FeedStatus>("connecting");

  useEffect(() => {
    let active = true;
    try {
      const unsubscribe = source.subscribePrices(
        tokens,
        (next) => {
          const at = Date.now();
          setQuotes((current) => {
            const updates: Record<string, LiveQuote> = {};
            for (const [id, update] of Object.entries(next)) {
              const quote =
                typeof update === "number" ? { price: update, at } : update;
              if (Number.isFinite(quote.price) && quote.price > 0)
                updates[id] = quote;
              else if (current[id]) updates[id] = current[id];
            }
            return { ...current, ...updates };
          });
        },
        (next) => {
          // Quotes from a disconnected stream are no longer current.
          if (next !== "live") setQuotes({});
          setStatus(next);
        },
      );
      return () => {
        active = false;
        unsubscribe();
      };
    } catch {
      queueMicrotask(() => {
        if (!active) return;
        setQuotes({});
        setStatus("simulated");
      });
      return () => {
        active = false;
      };
    }
  }, [tokens, source]);

  const prices = useMemo(
    () =>
      Object.fromEntries(
        Object.entries(quotes).map(([id, quote]) => [id, quote.price]),
      ),
    [quotes],
  );

  return { prices, quotes, status };
}

/**
 * Candle history for the token and timeframe, refreshed every minute and as
 * each bar opens, with the last bar following the live `price`. Only a price
 * quoted inside that bar (see `LiveQuotesContext`) moves it.
 */
export function useCandles(
  source: MarketDataSource,
  token: Token,
  timeframe: string,
  price: number,
): { candles: Candle[]; volumes: VolumePoint[]; status: FeedStatus } {
  // The dataset carries its own identity so a token/timeframe change shows
  // the seed fallback until the new request lands, without a reset render.
  const key = `${token.id}:${timeframe}`;
  const barMs = (TIMEFRAMES[timeframe] ?? TIMEFRAMES["15m"]).seconds * 1000;
  const [dataset, setDataset] = useState<
    CandleHistory & { key: string; at: number; status: FeedStatus }
  >({ key: "", candles: [], volumes: [], at: 0, status: "connecting" });

  // Market polls replace the token object; only a new id restarts the request.
  const tokenRef = useRef(token);
  useEffect(() => {
    tokenRef.current = token;
  }, [token]);

  useEffect(() => {
    const refreshMs = Math.min(60_000, barMs);
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | null = null;
    let controller: AbortController | null = null;
    let attempt = 0;

    async function load() {
      if (cancelled) return;
      timer = null;
      if (document.hidden) {
        timer = setTimeout(load, refreshMs);
        return;
      }
      // A replacement request invalidates anything still in flight.
      controller?.abort();
      const request = new AbortController();
      controller = request;
      try {
        const loaded = await withDeadline(request.signal, (signal) =>
          source.fetchCandles(tokenRef.current, timeframe, signal),
        );
        if (cancelled || request !== controller) return;
        // A custom source can return bad rows; one NaN breaks the whole chart.
        const history = {
          ...loaded,
          candles: loaded.candles.filter((c) =>
            [c.open, c.high, c.low, c.close].every(Number.isFinite),
          ),
          volumes: loaded.volumes.filter((v) => Number.isFinite(v.value)),
        };
        if (history.candles.length === 0) throw new Error("empty candles");
        attempt = 0;
        setDataset({
          key,
          ...history,
          at: history.snapshotAt ?? Date.now(),
          status: "live",
        });
        // A new bar takes no quotes until it is fetched, so don't wait past it.
        const nextBar = barMs - (Date.now() % barMs) + 1_000;
        timer = setTimeout(load, Math.min(refreshMs, nextBar));
      } catch {
        if (cancelled || request !== controller || request.signal.aborted)
          return;
        attempt += 1;
        // Keep a loaded history on screen through a failed refresh, but it is
        // no longer live until a later request succeeds.
        setDataset((current) =>
          current.key === key && current.candles.length > 0
            ? { ...current, status: "simulated" }
            : {
                key,
                candles: [],
                volumes: [],
                at: Date.now(),
                status: "simulated",
              },
        );
        timer = setTimeout(load, Math.min(2_000 * 2 ** attempt, 30_000));
      }
    }

    const onVisibility = () => {
      if (document.hidden) return;
      // A hidden tab only arms a timer; coming back aborts any in-flight
      // request and starts a fresh one.
      if (timer) clearTimeout(timer);
      void load();
    };
    document.addEventListener("visibilitychange", onVisibility);
    load();
    return () => {
      cancelled = true;
      controller?.abort();
      if (timer) clearTimeout(timer);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [source, timeframe, key, barMs]);

  const current = dataset.key === key ? dataset : null;
  const last = current?.candles[current.candles.length - 1];

  const quote = useContext(LiveQuotesContext)[token.id];
  const age = quote && last ? quote.at - last.time * 1000 : -1;
  const tick =
    price > 0 && quote?.price === price && age >= 0 && age < barMs
      ? price
      : null;

  // What live quotes did to the last bar; its extremes outlast a refresh.
  const [seen, setSeen] = useState<{
    source: MarketDataSource;
    key: string;
    bar: Candle;
    close: number;
    high: number;
    low: number;
  } | null>(null);
  const held =
    seen?.source === source && seen.key === key && seen.bar.time === last?.time
      ? seen
      : null;
  // Bar identity alone is not enough: a quote heard before this snapshot
  // cannot rewrite the snapshot's close, even when both describe the same bar.
  const freshTick =
    tick !== null && quote && quote.at >= (current?.at ?? 0) ? tick : null;
  if (last && freshTick !== null) {
    const high = Math.max(freshTick, held?.high ?? freshTick);
    const low = Math.min(freshTick, held?.low ?? freshTick);
    if (
      held?.bar !== last ||
      held.close !== freshTick ||
      held.high !== high ||
      held.low !== low
    ) {
      setSeen({ source, key, bar: last, close: freshTick, high, low });
    }
  }

  const candles = useMemo(() => {
    const list = current?.candles ?? [];
    if (!last || !held) return list;
    return [
      ...list.slice(0, -1),
      {
        ...last,
        // A newer snapshot's close beats a quote taken before it.
        close: held.bar === last ? held.close : last.close,
        high: Math.max(last.high, held.high),
        low: Math.min(last.low, held.low),
      },
    ];
  }, [current, last, held]);

  return {
    candles,
    volumes: current?.volumes ?? [],
    status: current?.status ?? "connecting",
  };
}
