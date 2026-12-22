"use client";

import { useEffect, useRef, useState } from "react";
import type {
  CandlestickData,
  HistogramData,
  UTCTimestamp,
} from "lightweight-charts";
import {
  TradingChart,
  type Drawing,
  type TradingFeedStatus,
} from "@registry/new-york/components/trading-chart/trading-chart";
import { DemoStateSwitcher } from "./shared/demo-state-switcher";
import {
  fetchHistory,
  subscribeKlines,
} from "@registry/new-york/components/trading-chart/live-feed";
import type { OhlcvDataset } from "@registry/new-york/components/trading-chart/market-data";

const STATES = ["ready", "loading", "failed"] as const;

interface LiveBar {
  candle: CandlestickData<UTCTimestamp>;
  volume: HistogramData<UTCTimestamp>;
}

function upsert<T extends { time: UTCTimestamp }>(list: T[], entry: T): T[] {
  const last = list[list.length - 1];
  if (!last || entry.time > last.time) return [...list, entry];
  if (entry.time === last.time) return [...list.slice(0, -1), entry];
  return list;
}

/**
 * Live demo: streams real BTC/USDT klines from Binance (REST history +
 * websocket with indefinite reconnect). No simulated data — the chart's loading
 * state shows until the first history arrives, and its failed state when
 * history cannot be fetched at all.
 */
export default function TradingChartDemo() {
  const [timeframeId, setTimeframeId] = useState("1H");
  const [base, setBase] = useState<OhlcvDataset | null>(null);
  const [liveBar, setLiveBar] = useState<LiveBar | null>(null);
  const [feedStatus, setFeedStatus] = useState<TradingFeedStatus>("connecting");
  const [failed, setFailed] = useState(false);
  const [retryCount, setRetryCount] = useState(0);
  const [preview, setPreview] = useState<(typeof STATES)[number]>("ready");
  const [drawingsByTf, setDrawingsByTf] = useState<Record<string, Drawing[]>>(
    {},
  );
  const liveBarRef = useRef<LiveBar | null>(null);

  const candles =
    base == null
      ? []
      : liveBar != null
        ? upsert(base.candles, liveBar.candle)
        : base.candles;
  const volumes =
    base == null || base.volumes.length === 0
      ? []
      : liveBar != null
        ? upsert(base.volumes, liveBar.volume)
        : base.volumes;

  const resetLive = () => {
    liveBarRef.current = null;
    setLiveBar(null);
  };

  const switchTimeframe = (id: string) => {
    if (id === timeframeId) return;
    setBase(null);
    resetLive();
    setFailed(false);
    setFeedStatus("connecting");
    setTimeframeId(id);
  };

  useEffect(() => {
    let cancelled = false;
    let unsubscribe: (() => void) | null = null;
    let retryTimer: ReturnType<typeof setTimeout> | null = null;
    let attempt = 0;
    let missedBars = false;
    const controller = new AbortController();

    // Candles that closed while the socket was down never arrive as ticks.
    const backfill = () => {
      fetchHistory(timeframeId, controller.signal)
        .then((real) => {
          if (!cancelled) setBase(real);
        })
        .catch(() => {
          // Keep the chart as it is; the live bar still updates.
        });
    };

    const pushTick = (
      candle: CandlestickData<UTCTimestamp>,
      volume: HistogramData<UTCTimestamp>,
    ) => {
      if (cancelled) return;
      const prevLive = liveBarRef.current;
      if (prevLive && candle.time < prevLive.candle.time) return;
      if (prevLive && prevLive.candle.time < candle.time) {
        // New interval: fold the finalized bar into history so its live
        // values are kept instead of snapping back to the fetched ones.
        const finalized = prevLive;
        setBase((prevDataset) => {
          if (!prevDataset) return prevDataset;
          return {
            ...prevDataset,
            candles: upsert(prevDataset.candles, finalized.candle),
            volumes: upsert(prevDataset.volumes, finalized.volume),
          };
        });
      }
      const next = { candle, volume };
      liveBarRef.current = next;
      setLiveBar(next);
    };

    const connect = () => {
      if (cancelled) return;
      try {
        unsubscribe = subscribeKlines(timeframeId, {
          onTick: (tick) => {
            if (cancelled) return;
            attempt = 0;
            setFeedStatus("live");
            pushTick(tick.candle, tick.volume);
            if (missedBars) {
              missedBars = false;
              backfill();
            }
          },
          onDisconnect: () => {
            if (cancelled) return;
            unsubscribe = null;
            missedBars = true;
            // Reconnect forever with capped backoff; the last dataset stays
            // visible (frozen) with a connecting dot meanwhile.
            setFeedStatus("connecting");
            const delay = Math.min(2000 * 2 ** attempt, 30000);
            attempt += 1;
            retryTimer = setTimeout(connect, delay);
          },
        });
      } catch {
        setFeedStatus("connecting");
        retryTimer = setTimeout(connect, 2000);
      }
    };

    fetchHistory(timeframeId, controller.signal)
      .then((real) => {
        if (cancelled) return;
        setBase(real);
        resetLive();
        connect();
      })
      .catch(() => {
        if (!cancelled) setFailed(true);
      });

    return () => {
      cancelled = true;
      controller.abort();
      if (retryTimer) clearTimeout(retryTimer);
      unsubscribe?.();
    };
  }, [timeframeId, retryCount]);

  // The switcher overrides what the feed itself is doing.
  const status =
    preview !== "ready" || base != null
      ? preview
      : failed
        ? "failed"
        : "loading";

  const retry = () => {
    setPreview("ready");
    if (!failed) return;
    setFailed(false);
    setFeedStatus("connecting");
    setRetryCount((count) => count + 1);
  };

  return (
    <div className="flex w-full flex-col items-center gap-3">
      <TradingChart
        status={status}
        onRetry={retry}
        candles={candles}
        volumes={volumes}
        dataKey={`${timeframeId}:${base?.candles[0]?.time ?? 0}`}
        symbol="BTC"
        quote="USD"
        logoSrc="https://assets.coingecko.com/coins/images/1/large/bitcoin.png"
        activeTimeframe={timeframeId}
        onTimeframeChange={switchTimeframe}
        feedStatus={feedStatus}
        drawings={drawingsByTf[timeframeId] ?? []}
        onDrawingsChange={(next) =>
          setDrawingsByTf((prev) => ({ ...prev, [timeframeId]: next }))
        }
      />
      <DemoStateSwitcher
        value={preview}
        onChange={setPreview}
        options={STATES}
      />
    </div>
  );
}
