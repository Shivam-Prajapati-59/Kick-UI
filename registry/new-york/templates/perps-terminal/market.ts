"use client";

/**
 * Public Hyperliquid market data for the perps terminal.
 *
 * One shared WebSocket carries every subscription (`allMids`, `l2Book`,
 * `activeAssetCtx`, `trades`, `candle`) and ref-counts them, reconnects with
 * backoff, and pauses while the tab is hidden. React state is flushed on a
 * throttle so a busy book cannot re-render the page per frame. REST calls go
 * to the keyless `/info` endpoint. Every hook falls back to the seeded data in
 * `data.ts` and reports `"simulated"` when the network is unavailable.
 */

import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  useSyncExternalStore,
} from "react";
import type {
  CandlestickData,
  HistogramData,
  UTCTimestamp,
} from "lightweight-charts";
import {
  DOWN_COLOR,
  UP_COLOR,
  VOLUME_DOWN,
  VOLUME_UP,
  createSeedBook,
  createSeedCandles,
  createSeedTrades,
  hasSeed,
  intervalSeconds,
  seedMarket,
  seedMarkets,
  type BookLevel,
  type MarketSeed,
  type Trade,
} from "./data";

export { DOWN_COLOR, UP_COLOR, VOLUME_DOWN, VOLUME_UP };
export type { BookLevel, Trade };

export type FeedStatus = "live" | "connecting" | "simulated";

export type Market = MarketSeed & {
  /** The venue refuses cross margin on this market. */
  noCross?: boolean;
  /** The mark comes from its market group's current data, not a seed or a failed refresh. */
  fresh?: boolean;
};

export interface AssetCtx {
  markPx: number;
  oraclePx: number;
  midPx: number;
  prevDayPx: number;
  change24h: number;
  volume24h: number;
  openInterest: number;
  openInterestUsd: number;
  funding: number;
}

export type Candle = CandlestickData<UTCTimestamp>;

export interface VolumePoint extends HistogramData<UTCTimestamp> {
  color: string;
}

const WS_URL = "wss://api.hyperliquid.xyz/ws";
const INFO_URL = "https://api.hyperliquid.xyz/info";
const MARKET_POLL_MS = 30_000;
const REQUEST_TIMEOUT_MS = 10_000;
// The server drops a connection it has sent nothing to for 60s.
const HEARTBEAT_MS = 30_000;
const TRADE_LIMIT = 60;
const CANDLE_LIMIT = 300;
// A book with no accepted snapshot for this long is no longer called live.
const BOOK_STALE_MS = 10_000;
const USD_QUOTES = new Set(["USDC", "USDT0", "USDH", "USDE"]);

/* ------------------------------------------------------------------ */
/*  Shared socket                                                     */
/* ------------------------------------------------------------------ */

type Subscription = {
  type: string;
  coin?: string;
  interval?: string;
  nSigFigs?: number;
};

interface Waiter {
  match: (data: unknown) => boolean;
  onData: (data: unknown) => void;
  onPollError?: () => void;
}

interface SubEntry {
  sub: Subscription;
  waiters: Set<Waiter>;
  poll?: ReturnType<typeof setInterval>;
}

// The public l2Book stream pushes full books only every few seconds, so books
// are also polled over REST once a second while the tab is visible.
const BOOK_POLL_MS = 1_000;

const entries = new Map<string, SubEntry>();
const statusListeners = new Set<(status: FeedStatus) => void>();

let socket: WebSocket | null = null;
let feedStatus: FeedStatus = "connecting";
let attempt = 0;
let retryTimer: ReturnType<typeof setTimeout> | null = null;
let heartbeat: ReturnType<typeof setInterval> | null = null;
let started = false;
let visibilityHandler: (() => void) | null = null;

function setFeedStatus(next: FeedStatus) {
  if (feedStatus === next) return;
  feedStatus = next;
  for (const listener of statusListeners) listener(next);
}

function send(message: unknown) {
  if (socket?.readyState === WebSocket.OPEN)
    socket.send(JSON.stringify(message));
}

// WS book payloads don't echo `nSigFigs`, so grouped books are REST-only.
function sendSubscription(
  method: "subscribe" | "unsubscribe",
  sub: Subscription,
) {
  if (sub.nSigFigs === undefined) send({ method, subscription: sub });
}

function stopHeartbeat() {
  if (heartbeat) clearInterval(heartbeat);
  heartbeat = null;
}

function closeSocket() {
  stopHeartbeat();
  if (!socket) return;
  const current = socket;
  socket = null;
  current.onopen = null;
  current.onmessage = null;
  current.onclose = null;
  current.onerror = null;
  current.close();
}

