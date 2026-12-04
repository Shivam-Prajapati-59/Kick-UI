"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import TradingChart, { type UTCTimestamp } from "@/components/ui/trading-chart";
import type { Token } from "../data";
import { hash, createRng } from "../data";
import {
  DOWN_COLOR,
  UP_COLOR,
  VOLUME_DOWN,
  VOLUME_UP,
  defaultDataSource,
  useCandles,
  type MarketDataSource,
} from "../market";

const CHART_TIMEFRAMES = [
  { id: "1m", label: "1m" },
  { id: "5m", label: "5m" },
  { id: "15m", label: "15m" },
  { id: "1h", label: "1h" },
  { id: "4h", label: "4h" },
  { id: "1D", label: "1D" },
];

const SECONDS: Record<string, number> = {
  "1m": 60,
  "5m": 300,
  "15m": 900,
  "1h": 3600,
  "4h": 14400,
  "1D": 86400,
};

const VOLATILITY: Record<string, number> = {
  "1m": 0.0035,
  "5m": 0.006,
  "15m": 0.009,
  "1h": 0.014,
  "4h": 0.02,
  "1D": 0.035,
};

// Static snapshot time: the seed series must render the same on the server and
// the client, so it must not read the clock.
const SEED_TIME = Date.UTC(2026, 0, 1);

// Below lg the page stacks and the chart keeps a fixed plot height.
const MOBILE_HEIGHT = 420;
// The drawing-tools rail is a fixed ~384px column, so a shorter plot would let
// it stretch the card past the panel box.
const TOOLBAR_MIN_PLOT = 368;

interface Candle {
  time: UTCTimestamp;
  open: number;
  high: number;
  low: number;
  close: number;
}

interface Volume {
  time: UTCTimestamp;
  value: number;
  color: string;
}

