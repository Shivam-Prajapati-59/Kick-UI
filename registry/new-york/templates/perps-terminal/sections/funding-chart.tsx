"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  ColorType,
  createChart,
  HistogramSeries,
  type IChartApi,
  type ISeriesApi,
  type MouseEventParams,
  type UTCTimestamp,
} from "lightweight-charts";
import {
  DOWN_COLOR,
  UP_COLOR,
  useFundingHistory,
  type FundingPoint,
  type Market,
} from "../market";
import {
  concreteColor,
  formatFunding,
  Panel,
  Segmented,
  Signed,
} from "../primitives";

type Range = "1D" | "7D" | "30D";
type Unit = "1h" | "8h" | "APR";

const RANGES: { id: Range; label: string; days: number }[] = [
  { id: "1D", label: "1D", days: 1 },
  { id: "7D", label: "7D", days: 7 },
  { id: "30D", label: "30D", days: 30 },
];

// Hourly rate ×1, ×8 or annualized ×24×365.
const UNITS: { id: Unit; label: string; scale: number }[] = [
  { id: "1h", label: "1h", scale: 1 },
  { id: "8h", label: "8h", scale: 8 },
  { id: "APR", label: "APR", scale: 24 * 365 },
];

const STATS = [
  { key: "current", label: "Latest print" },
  { key: "average", label: "Average" },
  { key: "min", label: "Min" },
  { key: "max", label: "Max" },
] as const;

const GRID_COLOR = "rgba(140, 160, 190, 0.12)";

interface ChartColors {
  up: string;
  down: string;
  muted: string;
}

const INITIAL_COLORS: ChartColors = {
  up: UP_COLOR,
  down: DOWN_COLOR,
  muted: "#9899a3",
};

function legendTime(sec: number): string {
  return new Date(sec * 1000).toLocaleString("en-US", {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
    timeZone: "UTC",
  });
}

interface Bar {
  time: UTCTimestamp;
  value: number;
  color: string;
}

export function FundingChart({ market }: { market: Market }) {
  // Spot markets never start history requests; only perps render the chart.
  if (market.kind === "spot") {
    return (
      <Panel className="flex min-h-[240px] flex-1 flex-col items-center justify-center">
        <p className="text-muted-foreground text-sm">
          Spot markets have no funding.
        </p>
      </Panel>
    );
  }
  return <PerpFundingChart market={market} />;
}