function connect() {
  if (typeof window === "undefined" || document.hidden) return;
  if (
    socket &&
    (socket.readyState === WebSocket.CONNECTING ||
      socket.readyState === WebSocket.OPEN)
  ) {
    return;
  }
  if (retryTimer) {
    clearTimeout(retryTimer);
    retryTimer = null;
  }
  const next = new WebSocket(WS_URL);
  socket = next;
  if (entries.size > 0 && feedStatus !== "simulated")
    setFeedStatus("connecting");

  next.onopen = () => {
    if (socket !== next) return;
    attempt = 0;
    setFeedStatus("live");
    stopHeartbeat();
    heartbeat = setInterval(() => send({ method: "ping" }), HEARTBEAT_MS);
    for (const entry of entries.values()) {
      sendSubscription("subscribe", entry.sub);
    }
  };

  next.onmessage = (event) => {
    let message: unknown;
    try {
      message = JSON.parse(event.data as string);
    } catch {
      return;
    }
    const envelope = asRecord(message);
    if (!envelope || typeof envelope.channel !== "string") return;
    const list = [...entries.values()];
    const targets = wsRouteTargets(
      list.map((entry) => entry.sub),
      envelope.channel,
      envelope.data,
    );
    for (const index of targets) {
      for (const waiter of list[index].waiters) {
        if (waiter.match(envelope.data)) waiter.onData(envelope.data);
      }
    }
  };

  next.onclose = () => {
    if (socket !== next) return;
    socket = null;
    stopHeartbeat();
    if (entries.size === 0) return;
    setFeedStatus(attempt > 2 ? "simulated" : "connecting");
    const delay = Math.min(1_000 * 2 ** attempt, 30_000);
    attempt += 1;
    retryTimer = setTimeout(connect, delay);
  };

  next.onerror = () => next.close();
}

function ensureStarted() {
  if (started || typeof window === "undefined") return;
  started = true;
  visibilityHandler = () => {
    if (document.hidden) {
      if (retryTimer) {
        clearTimeout(retryTimer);
        retryTimer = null;
      }
      closeSocket();
      // closeSocket detaches onclose, so the pause is announced here.
      setFeedStatus("connecting");
    } else {
      attempt = 0;
      connect();
    }
  };
  document.addEventListener("visibilitychange", visibilityHandler);
  connect();
}

function teardown() {
  if (retryTimer) {
    clearTimeout(retryTimer);
    retryTimer = null;
  }
  closeSocket();
  if (visibilityHandler) {
    document.removeEventListener("visibilitychange", visibilityHandler);
    visibilityHandler = null;
  }
  started = false;
  attempt = 0;
}

/**
 * Pure WS routing. Returns indices of `subs` receiving a message on `channel`.
 * `l2Book` is routed per subscription: only full-precision entries (no
 * `nSigFigs`) for that coin get WS updates; `nSigFigs` entries are fed solely
 * by their own REST poll because WS payloads don't echo `nSigFigs`.
 */
export function wsRouteTargets(
  subs: readonly Subscription[],
  channel: string,
  data: unknown,
): number[] {
  const targets: number[] = [];
  for (let index = 0; index < subs.length; index++) {
    const sub = subs[index];
    if (channel === "l2Book") {
      if (
        sub.type === "l2Book" &&
        sub.nSigFigs === undefined &&
        sub.coin === asRecord(data)?.coin
      ) {
        targets.push(index);
      }
      continue;
    }
    targets.push(index);
  }
  return targets;
}

function subscribe(
  sub: Subscription,
  match: (data: unknown) => boolean,
  onData: (data: unknown) => void,
  onPollError?: () => void,
) {
  ensureStarted();
  const id = JSON.stringify(sub);
  let entry = entries.get(id);
  if (!entry) {
    const created: SubEntry = { sub, waiters: new Set() };
    entry = created;
    entries.set(id, created);
    sendSubscription("subscribe", sub);
    if (sub.type === "l2Book") {
      let polling = false;
      created.poll = setInterval(() => {
        if (document.hidden || polling) return;
        polling = true;
        postInfo<unknown>(sub)
          .then((data) => {
            for (const waiter of created.waiters) {
              if (waiter.match(data)) waiter.onData(data);
            }
          })
          .catch(() => {
            for (const waiter of created.waiters) waiter.onPollError?.();
          })
          .finally(() => {
            polling = false;
          });
      }, BOOK_POLL_MS);
    }
  }
  const waiter: Waiter = { match, onData, onPollError };
  entry.waiters.add(waiter);
  connect();

  return () => {
    const current = entries.get(id);
    if (!current) return;
    current.waiters.delete(waiter);
    if (current.waiters.size === 0) {
      if (current.poll) clearInterval(current.poll);
      entries.delete(id);
      sendSubscription("unsubscribe", current.sub);
      if (entries.size === 0) teardown();
    }
  };
}

function useFeedStatus(): FeedStatus {
  return useSyncExternalStore(
    (onChange) => {
      statusListeners.add(onChange);
      return () => {
        statusListeners.delete(onChange);
      };
    },
    () => feedStatus,
    () => "connecting",
  );
}

/** "live" needs real data received since the last disconnect. */
function streamStatus(
  data: { stale: boolean; complete?: boolean } | null,
  feed: FeedStatus,
  failed: boolean,
): FeedStatus {
  if (data)
    return (data.complete ?? true) && !data.stale && feed === "live"
      ? "live"
      : "connecting";
  return failed || feed === "simulated" ? "simulated" : "connecting";
}

/* ------------------------------------------------------------------ */
/*  Parsing                                                           */
/* ------------------------------------------------------------------ */

function asRecord(value: unknown): Record<string, unknown> | null {
  return typeof value === "object" && value !== null
    ? (value as Record<string, unknown>)
    : null;
}

function num(value: unknown): number | null {
  const parsed =
    typeof value === "number"
      ? value
      : typeof value === "string"
        ? Number(value)
        : NaN;
  return Number.isFinite(parsed) ? parsed : null;
}

/** A missed deadline rejects like any failure; the caller's `signal` stays unaborted. */
async function postInfo<T>(body: unknown, signal?: AbortSignal): Promise<T> {
  const request = new AbortController();
  const abort = () => request.abort();
  const deadline = setTimeout(abort, REQUEST_TIMEOUT_MS);
  signal?.addEventListener("abort", abort);
  if (signal?.aborted) abort();
  try {
    const response = await fetch(INFO_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      signal: request.signal,
    });
    if (!response.ok) throw new Error(`info ${response.status}`);
    return (await response.json()) as T;
  } finally {
    clearTimeout(deadline);
    signal?.removeEventListener("abort", abort);
  }
}

