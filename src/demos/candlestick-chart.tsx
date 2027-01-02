"use client";

import { useEffect, useState, type ReactNode } from "react";
import { ChartCandlestick, ChartNoAxesColumn } from "lucide-react";
import {
  CandlestickChart,
  type Candle,
  type CandlePalette,
} from "@registry/new-york/components/candlestick-chart/candlestick-chart";
import { candlePalettes } from "@registry/new-york/components/candlestick-chart/candlestick-chart-palettes";
import { useLiveCandles } from "@registry/new-york/components/candlestick-chart/candlestick-chart-feed";
import { ChartPaletteBar } from "./shared/chart-palette-bar";
import { COINS, CoinIcon, CoinTabs } from "./shared/coin-tabs";
import { DemoStateSwitcher } from "./shared/demo-state-switcher";

const NO_CANDLES: Candle[] = [];
const STATES = ["ready", "loading", "failed", "empty"] as const;
type State = (typeof STATES)[number];

function ChartToggle({
  label,
  pressed,
  onPressedChange,
  children,
}: {
  label: string;
  pressed: boolean;
  onPressedChange: (pressed: boolean) => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      aria-pressed={pressed}
      onClick={() => onPressedChange(!pressed)}
      className="text-muted-foreground hover:text-foreground aria-pressed:bg-muted aria-pressed:text-foreground focus-visible:outline-ring grid h-8 w-8 cursor-pointer place-items-center rounded-full transition-[color,background-color,scale] duration-150 outline-none focus-visible:outline-2 focus-visible:outline-solid active:scale-[0.97] motion-reduce:transition-none"
    >
      {children}
    </button>
  );
}

/**
 * Live demo: real candles for four coins from the Binance public feed. The chart
 * renders immediately and covers the first fetch with its own loading state,
 * so no prices are invented here.
 */
export default function CandlestickChartDemo() {
  const [coin, setCoin] = useState(COINS[0]);
  const feed = useLiveCandles({ symbol: `${coin.symbol}USDT` });
  const [state, setState] = useState<State>("ready");
  const [retrying, setRetrying] = useState(false);

  // "Try again" in the shown failed state loads for a moment, then succeeds.
  useEffect(() => {
    if (!retrying) return;
    const timer = setTimeout(() => {
      setRetrying(false);
      setState("ready");
    }, 1200);
    return () => clearTimeout(timer);
  }, [retrying]);

  const shown =
    state === "ready"
      ? feed
      : {
          ...feed,
          candles: NO_CANDLES,
          live: false,
          status: state === "empty" ? ("ready" as const) : state,
          onRetry: () => {
            setState("loading");
            setRetrying(true);
          },
        };
  const [volume, setVolume] = useState(false);
  const [hollow, setHollow] = useState(false);
  const [palette, setPalette] = useState<CandlePalette | "custom">("neon");
  const [custom, setCustom] = useState({ up: "#22d3ee", down: "#f97316" });
  const colors =
    palette === "custom"
      ? { upColor: custom.up, downColor: custom.down }
      : { palette };

  return (
    <div className="flex w-full max-w-[760px] flex-col items-center gap-3">
      <div className="flex w-full flex-wrap items-center justify-between gap-y-1">
        <CoinTabs value={coin} onValueChange={setCoin} />
        <ChartPaletteBar
          palettes={candlePalettes}
          prefix="cc"
          value={palette}
          onValueChange={setPalette}
          custom={custom}
          onCustomChange={setCustom}
        />
      </div>
      <CandlestickChart
        symbol={coin.symbol}
        quote="USDT"
        icon={<CoinIcon coin={coin} size={28} />}
        height={260}
        visibleCandles={48}
        showVolume={volume}
        candleStyle={hollow ? "hollow" : "solid"}
        actions={
          <>
            <ChartToggle
              label="Volume"
              pressed={volume}
              onPressedChange={setVolume}
            >
              <ChartNoAxesColumn className="h-4 w-4" />
            </ChartToggle>
            <ChartToggle
              label="Hollow candles"
              pressed={hollow}
              onPressedChange={setHollow}
            >
              <ChartCandlestick className="h-4 w-4" />
            </ChartToggle>
          </>
        }
        {...colors}
        {...shown}
      />
      <DemoStateSwitcher
        value={state}
        onChange={(next) => {
          setRetrying(false);
          setState(next);
        }}
        options={STATES}
      />
    </div>
  );
}
