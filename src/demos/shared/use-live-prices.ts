"use client";

import { useEffect, useMemo, useState } from "react";

interface PricePoint {
  time: number;
  price: number;
}

const REST = "https://data-api.binance.vision/api/v3/klines";
const SOCKET = "wss://data-stream.binance.vision/stream?streams=";

/** Binance candle size and how many cover each timeframe. */
const RANGES: Record<string, [interval: string, limit: number]> = {
  "1H": ["5m", 12],
  "1D": ["2h", 12],
  "1W": ["12h", 14],
  "1M": ["3d", 10],
  "1Y": ["1M", 12],
  All: ["1M", 1000],
};
export const TIMEFRAMES = Object.keys(RANGES);

async function loadHistory(
  symbol: string,
  timeframe: string,
  signal: AbortSignal,
): Promise<PricePoint[]> {
  const [interval, limit] = RANGES[timeframe];
  const response = await fetch(
    `${REST}?symbol=${symbol}USDT&interval=${interval}&limit=${limit}`,
    { signal: AbortSignal.any([signal, AbortSignal.timeout(10_000)]) },
  );
  if (!response.ok) throw new Error(`Binance replied ${response.status}`);
  const rows = (await response.json()) as [
    openTime: number,
    open: string,
    high: string,
    low: string,
    close: string,
    volume: string,
    closeTime: number,
  ][];
  if (rows.length === 0) throw new Error("No prices");
  // Starts at the first open; the last candle is still running, so it ends now.
  return [
    { time: rows[0][0] / 1000, price: Number(rows[0][1]) },
    ...rows.map((row) => ({
      time: Math.round(Math.min(row[6], Date.now()) / 1000),
      price: Number(row[4]),
    })),
  ];
}

/** Real prices for the Price Chart demo, from Binance's public market data. */
export function useLivePrices({
  symbols,
  symbol,
  timeframe,
}: {
  /** Every coin the visitor can pick. Keep the array outside the component. */
  symbols: string[];
  symbol: string;
  timeframe: string;
}) {
  const [history, setHistory] = useState<Record<string, PricePoint[]>>({});
  const [failedKey, setFailedKey] = useState("");
  const [attempt, setAttempt] = useState(0);
  const [latest, setLatest] = useState<Record<string, number>>({});
  const key = `${symbol} ${timeframe}`;

  // The other coins' first day, so switching never starts from nothing.
  useEffect(() => {
    const controller = new AbortController();
    for (const other of symbols)
      loadHistory(other, "1D", controller.signal)
        .then((points) =>
          setHistory((all) => ({ ...all, [`${other} 1D`]: points })),
        )
        .catch(() => {});
    return () => controller.abort();
  }, [symbols]);

  // The chosen line, refreshed each minute so new points keep arriving.
  useEffect(() => {
    const controller = new AbortController();
    const load = () => {
      if (document.visibilityState === "hidden") return;
      loadHistory(symbol, timeframe, controller.signal)
        .then((points) => {
          setHistory((all) => ({ ...all, [key]: points }));
          setFailedKey("");
        })
        .catch(() => {
          if (!controller.signal.aborted) setFailedKey(key);
        });
    };
    load();
    const timer = setInterval(load, 60_000);
    document.addEventListener("visibilitychange", load);
    return () => {
      controller.abort();
      clearInterval(timer);
      document.removeEventListener("visibilitychange", load);
    };
  }, [symbol, timeframe, key, attempt]);

  // About one price a second for every coin, over one connection.
  useEffect(() => {
    let socket: WebSocket | null = null;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const close = () => {
      clearTimeout(timer);
      if (socket) socket.onclose = null;
      socket?.close();
      socket = null;
    };
    const connect = () => {
      close();
      if (document.visibilityState === "hidden") return;
      socket = new WebSocket(
        SOCKET +
          symbols
            .map((item) => `${item.toLowerCase()}usdt@miniTicker`)
            .join("/"),
      );
      socket.onmessage = (event) => {
        const { data } = JSON.parse(String(event.data)) as {
          data?: { s?: string; c?: string };
        };
        const price = Number(data?.c);
        if (!data?.s || !(price > 0)) return;
        const coin = data.s.replace(/USDT$/, "");
        setLatest((all) => ({ ...all, [coin]: price }));
      };
      socket.onclose = () => (timer = setTimeout(connect, 3000));
    };
    connect();
    document.addEventListener("visibilitychange", connect);
    return () => {
      document.removeEventListener("visibilitychange", connect);
      close();
    };
  }, [symbols]);

  // Until this timeframe arrives, another one of the same coin stays dimmed.
  const points =
    history[key] ??
    Object.entries(history).find(([name]) =>
      name.startsWith(`${symbol} `),
    )?.[1];
  const price = latest[symbol];
  const data = useMemo(() => {
    if (!points) return [];
    if (price === undefined) return points;
    return [...points.slice(0, -1), { ...points[points.length - 1], price }];
  }, [points, price]);

  return {
    data,
    status: history[key]
      ? ("ready" as const)
      : failedKey === key
        ? ("failed" as const)
        : ("loading" as const),
    onRetry: () => {
      setFailedKey("");
      setAttempt(attempt + 1);
    },
  };
}