function parseCtx(raw: unknown): AssetCtx | null {
  const ctx = asRecord(raw);
  if (!ctx) return null;
  const markPx = num(ctx.markPx);
  if (markPx === null || markPx <= 0) return null;
  const prevDayPx = num(ctx.prevDayPx) ?? markPx;
  const openInterest = num(ctx.openInterest) ?? 0;
  return {
    markPx,
    oraclePx: num(ctx.oraclePx) ?? markPx,
    midPx: num(ctx.midPx) ?? markPx,
    prevDayPx,
    change24h: prevDayPx > 0 ? ((markPx - prevDayPx) / prevDayPx) * 100 : 0,
    volume24h: num(ctx.dayNtlVlm) ?? 0,
    openInterest,
    openInterestUsd: openInterest * markPx,
    funding: num(ctx.funding) ?? 0,
  };
}

/** Spot token metadata keyed by `index`, which is not the array position. */
function spotTokens(raw: unknown): Map<number, Record<string, unknown>> {
  const meta = asRecord(Array.isArray(raw) ? raw[0] : null);
  const tokens: unknown[] = Array.isArray(meta?.tokens) ? meta.tokens : [];
  const byIndex = new Map<number, Record<string, unknown>>();
  tokens.forEach((value, position) => {
    const token = asRecord(value);
    if (token) byIndex.set(num(token.index) ?? position, token);
  });
  return byIndex;
}

function parseMarkets(
  raw: unknown,
  dex: string | null = null,
  tokens?: ReturnType<typeof spotTokens>,
): Market[] {
  if (!Array.isArray(raw)) return [];
  const meta = asRecord(raw[0]);
  const universe = Array.isArray(meta?.universe) ? meta.universe : [];
  const ctxs = Array.isArray(raw[1]) ? raw[1] : [];
  // Token 0 is USDC; a HIP-3 dex may settle in another stablecoin.
  const collateral = num(meta?.collateralToken) ?? 0;
  const quote = collateral === 0 ? "USDC" : tokens?.get(collateral)?.name;
  if (typeof quote !== "string") throw new Error("unknown collateral");
  const markets: Market[] = [];

  for (let index = 0; index < universe.length; index++) {
    const item = asRecord(universe[index]);
    if (!item || item.isDelisted === true) continue;
    const coin = typeof item.name === "string" ? item.name : null;
    const ctx = parseCtx(ctxs[index]);
    if (!coin || !ctx) continue;
    markets.push({
      coin,
      kind: "perp",
      dex,
      // HIP-3 universe names arrive prefixed, e.g. `xyz:TSLA`.
      name: dex ? coin.slice(coin.indexOf(":") + 1) : coin,
      quote,
      szDecimals: num(item.szDecimals) ?? 0,
      maxLeverage: num(item.maxLeverage) ?? 1,
      noCross:
        item.onlyIsolated === true ||
        item.marginMode === "noCross" ||
        item.marginMode === "strictIsolated",
      fresh: true,
      ...ctx,
    });
  }

  return markets.sort((a, b) => b.volume24h - a.volume24h);
}

function parseSpotMarkets(raw: unknown): Market[] {
  if (!Array.isArray(raw)) return [];
  const meta = asRecord(raw[0]);
  const universe = Array.isArray(meta?.universe) ? meta.universe : [];
  const tokens = spotTokens(raw);
  const ctxs = Array.isArray(raw[1]) ? raw[1] : [];
  const ctxByCoin = new Map<string, AssetCtx>();

  for (const value of ctxs) {
    const coin = asRecord(value)?.coin;
    if (typeof coin !== "string") continue;
    const ctx = parseCtx(value);
    if (ctx) ctxByCoin.set(coin, ctx);
  }

  const markets: Market[] = [];
  for (let position = 0; position < universe.length; position++) {
    const item = asRecord(universe[position]);
    const coin = typeof item?.name === "string" ? item.name : null;
    if (!coin) continue;
    // A context without `coin` belongs to the entry with its `index`.
    const unnamed = ctxs[num(item?.index) ?? position];
    const ctx =
      ctxByCoin.get(coin) ??
      (asRecord(unnamed)?.coin === undefined ? parseCtx(unnamed) : null);
    if (!ctx) continue;
    const pair = Array.isArray(item?.tokens) ? item.tokens : [];
    const base = tokens.get(num(pair[0]) ?? -1);
    const quote = tokens.get(num(pair[1]) ?? -1)?.name;
    // The ticket and the balance count in USD, so other quotes are not listed.
    if (typeof quote !== "string" || !USD_QUOTES.has(quote)) continue;
    const name =
      typeof base?.name === "string" ? `${base.name}/${quote}` : coin;
    markets.push({
      coin,
      kind: "spot",
      dex: null,
      name,
      quote,
      szDecimals: num(base?.szDecimals) ?? 2,
      maxLeverage: 1,
      fresh: true,
      ...ctx,
      funding: 0,
      openInterest: 0,
      openInterestUsd: 0,
      oraclePx: ctx.markPx,
    });
  }

  return markets.sort((a, b) => b.volume24h - a.volume24h);
}

