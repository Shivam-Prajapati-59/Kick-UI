"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import TradingChart, { type UTCTimestamp } from "@/components/ui/trading-chart";
import { intervals, seedMarkets } from "../data";
import { concreteColor } from "../primitives";
import {
  DOWN_COLOR,
  UP_COLOR,
  VOLUME_DOWN,
  VOLUME_UP,
  useCandles,
  type Market,
} from "../market";

// Below lg the page stacks and the chart keeps a fixed plot height.
const MOBILE_HEIGHT = 360;
// The drawing-tools rail is a fixed ~384px column, so a shorter plot would let
// it stretch the card past the panel box.
const TOOLBAR_MIN_PLOT = 368;

interface Volume {
  time: UTCTimestamp;
  value: number;
  color: string;
}

/** Volume fills take the candle colour at 45% alpha when it is a hex token. */
function tint(color: string, fallback: string) {
  return /^#[0-9a-f]{6}$/i.test(color) ? `${color}73` : fallback;
}

/** A price line drawn in a theme colour (resolved from the terminal's CSS vars). */
export interface ChartLine {
  price: number;
  tone: "long" | "short" | "accent" | "subtle";
  title?: string;
  style?: "solid" | "dashed";
}

export function ChartPanel({
  market,
  interval,
  onIntervalChange,
  lines,
}: {
  market: Market;
  interval: string;
  onIntervalChange: (id: string) => void;
  lines?: ChartLine[];
}) {
  const wrapperRef = useRef<HTMLDivElement>(null);
  const chartRef = useRef<HTMLDivElement>(null);
  const heightRef = useRef(MOBILE_HEIGHT);
  const [height, setHeight] = useState(MOBILE_HEIGHT);
  const [drawingTools, setDrawingTools] = useState(false);
  const [colors, setColors] = useState({
    up: UP_COLOR,
    down: DOWN_COLOR,
    accent: "#516af6",
    subtle: "#9899a3",
  });

  useEffect(() => {
    const wrapper = wrapperRef.current;
    if (!wrapper) return;
    const sync = () => {
      const style = getComputedStyle(wrapper);
      const read = (name: string, fallback: string) =>
        concreteColor(style.getPropertyValue(name).trim(), fallback);
      const up = read("--terminal-long", UP_COLOR);
      const down = read("--terminal-short", DOWN_COLOR);
      const accent = read("--terminal-accent", "#516af6");
      const subtle = read("--muted-foreground", "#9899a3");
      setColors((current) =>
        current.up === up &&
        current.down === down &&
        current.accent === accent &&
        current.subtle === subtle
          ? current
          : { up, down, accent, subtle },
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
    status,
    source,
    revision,
  } = useCandles(market.coin, interval);

  // Live volumes recolor from the feed and colours alone, so mark-only updates
  // reuse the memoized array; the seeded series is the only one following the mark.
  const liveTintedVolumes = useMemo(
    () =>
      liveVolumes.map((volume) =>
        volume.color === VOLUME_UP
          ? { ...volume, color: tint(colors.up, VOLUME_UP) }
          : volume.color === VOLUME_DOWN
            ? { ...volume, color: tint(colors.down, VOLUME_DOWN) }
            : volume,
      ),
    [liveVolumes, colors],
  );

  // While the seeded series renders, its last bar tracks the live mark so the
  // chart never looks frozen next to the market bar.
  const { candles, volumes } = useMemo(() => {
    const recolor = (volume: Volume) =>
      volume.color === VOLUME_UP
        ? { ...volume, color: tint(colors.up, VOLUME_UP) }
        : volume.color === VOLUME_DOWN
          ? { ...volume, color: tint(colors.down, VOLUME_DOWN) }
          : volume;
    if (source !== "seed") {
      return { candles: liveCandles, volumes: liveTintedVolumes };
    }
    const seedLast = liveCandles[liveCandles.length - 1];
    const lastVolume = liveVolumes[liveVolumes.length - 1];
    if (!seedLast || !lastVolume)
      return { candles: liveCandles, volumes: liveVolumes };
    const price = market.markPx;
    // A market without its own seed gets a generic series around 1, so the
    // whole of it moves to the mark.
    const scale = seedMarkets.some((item) => item.coin === market.coin)
      ? 1
      : price / seedLast.close;
    const history = liveCandles.map((candle) => ({
      ...candle,
      open: candle.open * scale,
      high: candle.high * scale,
      low: candle.low * scale,
      close: candle.close * scale,
    }));
    const last = history[history.length - 1];
    return {
      candles: [
        ...history.slice(0, -1),
        {
          ...last,
          close: price,
          high: Math.max(last.high, price),
          low: Math.min(last.low, price),
        },
      ],
      volumes: [
        ...liveVolumes.slice(0, -1),
        { ...lastVolume, color: price >= last.open ? VOLUME_UP : VOLUME_DOWN },
      ].map(recolor),
    };
  }, [
    source,
    liveCandles,
    liveVolumes,
    liveTintedVolumes,
    market.coin,
    market.markPx,
    colors,
  ]);

  // On lg the grid cell gives the wrapper a definite height, so the plot fills
  // whatever is left after the chart's own header and legend, which are
  // measured because they wrap onto more rows in a narrow column. Below lg the
  // panel is content-sized and the fixed height keeps the stack stable.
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

  const priceLines = useMemo(
    () =>
      lines?.map((line) => ({
        price: line.price,
        title: line.title,
        style: line.style,
        color:
          line.tone === "long"
            ? colors.up
            : line.tone === "short"
              ? colors.down
              : line.tone === "accent"
                ? colors.accent
                : colors.subtle,
      })),
    [lines, colors],
  );

  // Spot pairs show as BASE / QUOTE; perps as NAME / USD.
  const spotPair = market.kind === "spot" ? market.name.split("/") : null;
  return (
    <div
      ref={wrapperRef}
      className="flex flex-col lg:relative lg:min-h-0 lg:flex-1"
    >
      <div ref={chartRef} className="lg:absolute lg:inset-x-0 lg:top-0">
        <TradingChart
          candles={candles}
          volumes={volumes}
          dataKey={`${market.coin}:${interval}:${source}:${revision}`}
          symbol={spotPair ? spotPair[0] : (market.name ?? market.coin)}
          quote={spotPair?.[1] ?? "USD"}
          upColor={colors.up}
          downColor={colors.down}
          timeframes={intervals}
          activeTimeframe={interval}
          onTimeframeChange={onIntervalChange}
          feedStatus={status}
          showDrawingTools={drawingTools}
          height={height}
          priceLines={priceLines}
          showChartToolbar
        />
      </div>
    </div>
  );
}
