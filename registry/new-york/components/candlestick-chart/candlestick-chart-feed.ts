"use client";

import { useEffect, useState } from "react";
import { upsertCandle, type Candle } from "./candlestick-chart-utils";

export type CandleInterval = "1m" | "5m" | "15m" | "1h" | "4h" | "1d";
export type CandleFeedStatus = "loading" | "ready" | "reconnecting" | "failed";

const INTERVALS: CandleInterval[] = ["1m", "5m", "15m", "1h", "4h", "1d"];

type Options = {
  /** Binance pair, e.g. "ETHUSDT". @default "BTCUSDT" */
  symbol?: string;
  /** Timeframes the user can pick. @default all six */
  timeframes?: CandleInterval[];
  /** Timeframe shown first. @default "1h" */
  defaultTimeframe?: CandleInterval;
  /** Candles to load and keep. @default 72 */
  limit?: number;
};
type Entry = { candles: Candle[]; status: "live" | "reconnecting" | "failed" };
type State = {
  entries: Record<string, Entry>;
  last: string | null;
  retry: number;
};
type Result = {
  candles: Candle[];
  status: CandleFeedStatus;
  live: true;
  onRetry: () => void;
  timeframes: CandleInterval[];
  timeframe: CandleInterval;
  onTimeframeChange: (timeframe: string) => void;
};
const REST_BASE = "https://data-api.binance.vision/api/v3/klines";
const WS_BASE = "wss://data-stream.binance.vision/ws";

function numberValue(value: unknown): number | null {
  if (typeof value !== "string" && typeof value !== "number") return null;
  if (typeof value === "string" && value.trim() === "") return null;
  const number = Number(value);
  return Number.isFinite(number) ? number : null;
}

function parseCandle(value: unknown): Candle | null {
  let values: unknown[];
  if (Array.isArray(value)) values = value;
  else {
    if (typeof value !== "object" || value === null) return null;
    const message = value as { e?: unknown; k?: unknown };
    if (
      message.e !== "kline" ||
      typeof message.k !== "object" ||
      message.k === null
    )
      return null;
    const k = message.k as Record<string, unknown>;
    values = [k.t, k.o, k.h, k.l, k.c, k.v];
  }
  if (values.length < 6) return null;
  const numbers = values.slice(0, 6).map(numberValue);
  if (numbers.length < 6 || numbers.includes(null)) return null;
  const [timeMs, open, high, low, close, volume] = numbers as number[];
  return { time: Math.floor(timeMs / 1000), open, high, low, close, volume };
}

/** Adds a tick unless the loaded candle is newer (volume only ever grows). */
function applyTick(candles: Candle[], tick: Candle, limit: number): Candle[] {
  const last = candles.at(-1);
  if (last?.time === tick.time && (tick.volume ?? 0) < (last.volume ?? 0))
    return candles;
  return upsertCandle(candles, tick, limit);
}

const withEntry = (
  previous: State,
  key: string,
  entry: Entry,
  shown = false,
): State => ({
  ...previous,
  entries: { ...previous.entries, [key]: entry },
  last: shown ? key : previous.last,
});

async function fetchHistory(
  symbol: string,
  interval: CandleInterval,
  limit: number,
  signal: AbortSignal,
): Promise<Candle[]> {
  const query = new URLSearchParams({ symbol, interval, limit: String(limit) });
  const request = new AbortController();
  const abort = () => request.abort();
  signal.addEventListener("abort", abort, { once: true });
  if (signal.aborted) request.abort();
  const timer = setTimeout(abort, 10_000);
  try {
    const response = await fetch(`${REST_BASE}?${query}`, {
      signal: request.signal,
    });
    if (!response.ok)
      throw new Error(`Kline request failed: ${response.status}`);
    const rows: unknown = await response.json();
    if (!Array.isArray(rows)) throw new Error("Malformed kline response");
    return rows
      .map(parseCandle)
      .filter((candle): candle is Candle => candle !== null)
      .slice(-limit);
  } finally {
    clearTimeout(timer);
    signal.removeEventListener("abort", abort);
  }
}