function mergeMarkets(groups: Market[][]): Market[] {
  const byCoin = new Map<string, Market>();
  for (const group of groups) {
    for (const market of group) byCoin.set(market.coin, market);
  }
  return [...byCoin.values()].sort((a, b) => b.volume24h - a.volume24h);
}

/** Listings kept from an earlier poll because their refresh failed. */
function outdated(markets: Market[]): Market[] {
  return markets.map((market) => ({ ...market, fresh: false }));
}

async function loadMainMarkets(signal: AbortSignal): Promise<Market[]> {
  return parseMarkets(
    await postInfo<unknown>({ type: "metaAndAssetCtxs" }, signal),
  );
}

/** HIP-3 listings, plus the dexes whose refresh failed. */
async function loadHip3Markets(
  signal: AbortSignal,
  spotInfo: Promise<unknown>,
): Promise<{ markets: Market[]; failed: Set<string> }> {
  const raw = await postInfo<unknown>({ type: "perpDexs" }, signal);
  if (!Array.isArray(raw)) throw new Error("bad perpDexs");
  // The first perpDexs entry is null.
  const dexes = raw
    .map((value) => asRecord(value)?.name)
    .filter((name): name is string => typeof name === "string");
  // Without spot metadata only USDC-settled dexes can be labelled.
  const tokens = spotInfo.then(spotTokens, () => undefined);
  const results = await Promise.allSettled(
    dexes.map(async (dex) =>
      parseMarkets(
        await postInfo<unknown>({ type: "metaAndAssetCtxs", dex }, signal),
        dex,
        await tokens,
      ),
    ),
  );
  return {
    markets: results.flatMap((result) =>
      result.status === "fulfilled" ? result.value : [],
    ),
    failed: new Set(
      dexes.filter((_, index) => results[index].status === "rejected"),
    ),
  };
}

function parseLevels(raw: unknown): BookLevel[] {
  if (!Array.isArray(raw)) return [];
  const levels: BookLevel[] = [];
  for (const value of raw) {
    const row = asRecord(value);
    if (!row) continue;
    const px = num(row.px);
    const sz = num(row.sz);
    if (px === null || sz === null) continue;
    levels.push({ px, sz, n: num(row.n) ?? 1 });
  }
  return levels;
}

/** True when a raw trades payload contains only trades for `coin`. */
export function isTradesForCoin(data: unknown, coin: string): boolean {
  return (
    Array.isArray(data) && data.every((trade) => asRecord(trade)?.coin === coin)
  );
}

function parseTrades(raw: unknown): Trade[] {
  if (!Array.isArray(raw)) return [];
  const trades: Trade[] = [];
  for (const value of raw) {
    const row = asRecord(value);
    if (!row) continue;
    const px = num(row.px);
    const sz = num(row.sz);
    const time = num(row.time);
    if (px === null || sz === null || time === null) continue;
    // `users` is deliberately dropped: the feed only exposes price, size and side.
    trades.push({
      // `tid` alone can repeat across blocks.
      id:
        row.tid === undefined
          ? `${time}:${px}:${sz}`
          : `${time}:${row.coin}:${row.tid}`,
      side: row.side === "A" ? "sell" : "buy",
      px,
      sz,
      time,
    });
  }
  return trades.sort((a, b) => b.time - a.time);
}

interface ParsedCandle {
  time: UTCTimestamp;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}

function parseCandle(raw: unknown): ParsedCandle | null {
  const row = asRecord(raw);
  if (!row) return null;
  const time = num(row.t);
  const open = num(row.o);
  const high = num(row.h);
  const low = num(row.l);
  const close = num(row.c);
  if (
    time === null ||
    open === null ||
    high === null ||
    low === null ||
    close === null
  ) {
    return null;
  }
  return {
    time: Math.floor(time / 1000) as UTCTimestamp,
    open,
    high,
    low,
    close,
    volume: num(row.v) ?? 0,
  };
}

/** The candles for one series in a WS payload, which holds one or a list. */
function matchCandles(
  data: unknown,
  coin: string,
  interval: string,
): unknown[] {
  return (Array.isArray(data) ? data : [data]).filter((value) => {
    const row = asRecord(value);
    return row?.s === coin && row?.i === interval;
  });
}

function mergeTrades(current: Trade[], incoming: Trade[]): Trade[] {
  const seen = new Set(current.map((trade) => trade.id));
  const fresh = incoming.filter((trade) => {
    if (seen.has(trade.id)) return false;
    seen.add(trade.id);
    return true;
  });
  return [...fresh, ...current]
    .sort((a, b) => b.time - a.time)
    .slice(0, TRADE_LIMIT);
}

function toCandle({ time, open, high, low, close }: ParsedCandle): Candle {
  return { time, open, high, low, close };
}

function toVolume({ time, open, close, volume }: ParsedCandle): VolumePoint {
  return {
    time,
    value: volume,
    color: close >= open ? VOLUME_UP : VOLUME_DOWN,
  };
}

/** Joins two candle lists by timestamp: oldest first, newest `CANDLE_LIMIT`. */
function mergeCandles(
  snapshot: ParsedCandle[],
  streamed: Iterable<ParsedCandle>,
): ParsedCandle[] {
  const byTime = new Map(snapshot.map((bar) => [bar.time, bar]));
  for (const bar of streamed) {
    const known = byTime.get(bar.time);
    // Volume only grows within a bar, so the larger one is the later reading.
    if (!known || bar.volume >= known.volume) byTime.set(bar.time, bar);
  }
  return [...byTime.values()]
    .sort((a, b) => a.time - b.time)
    .slice(-CANDLE_LIMIT);
}