function PerpFundingChart({ market }: { market: Market }) {
  const [range, setRange] = useState<Range>("7D");
  const [unit, setUnit] = useState<Unit>("1h");
  const days = RANGES.find((r) => r.id === range)?.days ?? 7;
  const scale = UNITS.find((u) => u.id === unit)?.scale ?? 1;
  const { points, status, retry } = useFundingHistory(market.coin, days);

  const wrapperRef = useRef<HTMLDivElement>(null);
  const chartContainerRef = useRef<HTMLDivElement>(null);
  const chartRef = useRef<IChartApi | null>(null);
  const seriesRef = useRef<ISeriesApi<"Histogram"> | null>(null);
  const [colors, setColors] = useState<ChartColors>(INITIAL_COLORS);
  // Hover keeps only the timestamp; the value derives from current bars.
  const [hover, setHover] = useState<number | null>(null);

  /* ---- chart setup (once) ---- */
  useEffect(() => {
    const container = chartContainerRef.current;
    if (!container) return;
    const chart = createChart(container, {
      width: container.clientWidth,
      height: Math.max(240, container.clientHeight),
      layout: {
        background: { type: ColorType.Solid, color: "transparent" },
        textColor: INITIAL_COLORS.muted,
      },
      grid: {
        vertLines: { color: GRID_COLOR },
        horzLines: { color: GRID_COLOR },
      },
      rightPriceScale: { borderVisible: false },
      timeScale: {
        timeVisible: true,
        secondsVisible: false,
        borderVisible: false,
      },
      localization: { locale: "en-US" },
    });
    const series = chart.addSeries(HistogramSeries, {
      base: 0,
      priceFormat: {
        type: "custom",
        minMove: 0.0001,
        formatter: (price: number) => `${price.toFixed(4)}%`,
      },
    });
    chartRef.current = chart;
    seriesRef.current = series;
    chart.subscribeCrosshairMove((param: MouseEventParams) => {
      if (!param.point || param.time === undefined) {
        setHover(null);
        return;
      }
      setHover(Number(param.time));
    });
    return () => {
      chart.remove();
      chartRef.current = null;
      seriesRef.current = null;
    };
  }, []);

  /* ---- resolve theme colors (CSS vars are not readable by canvas) ---- */
  useEffect(() => {
    const wrapper = wrapperRef.current;
    if (!wrapper) return;
    const sync = () => {
      const style = getComputedStyle(wrapper);
      const up = concreteColor(
        style.getPropertyValue("--terminal-long").trim(),
        UP_COLOR,
      );
      const down = concreteColor(
        style.getPropertyValue("--terminal-short").trim(),
        DOWN_COLOR,
      );
      const muted = concreteColor(
        style.getPropertyValue("--muted-foreground").trim(),
        "#9899a3",
      );
      setColors((current) =>
        current.up === up && current.down === down && current.muted === muted
          ? current
          : { up, down, muted },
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

  /* ---- fill container; ResizeObserver keeps the chart sized ---- */
  useEffect(() => {
    const wrapper = chartContainerRef.current;
    if (!wrapper) return;
    const observer = new ResizeObserver((entries) => {
      const chart = chartRef.current;
      if (!chart) return;
      const rect = entries[0]?.contentRect;
      const width = rect?.width ?? wrapper.clientWidth;
      const height = rect?.height ?? wrapper.clientHeight;
      chart.applyOptions({
        width: Math.floor(width),
        height: Math.max(1, Math.floor(height)),
      });
    });
    observer.observe(wrapper);
    return () => observer.disconnect();
  }, []);

  /* ---- recolor + retheme ---- */
  useEffect(() => {
    const chart = chartRef.current;
    if (!chart) return;
    chart.applyOptions({ layout: { textColor: colors.muted } });
  }, [colors.muted]);

  /* ---- data ---- */
  const bars = useMemo<Bar[]>(() => {
    const out: Bar[] = [];
    for (const point of points) {
      const value = point.rate * scale * 100;
      out.push({
        time: Math.floor(point.time / 1000) as UTCTimestamp,
        value,
        color: value >= 0 ? colors.up : colors.down,
      });
    }
    out.sort((a, b) => a.time - b.time);
    // lightweight-charts rejects duplicate timestamps
    return out.filter((bar, i) => i === 0 || bar.time > out[i - 1].time);
  }, [points, scale, colors.up, colors.down]);

  // Clear the tooltip when the hovered timestamp is no longer in the bars.
  const hoveredBar =
    hover !== null ? bars.find((bar) => bar.time === hover) : undefined;

  // Only a new market or range refits; refreshes, unit and theme changes keep
  // the viewport the user panned or zoomed to.
  const needsFit = useRef(true);
  useEffect(() => {
    needsFit.current = true;
  }, [market.coin, days]);

  useEffect(() => {
    seriesRef.current?.setData(bars);
    // Until "ready" the bars still belong to the previous range.
    if (!needsFit.current || status !== "ready" || bars.length === 0) return;
    chartRef.current?.timeScale().fitContent();
    needsFit.current = false;
  }, [bars, status]);

  // A range change keeps the previous bars, dimmed, until the new ones land.
  const updating = status === "loading" && points.length > 0;
  const notice =
    status === "loading"
      ? "Loading funding history…"
      : status === "error"
        ? "Funding history unavailable."
        : points.length === 0
          ? "No funding history in this range."
          : "";

  /* ---- stats over range, in chosen unit ---- */
  const stats = useMemo(() => {
    // While the newly selected range is pending, the previous points must not
    // be presented as this range's stats.
    if (updating || points.length === 0) return null;
    const rates = points.map((p: FundingPoint) => p.rate * scale);
    const current = rates[rates.length - 1];
    const average = rates.reduce((sum, r) => sum + r, 0) / rates.length;
    return {
      current,
      average,
      min: Math.min(...rates),
      max: Math.max(...rates),
    };
  }, [points, scale, updating]);

  return (
    <Panel className="@container flex h-full min-h-[240px] min-w-0 flex-col">
      <div className="border-border flex flex-wrap items-center justify-between gap-2 border-b px-3 py-2">
        <Segmented
          label="Funding range"
          options={RANGES.map(({ id, label }) => ({ id, label }))}
          value={range}
          onChange={setRange}
        />
        <Segmented
          label="Funding unit"
          options={UNITS.map(({ id, label }) => ({ id, label }))}
          value={unit}
          onChange={setUnit}
        />
      </div>

      {/* Always four cells in a fixed grid, so loading and longer APR values
          never change the row's height. */}
      <dl className="grid grid-cols-2 gap-x-4 gap-y-1 px-3 py-2 text-xs whitespace-nowrap tabular-nums @lg:grid-cols-4">
        {STATS.map(({ key, label }) => (
          <div key={key} className="flex min-w-0 gap-1.5">
            <dt className="text-muted-foreground">{label}</dt>
            <dd>
              {stats ? (
                <Signed value={stats[key]}>{formatFunding(stats[key])}</Signed>
              ) : (
                <span className="text-muted-foreground">—</span>
              )}
            </dd>
          </div>
        ))}
      </dl>

      <div ref={wrapperRef} className="relative min-h-[240px] flex-1">
        <div
          ref={chartContainerRef}
          className={`absolute inset-0 transition-opacity duration-150 motion-reduce:transition-none ${
            updating ? "opacity-50" : ""
          }`}
        />
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center gap-2">
          {/* Always mounted, so each new text is announced. Over dimmed bars
              the loading text is for screen readers only. */}
          <p
            role="status"
            className={
              updating ? "sr-only" : "text-muted-foreground text-center text-sm"
            }
          >
            {notice}
          </p>
          {status === "error" ? (
            <button
              type="button"
              onClick={retry}
              className="border-border bg-muted hover:bg-muted/80 text-foreground pointer-events-auto rounded-md border px-2.5 py-1 text-xs font-medium transition-colors outline-none focus-visible:outline-2 focus-visible:outline-(--terminal-accent) focus-visible:outline-solid"
            >
              Retry
            </button>
          ) : null}
        </div>
        {hoveredBar && status === "ready" ? (
          <div className="bg-popover border-border pointer-events-none absolute top-1 left-1 z-10 rounded-md border px-2 py-1 text-xs tabular-nums shadow-sm">
            <span className="text-muted-foreground mr-2">
              {legendTime(hoveredBar.time)}
            </span>
            <Signed value={hoveredBar.value}>
              {hoveredBar.value.toFixed(4)}%
            </Signed>
          </div>
        ) : null}
      </div>
    </Panel>
  );
}