/** Live Binance candles. Spread the result onto CandlestickChart. */
export function useLiveCandles({
  symbol = "BTCUSDT",
  timeframes = INTERVALS,
  defaultTimeframe = "1h",
  limit = 72,
}: Options = {}): Result {
  const [interval, setTimeframe] = useState(defaultTimeframe);
  const normalizedSymbol = symbol.toUpperCase();
  const safeLimit = Math.max(1, Math.floor(limit));
  const key = `${normalizedSymbol}:${interval}:${safeLimit}`;
  const [state, setState] = useState<State>({
    entries: {},
    last: null,
    retry: 0,
  });
  const hasCachedCandles = Boolean(state.entries[key]?.candles.length);
  const retry = () => {
    setState((current) => {
      if (current.entries[key]?.status !== "failed") return current;
      const entries = { ...current.entries };
      delete entries[key];
      return { ...current, entries, retry: current.retry + 1 };
    });
  };
  useEffect(() => {
    let stopped = false;
    let socket: WebSocket | null = null;
    let reconnectTimer: ReturnType<typeof setTimeout> | null = null;
    let frame: number | null = null;
    let backoff = 0;
    let missedHistory = false;
    const pending = new Map<number, Candle>();
    const controller = new AbortController();
    let hasHistory = hasCachedCandles;
    const update = (change: (previous: State) => State) => {
      if (!stopped) setState(change);
    };
    const schedule = (callback: () => void) => {
      if (reconnectTimer) clearTimeout(reconnectTimer);
      reconnectTimer = setTimeout(
        callback,
        Math.min(2000 * 2 ** backoff, 30000),
      );
      backoff += 1;
    };

    const closeSocket = () => {
      if (!socket) return;
      const closing = socket;
      socket = null;
      closing.onclose = null;
      closing.onerror = null;
      closing.onmessage = null;
      try {
        closing.close();
      } catch {
        /* already closed */
      }
    };
    async function fetchAndStore() {
      try {
        const history = await fetchHistory(
          normalizedSymbol,
          interval,
          safeLimit,
          controller.signal,
        );
        if (stopped) return;
        hasHistory = true;
        backoff = 0;
        update((previous) => {
          let candles = history;
          if (history.length)
            for (const candle of previous.entries[key]?.candles ?? [])
              candles = applyTick(candles, candle, safeLimit);
          return withEntry(previous, key, { candles, status: "live" }, true);
        });
        if (pending.size && frame === null)
          frame = requestAnimationFrame(flush);
      } catch {
        if (stopped || controller.signal.aborted) return;
        update((previous) =>
          withEntry(previous, key, {
            candles: previous.entries[key]?.candles ?? [],
            status: hasHistory ? "reconnecting" : "failed",
          }),
        );
        if (hasHistory)
          schedule(() => {
            void fetchAndStore();
            if (!socket) connect();
          });
        else {
          if (reconnectTimer) clearTimeout(reconnectTimer);
          reconnectTimer = null;
          closeSocket();
        }
      }
    }
    const scheduleReconnect = (reconnect: () => void) => {
      missedHistory = true;
      schedule(reconnect);
    };
    const flush = () => {
      frame = null;
      // Ticks wait for the first history, then go on top of it.
      if (!hasHistory) return;
      const batch = [...pending.values()].sort((a, b) => a.time - b.time);
      pending.clear();
      update((previous) => {
        const entry = previous.entries[key];
        if (!entry?.candles.length) return previous;
        let candles = entry.candles;
        for (const tick of batch) candles = applyTick(candles, tick, safeLimit);
        // Only a finished history load makes the feed live again.
        return withEntry(previous, key, { ...entry, candles }, true);
      });
    };
    function connect() {
      if (stopped || document.visibilityState === "hidden") return;
      closeSocket();
      try {
        const nextSocket = new WebSocket(
          `${WS_BASE}/${encodeURIComponent(normalizedSymbol.toLowerCase())}@kline_${interval}`,
        );
        socket = nextSocket;
        nextSocket.onmessage = (event: MessageEvent) => {
          if (stopped || socket !== nextSocket) return;
          try {
            const candle = parseCandle(
              JSON.parse(String(event.data)) as unknown,
            );
            if (!candle) return;
            backoff = 0;
            pending.set(candle.time, candle);
            if (frame === null) frame = requestAnimationFrame(flush);
            if (missedHistory) {
              missedHistory = false;
              void fetchAndStore();
            }
          } catch {
            // Ignore malformed frames.
          }
        };
        nextSocket.onclose = () => {
          if (
            stopped ||
            socket !== nextSocket ||
            document.visibilityState === "hidden"
          )
            return;
          socket = null;
          update((previous) =>
            withEntry(previous, key, {
              candles: previous.entries[key]?.candles ?? [],
              status: "reconnecting",
            }),
          );
          scheduleReconnect(connect);
        };
        nextSocket.onerror = () => nextSocket.close();
      } catch {
        scheduleReconnect(connect);
      }
    }
    const onVisibilityChange = () => {
      if (document.visibilityState === "hidden") {
        if (reconnectTimer) clearTimeout(reconnectTimer);
        reconnectTimer = null;
        closeSocket();
        return;
      }
      missedHistory = true;
      void fetchAndStore();
      connect();
    };
    document.addEventListener("visibilitychange", onVisibilityChange);
    connect();
    void fetchAndStore();
    return () => {
      stopped = true;
      controller.abort();
      document.removeEventListener("visibilitychange", onVisibilityChange);
      if (reconnectTimer) clearTimeout(reconnectTimer);
      if (frame !== null) cancelAnimationFrame(frame);
      pending.clear();
      closeSocket();
    };
    // The key and retry token own this effect; hasCachedCandles is only its starting value.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [interval, key, normalizedSymbol, safeLimit, state.retry]);

  const entry = state.entries[key];
  const shown = state.last?.startsWith(`${normalizedSymbol}:`)
    ? (state.entries[state.last]?.candles ?? [])
    : [];
  const hasCandles = Boolean(entry?.candles.length);
  return {
    candles: hasCandles ? entry.candles : shown,
    status: hasCandles
      ? entry.status === "live"
        ? "ready"
        : entry.status
      : entry?.status === "failed"
        ? "failed"
        : "loading",
    live: true,
    onRetry: retry,
    timeframes,
    timeframe: interval,
    onTimeframeChange: (next) => {
      const match = timeframes.find((value) => value === next);
      if (match) setTimeframe(match);
    },
  };
}