/** Coalesces pushes and applies the newest one at most every `ms`. */
function createThrottle<T>(ms: number, apply: (value: T) => void) {
  let pending: T | null = null;
  let timer: ReturnType<typeof setInterval> | null = null;

  return {
    push(value: T) {
      pending = value;
      if (timer) return;
      timer = setInterval(() => {
        if (pending === null) {
          // Quiet feed: stop waking up until the next push.
          if (timer) clearInterval(timer);
          timer = null;
          return;
        }
        const next = pending;
        pending = null;
        apply(next);
      }, ms);
    },
    stop() {
      if (timer) clearInterval(timer);
      timer = null;
      pending = null;
    },
  };
}

/* ------------------------------------------------------------------ */
/*  Hooks                                                             */
/* ------------------------------------------------------------------ */

/** Every listed market: main perps, HIP-3 perps and spot. */
export function useMarkets(): { markets: Market[]; status: FeedStatus } {
  const [markets, setMarkets] = useState<Market[]>(seedMarkets);
  const [status, setStatus] = useState<FeedStatus>("connecting");

  useEffect(() => {
    let cancelled = false;
    let poll: ReturnType<typeof setTimeout> | null = null;
    let controller: AbortController | null = null;
    let failures = 0;

    const schedule = (delay: number) => {
      if (cancelled) return;
      if (poll) clearTimeout(poll);
      poll = setTimeout(load, delay);
    };

    async function load() {
      if (cancelled) return;
      if (document.hidden) {
        schedule(MARKET_POLL_MS);
        return;
      }
      controller = new AbortController();
      const signal = controller.signal;
      let delay = MARKET_POLL_MS;
      // Later polls keep the listed spot and HIP-3 groups while they refresh.
      const setMain = (main: Market[]) =>
        setMarkets((current) =>
          mergeMarkets([
            main,
            current.filter((m) => m.kind === "spot" || m.dex !== null),
          ]),
        );
      try {
        // Main-dex perps arrive first so the terminal can trade immediately.
        const main = await loadMainMarkets(signal);
        if (cancelled) return;
        if (main.length === 0) throw new Error("empty markets");
        failures = 0;
        setMain(main);
        setStatus("live");
      } catch {
        if (cancelled || signal.aborted) return;
        failures += 1;
        // Only the main group falls back to seeds; the others still refresh.
        if (failures === 1) {
          setMarkets((current) =>
            mergeMarkets([
              outdated(
                current.filter(
                  (market) => market.kind === "perp" && market.dex === null,
                ),
              ),
              current.filter(
                (market) => market.kind === "spot" || market.dex !== null,
              ),
            ]),
          );
        } else {
          setMain(seedMarkets);
          setStatus("simulated");
        }
        delay = Math.min(3_000 * 2 ** failures, MARKET_POLL_MS);
      }

      // HIP-3 and spot enrich the list; losing one keeps the main markets.
      const spotInfo = postInfo<unknown>(
        { type: "spotMetaAndAssetCtxs" },
        signal,
      );
      const [spot, hip3] = await Promise.allSettled([
        spotInfo.then(parseSpotMarkets),
        loadHip3Markets(signal, spotInfo),
      ]);
      if (cancelled || signal.aborted) return;
      setMarkets((current) =>
        mergeMarkets([
          // Not `main`: mids streamed during these requests must survive.
          current.filter((m) => m.kind === "perp" && m.dex === null),
          spot.status === "fulfilled"
            ? spot.value
            : outdated(current.filter((m) => m.kind === "spot")),
          hip3.status === "fulfilled"
            ? [
                ...hip3.value.markets,
                ...outdated(
                  current.filter(
                    (m) => m.dex !== null && hip3.value.failed.has(m.dex),
                  ),
                ),
              ]
            : outdated(current.filter((m) => m.dex !== null)),
        ]),
      );
      schedule(delay);
    }

    const throttle = createThrottle<Record<string, number>>(1_000, (mids) => {
      setMarkets((current) => {
        const next = current.map((market) => {
          // HIP-3 perps carry their own dex-scoped feed; spot mids stream too.
          if (market.kind === "perp" && market.dex !== null) return market;
          const px = mids[market.coin];
          return px && px !== market.midPx ? { ...market, midPx: px } : market;
        });
        // Same array when no price moved, so the terminal skips the render.
        return next.some((market, i) => market !== current[i]) ? next : current;
      });
    });

    const off = subscribe(
      { type: "allMids" },
      (data) => asRecord(data)?.mids !== undefined,
      (data) => {
        const raw = asRecord(asRecord(data)?.mids);
        if (!raw) return;
        const mids: Record<string, number> = {};
        for (const [coin, value] of Object.entries(raw)) {
          const px = num(value);
          if (px !== null) mids[coin] = px;
        }
        throttle.push(mids);
      },
    );

    const onVisibility = () => {
      if (document.hidden) {
        if (poll) clearTimeout(poll);
        poll = null;
        controller?.abort();
      } else {
        failures = 0;
        schedule(0);
      }
    };

    load();
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      cancelled = true;
      if (poll) clearTimeout(poll);
      controller?.abort();
      off();
      throttle.stop();
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, []);

  return { markets, status };
}

/** Live mark, oracle, funding and open interest for one coin. */
export function useAssetCtx(coin: string): {
  ctx: AssetCtx | null;
  status: FeedStatus;
} {
  const status = useFeedStatus();
  const [state, setState] = useState<{ coin: string; ctx: AssetCtx } | null>(
    null,
  );

  useEffect(() => {
    let cancelled = false;
    const throttle = createThrottle<AssetCtx>(500, (ctx) => {
      if (!cancelled) setState({ coin, ctx });
    });
    const onStatus = (next: FeedStatus) => {
      // A disconnect must not leave the previous mark/funding presented as live,
      // nor let a queued one publish afterwards.
      if (next !== "live") {
        throttle.stop();
        setState(null);
      }
    };
    statusListeners.add(onStatus);
    const off = subscribe(
      { type: "activeAssetCtx", coin },
      (data) => asRecord(data)?.coin === coin,
      (data) => {
        const ctx = parseCtx(asRecord(data)?.ctx);
        if (ctx) throttle.push(ctx);
      },
    );
    return () => {
      cancelled = true;
      statusListeners.delete(onStatus);
      off();
      throttle.stop();
      // Drop the cached context so a disconnect cannot leave stale data on screen.
      setState(null);
    };
  }, [coin]);

  const ctx = state?.coin === coin ? state.ctx : null;
  // A reopened socket is not "live" here until it has sent a new context.
  return { ctx, status: streamStatus(ctx && { stale: false }, status, false) };
}

/** Aggregated L2 book. `nSigFigs` groups price levels when supplied. */
export function useOrderBook(
  coin: string,
  nSigFigs?: number | null,
): {
  bids: BookLevel[];
  asks: BookLevel[];
  time: number;
  status: FeedStatus;
  /** Synthetic seed before the first snapshot, retained live levels after. */
  source: "seed" | "live";
} {
  const key = `${coin}:${nSigFigs ?? "raw"}`;
  const seed = useMemo(() => {
    const market = seedMarket(coin);
    return createSeedBook(coin, market.markPx, market.szDecimals);
  }, [coin]);
  const [state, setState] = useState<{
    key: string;
    bids: BookLevel[];
    asks: BookLevel[];
    time: number;
    stale: boolean;
  } | null>(null);
  const [failedKey, setFailedKey] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    let failures = 0;
    // Newest exchange time accepted: a slow REST reply must not rewind depth.
    let newest = 0;
    let expiry: ReturnType<typeof setTimeout> | undefined;
    const sub: Subscription = { type: "l2Book", coin };
    if (nSigFigs) sub.nSigFigs = nSigFigs;

    const throttle = createThrottle<{
      bids: BookLevel[];
      asks: BookLevel[];
      time: number;
    }>(250, (book) => {
      if (!cancelled) setState({ key, ...book, stale: false });
    });

    const off = subscribe(
      sub,
      (data) => asRecord(data)?.coin === coin,
      (data) => {
        const payload = asRecord(data);
        const levels = payload?.levels;
        if (!Array.isArray(levels)) return;
        failures = 0;
        setFailedKey(null);
        const time = num(payload?.time);
        if (time !== null) {
          if (time < newest) return;
          newest = time;
        }
        clearTimeout(expiry);
        expiry = setTimeout(() => {
          setState((current) => current && { ...current, stale: true });
        }, BOOK_STALE_MS);
        throttle.push({
          bids: parseLevels(levels[0]),
          asks: parseLevels(levels[1]),
          time: time ?? Date.now(),
        });
      },
      () => {
        failures += 1;
        if (failures > 1) setFailedKey(key);
      },
    );

    return () => {
      cancelled = true;
      off();
      throttle.stop();
      clearTimeout(expiry);
      // Coming back to this key must wait for a new snapshot.
      setState(null);
    };
  }, [coin, nSigFigs, key]);

  const current = state?.key === key ? state : null;
  // Judged by the snapshots, not the socket: REST polls feed books too.
  const bookStatus: FeedStatus = current
    ? current.stale
      ? "connecting"
      : "live"
    : failedKey === key
      ? "simulated"
      : "connecting";
  // The seed stands in until the first snapshot; retained levels stay live
  // even once their updates stop arriving.
  const source = current ? "live" : "seed";
  return {
    bids: current?.bids ?? seed.bids,
    asks: current?.asks ?? seed.asks,
    time: current?.time ?? seed.time,
    status: bookStatus,
    source,
  };
}