/** Volume fills take the candle colour at 45% alpha. */
function tint(color: string, fallback: string) {
  if (/^#[0-9a-f]{6}$/i.test(color)) return `${color}73`;
  const match = color.match(
    /^rgba?\(\s*([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)(?:[,\s/]+[\d.]+%?)?\s*\)$/i,
  );
  if (match) return `rgba(${match[1]}, ${match[2]}, ${match[3]}, 0.45)`;
  return fallback;
}

/** Seeded random walk, rescaled so the final candle closes at token.price. */
function buildSeries(token: Token, timeframe: string) {
  const interval = SECONDS[timeframe] ?? 900;
  const volatility = VOLATILITY[timeframe] ?? 0.012;
  const rng = createRng(hash(`${token.id}:${timeframe}`));
  const count = 120;
  const end = Math.floor(SEED_TIME / 1000 / interval) * interval;
  const barVolume = (token.volume24h / count) * 0.35;

  const closes: number[] = [];
  let level = 1;
  for (let i = 0; i < count; i++) {
    level *= 1 + (rng() - 0.495) * volatility * 1.8;
    closes.push(level);
  }
  const scale = token.price / closes[count - 1];

  const candles: Candle[] = [];
  const volumes: Volume[] = [];
  for (let i = 0; i < count; i++) {
    const close = closes[i] * scale;
    const open =
      i === 0
        ? close * (1 - (rng() - 0.5) * volatility)
        : closes[i - 1] * scale;
    const high = Math.max(open, close) * (1 + rng() * volatility * 0.7);
    const low = Math.min(open, close) * (1 - rng() * volatility * 0.7);
    const time = (end - (count - 1 - i) * interval) as UTCTimestamp;
    candles.push({ time, open, high, low, close });
    volumes.push({
      time,
      value: Math.round(barVolume * (0.25 + rng() * 1.75)),
      color: close >= open ? VOLUME_UP : VOLUME_DOWN,
    });
  }

  return { candles, volumes };
}

export function ChartPanel({
  token,
  price,
  source,
}: {
  token: Token;
  price: number;
  source: MarketDataSource;
}) {
  const [timeframe, setTimeframe] = useState("15m");
  const wrapperRef = useRef<HTMLDivElement>(null);
  const chartRef = useRef<HTMLDivElement>(null);
  const heightRef = useRef(MOBILE_HEIGHT);
  const [height, setHeight] = useState(MOBILE_HEIGHT);
  const [drawingTools, setDrawingTools] = useState(false);
  const [colors, setColors] = useState({ up: UP_COLOR, down: DOWN_COLOR });

  useEffect(() => {
    const wrapper = wrapperRef.current;
    if (!wrapper) return;
    const sync = () => {
      const style = getComputedStyle(wrapper);
      const up = style.getPropertyValue("--terminal-long").trim() || UP_COLOR;
      const down =
        style.getPropertyValue("--terminal-short").trim() || DOWN_COLOR;
      setColors((current) =>
        current.up === up && current.down === down ? current : { up, down },
      );
    };
    sync();
    const observer = new MutationObserver(sync);
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["class", "style", "data-theme"],
    });
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    media.addEventListener("change", sync);
    return () => {
      observer.disconnect();
      media.removeEventListener("change", sync);
    };
  }, []);

  const {
    candles: liveCandles,
    volumes: liveVolumes,
    status: feedStatus,
  } = useCandles(source, token, timeframe, price);
  const usingLive = liveCandles.length > 0;

  const fallback = useMemo(
    () => buildSeries(token, timeframe),
    [token, timeframe],
  );

  // Real candles load from the data source; without them the seeded series renders
  // and only its last candle tracks the live price. Volume fills follow the
  // terminal's theme tokens.
  const { candles, volumes } = useMemo(() => {
    const recolor = (volume: Volume) =>
      volume.color === VOLUME_UP
        ? { ...volume, color: tint(colors.up, VOLUME_UP) }
        : volume.color === VOLUME_DOWN
          ? { ...volume, color: tint(colors.down, VOLUME_DOWN) }
          : volume;
    if (usingLive) {
      const candleDir = new Map(
        liveCandles.map((candle) => [candle.time, candle.close >= candle.open]),
      );
      const recolorLive = (volume: Volume) => {
        const fallbackUp = volume.color === VOLUME_UP;
        const fallbackDown = volume.color === VOLUME_DOWN;
        if (!fallbackUp && !fallbackDown) return volume;
        const up = candleDir.get(volume.time) ?? fallbackUp;
        return {
          ...volume,
          color: up
            ? tint(colors.up, VOLUME_UP)
            : tint(colors.down, VOLUME_DOWN),
        };
      };
      return {
        candles: liveCandles,
        volumes: liveVolumes.map(recolorLive),
      };
    }
    return {
      candles: fallback.candles,
      volumes: fallback.volumes.map(recolor),
    };
  }, [usingLive, liveCandles, liveVolumes, fallback, colors]);

  // On lg the middle grid column gives the wrapper a definite height, so the
  // plot fills whatever is left after the chart's own header and legend, which
  // are measured because they wrap onto more rows in a narrow column. Below lg
  // the panel is content-sized and the fixed height keeps the stack stable.
  // The drawing-tools rail only fits next to a tall enough desktop plot.
  useEffect(() => {
    const wrapper = wrapperRef.current;
    const chart = chartRef.current;
    if (!wrapper || !chart) return;
    const desktop = window.matchMedia("(min-width: 64rem)");
    const measure = () => {
      const available = wrapper.clientHeight;
      const chrome = chart.offsetHeight - heightRef.current;
      const plot =
        desktop.matches && available > 0
          ? Math.max(160, Math.floor(available - chrome))
          : MOBILE_HEIGHT;
      heightRef.current = plot;
      // Lets the layout's resize handle stop before the plot hits its floor.
      wrapper.dataset.minHeight = String(Math.ceil(chrome) + 160);
      setHeight(plot);
      setDrawingTools(desktop.matches && plot >= TOOLBAR_MIN_PLOT);
    };
    const observer = new ResizeObserver(measure);
    observer.observe(wrapper);
    observer.observe(chart);
    desktop.addEventListener("change", measure);
    measure();
    return () => {
      observer.disconnect();
      desktop.removeEventListener("change", measure);
    };
  }, []);

  return (
    <div
      ref={wrapperRef}
      className="flex flex-col lg:relative lg:min-h-0 lg:flex-1"
    >
      <div ref={chartRef} className="lg:absolute lg:inset-x-0 lg:top-0">
        <TradingChart
          candles={candles}
          volumes={volumes}
          dataKey={`${token.id}:${timeframe}:${usingLive ? "live" : "seed"}`}
          symbol={token.symbol}
          // The default feed is Hyperliquid perpetuals, not spot.
          quote={source === defaultDataSource ? "USD perp" : "USD"}
          upColor={colors.up}
          downColor={colors.down}
          timeframes={CHART_TIMEFRAMES}
          activeTimeframe={timeframe}
          onTimeframeChange={setTimeframe}
          feedStatus={feedStatus}
          showDrawingTools={drawingTools}
          height={height}
        />
      </div>
    </div>
  );
}