/** Newest 60 public trades, newest first, without wallet addresses. */
export function useTrades(coin: string): {
  trades: Trade[];
  status: FeedStatus;
} {
  const feedStatus = useFeedStatus();
  const seed = useMemo(
    () =>
      hasSeed(coin) ? createSeedTrades(coin, seedMarket(coin).markPx) : [],
    [coin],
  );
  const [state, setState] = useState<{
    coin: string;
    trades: Trade[];
    stale: boolean;
  } | null>(null);
  const [failedByCoin, setFailedByCoin] = useState<Record<string, boolean>>({});

  useEffect(() => {
    let cancelled = false;
    const controller = new AbortController();

    const append = (incoming: Trade[]) => {
      if (incoming.length === 0) return;
      setState((current) => ({
        coin,
        trades: mergeTrades(
          current?.coin === coin ? current.trades : [],
          incoming,
        ),
        stale: false,
      }));
    };
    const onStatus = (next: FeedStatus) => {
      if (next !== "live") {
        // Drop queued pre-disconnect publications so a flush cannot clear the
        // stale flag once the feed reports live again.
        throttle.stop();
        batch = [];
        setState((current) => current && { ...current, stale: true });
      }
    };
    statusListeners.add(onStatus);

    // Collects every batch of the current window; the throttle only keeps one.
    let batch: Trade[] = [];
    const throttle = createThrottle<Trade[]>(500, (incoming) => {
      batch = [];
      if (!cancelled) append(incoming);
    });

    const off = subscribe(
      { type: "trades", coin },
      (data) => isTradesForCoin(data, coin),
      (data) => {
        const incoming = parseTrades(data);
        // An empty payload is not fresh data and must not clear the stale flag.
        if (incoming.length === 0) return;
        batch = mergeTrades(batch, incoming);
        throttle.push(batch);
      },
    );

    async function load() {
      try {
        const raw = await postInfo<unknown>(
          { type: "recentTrades", coin },
          controller.signal,
        );
        if (cancelled) return;
        setFailedByCoin((current) => ({ ...current, [coin]: false }));
        append(parseTrades(raw));
      } catch {
        if (cancelled || controller.signal.aborted) return;
        setFailedByCoin((current) => ({ ...current, [coin]: true }));
      }
    }

    load();
    return () => {
      cancelled = true;
      controller.abort();
      statusListeners.delete(onStatus);
      off();
      throttle.stop();
      setState(null);
    };
  }, [coin]);

  const current = state?.coin === coin ? state : null;
  const failed = failedByCoin[coin] ?? false;

  return {
    trades: current?.trades ?? seed,
    status: streamStatus(current, feedStatus, failed),
  };
}

/** Candles and volume for the chart, with a seeded fallback. */
export function useCandles(
  coin: string,
  interval: string,
): {
  candles: Candle[];
  volumes: VolumePoint[];
  status: FeedStatus;
  /** `partial` is streamed bars only, shown while history keeps failing. */
  source: "seed" | "partial" | "live";
  /** Changes when a backfill rewrote bars behind the newest one. */
  revision: number;
} {
  const feedStatus = useFeedStatus();
  const key = `${coin}:${interval}`;
  const seed = useMemo(() => {
    const market = seedMarket(coin);
    const fallback = createSeedCandles(
      coin,
      interval,
      market.markPx,
      market.volume24h,
    );
    // The seeded series stores epoch seconds; the chart expects UTCTimestamp.
    return {
      candles: fallback.candles.map((candle) => ({
        ...candle,
        time: candle.time as UTCTimestamp,
      })),
      volumes: fallback.volumes.map((volume) => ({
        ...volume,
        time: volume.time as UTCTimestamp,
      })),
    };
  }, [coin, interval]);
  const [dataset, setDataset] = useState<{
    key: string;
    candles: Candle[];
    volumes: VolumePoint[];
    complete: boolean;
    revision: number;
    stale: boolean;
  } | null>(null);
  const [failedByKey, setFailedByKey] = useState<Record<string, boolean>>({});

  useEffect(() => {
    let cancelled = false;
    let retry: ReturnType<typeof setTimeout> | null = null;
    let failures = 0;
    const controller = new AbortController();
    // Real bars only, from history and the stream; the seed never joins them.
    let bars: ParsedCandle[] = [];
    let loaded = false;
    let revision = 0;
    // Reconnect backfill: the series stays incomplete until the missed bars land.
    let pending = false;
    // Only the newest history request may settle; a reconnect supersedes older ones.
    let latest = 0;

    const publish = () => {
      if (cancelled || bars.length === 0) return;
      setDataset({
        key,
        candles: bars.map(toCandle),
        volumes: bars.map(toVolume),
        complete: loaded && !pending,
        revision,
        stale: false,
      });
    };
    // Only signals: every bar touched since the last tick is already in `bars`.
    const throttle = createThrottle<true>(1_000, publish);

    const off = subscribe(
      { type: "candle", coin, interval },
      (data) => matchCandles(data, coin, interval).length > 0,
      (data) => {
        const streamed = matchCandles(data, coin, interval)
          .map(parseCandle)
          .filter((bar) => bar !== null);
        if (streamed.length === 0) return;
        bars = mergeCandles(bars, streamed);
        // Held until history lands or fails, so a normal load shows no stub.
        if (loaded || failures > 0) throttle.push(true);
      },
    );

    async function load() {
      if (retry) clearTimeout(retry);
      if (cancelled) return;
      if (document.hidden) {
        retry = setTimeout(load, 5_000);
        return;
      }
      const request = ++latest;
      try {
        const endTime = Date.now();
        const startTime =
          endTime - (intervalSeconds[interval] ?? 900) * CANDLE_LIMIT * 1_000;
        const raw = await postInfo<unknown>(
          {
            type: "candleSnapshot",
            req: { coin, interval, startTime, endTime },
          },
          controller.signal,
        );
        const snapshot = (Array.isArray(raw) ? raw : [])
          .map(parseCandle)
          .filter((bar) => bar !== null);
        if (cancelled || request !== latest) return;
        if (snapshot.length === 0) throw new Error("empty candles");
        bars = mergeCandles(snapshot, bars);
        if (loaded) revision += 1;
        loaded = true;
        failures = 0;
        pending = false;
        setFailedByKey((current) => ({ ...current, [key]: false }));
        publish();
      } catch {
        if (cancelled || controller.signal.aborted || request !== latest)
          return;
        failures += 1;
        setFailedByKey((current) => ({ ...current, [key]: true }));
        // What has streamed so far shows while history retries.
        if (!loaded && failures === 1) publish();
        if (retry) clearTimeout(retry);
        retry = setTimeout(load, Math.min(2_000 * 2 ** failures, 30_000));
      }
    }

    const onStatus = (next: FeedStatus) => {
      if (next !== "live") {
        // Drop queued publications so a pre-disconnect flush cannot clear the
        // stale flag once the feed reports live again.
        throttle.stop();
        setDataset((current) => current && { ...current, stale: true });
      }
      // Resubscribing replays no past bars, so refetch the ones missed.
      else if (loaded) {
        // Reconnect backfill: hold the history at `partial` until it lands.
        pending = true;
        setDataset((current) =>
          current ? { ...current, complete: false } : current,
        );
        load();
      }
    };
    statusListeners.add(onStatus);

    load();
    return () => {
      cancelled = true;
      controller.abort();
      if (retry) clearTimeout(retry);
      statusListeners.delete(onStatus);
      off();
      throttle.stop();
      setDataset(null);
    };
  }, [coin, interval, key]);

  const current = dataset?.key === key ? dataset : null;
  const failed = failedByKey[key] ?? false;

  return {
    candles: current?.candles ?? seed.candles,
    volumes: current?.volumes ?? seed.volumes,
    status: streamStatus(current, feedStatus, failed),
    source: !current ? "seed" : current.complete ? "live" : "partial",
    revision: current?.revision ?? 0,
  };
}

/* ------------------------------------------------------------------ */
/*  Funding history                                                   */
/* ------------------------------------------------------------------ */

export interface FundingPoint {
  /** ms since epoch. */
  time: number;
  /** Hourly funding rate as a fraction, e.g. `0.0000125`. */
  rate: number;
  /** Hourly premium as a fraction. */
  premium: number;
}

export type FundingStatus = "loading" | "ready" | "error";

const FUNDING_REFRESH_MS = 60_000;
// `fundingHistory` returns at most 500 rows per response.
const FUNDING_PAGE_SIZE = 500;
const HOUR_MS = 3_600_000;

/**
 * Hourly funding prints over the last `days`, paged forward to now.
 * Refetches every 60s; aborts on `coin`/`days` change; `retry` restarts.
 */
export function useFundingHistory(
  coin: string,
  days: number,
): { points: FundingPoint[]; status: FundingStatus; retry: () => void } {
  const key = `${coin}:${days}`;
  const [attempt, setAttempt] = useState(0);
  const fullKey = `${key}:${attempt}`;
  const [state, setState] = useState<{
    key: string;
    coin: string;
    points: FundingPoint[];
    status: FundingStatus;
  } | null>(null);
  const retry = useCallback(() => setAttempt((current) => current + 1), []);

  useEffect(() => {
    const controller = new AbortController();
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | null = null;

    async function load() {
      try {
        const now = Date.now();
        const startTime = now - days * 24 * HOUR_MS;
        const points: FundingPoint[] = [];
        let cursor = startTime;
        // Page forward from the last row + 1 until `now` or a short page.
        for (;;) {
          const raw = await postInfo<unknown>(
            { type: "fundingHistory", coin, startTime: cursor, endTime: now },
            controller.signal,
          );
          if (cancelled) return;
          const rows = Array.isArray(raw) ? raw : [];
          let lastTime = cursor;
          for (const value of rows) {
            const row = asRecord(value);
            if (!row) continue;
            const time = num(row.time);
            const rate = num(row.fundingRate);
            if (time === null || rate === null) continue;
            points.push({
              time,
              rate,
              premium: num(row.premium) ?? 0,
            });
            lastTime = Math.max(lastTime, time);
          }
          if (rows.length < FUNDING_PAGE_SIZE) break;
          // A full page that doesn't move the cursor would page forever.
          if (lastTime <= cursor) throw new Error("funding page stalled");
          const next = lastTime + 1;
          if (next >= now) break;
          cursor = next;
        }
        const byTime = new Map<number, FundingPoint>();
        for (const point of points) {
          if (point.time >= startTime && point.time <= now)
            byTime.set(point.time, point);
        }
        if (cancelled) return;
        setState({
          key: fullKey,
          coin,
          points: [...byTime.values()].sort((a, b) => a.time - b.time),
          status: "ready",
        });
      } catch {
        if (cancelled || controller.signal.aborted) return;
        // A failed background refresh keeps the history already on screen, but
        // exposes the failure instead of reporting the refresh as ready.
        setState((prev) =>
          prev?.key === fullKey
            ? { ...prev, status: "error" }
            : { key: fullKey, coin, points: [], status: "error" },
        );
      }
      // Scheduled once this load settles, so an older one can't land last.
      if (!cancelled) timer = setTimeout(load, FUNDING_REFRESH_MS);
    }

    load();
    return () => {
      cancelled = true;
      controller.abort();
      if (timer) clearTimeout(timer);
    };
  }, [coin, days, fullKey]);

  const current = state?.key === fullKey ? state : null;
  // While a new range loads, the same coin's last history stays on screen.
  const stale = !current && state?.coin === coin ? state.points : [];
  return {
    points: current?.points ?? stale,
    status: current?.status ?? "loading",
    retry,
  };
}

/** Formatted `hh:mm:ss` until the next hourly funding print. */
export function useFundingCountdown(): string {
  const [left, setLeft] = useState("");

  useEffect(() => {
    const tick = () => {
      // Epoch hours, like funding payments: local hours drift in :30 zones.
      const total = Math.floor((HOUR_MS - (Date.now() % HOUR_MS)) / 1_000);
      const pad = (n: number) => String(n).padStart(2, "0");
      setLeft(
        `${pad(Math.floor(total / 3600))}:${pad(Math.floor(total / 60) % 60)}:${pad(total % 60)}`,
      );
    };
    tick();
    const timer = setInterval(tick, 1_000);
    return () => clearInterval(timer);
  }, []);

  return left;
}
