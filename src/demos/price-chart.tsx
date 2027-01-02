"use client";

import { useEffect, useState } from "react";
import {
  PriceChart,
  type PricePalette,
  type PricePoint,
} from "@registry/new-york/components/price-chart/price-chart";
import { pricePalettes } from "@registry/new-york/components/price-chart/price-chart-palettes";
import { ChartPaletteBar } from "./shared/chart-palette-bar";
import { COINS, CoinTabs } from "./shared/coin-tabs";
import { DemoStateSwitcher } from "./shared/demo-state-switcher";
import { TIMEFRAMES, useLivePrices } from "./shared/use-live-prices";

/** The amounts owned are made up; the prices are live. */
const TOKENS = [
  {
    symbol: "BTC",
    name: "Bitcoin",
    holdings: 2.61627,
    viewBox: "5 5 22 22",
    glyph: "-rotate-[14deg]",
    path: "M23.189 14.02c.314-2.096-1.283-3.223-3.465-3.975l.708-2.84-1.728-.43-.69 2.765c-.454-.114-.92-.22-1.385-.326l.695-2.783L15.596 6l-.708 2.839c-.376-.086-.746-.17-1.104-.26l.002-.009-2.384-.595-.46 1.846s1.283.294 1.256.312c.7.175.826.638.805 1.006l-.806 3.235c.048.012.11.03.18.057l-.183-.045-1.13 4.532c-.086.212-.303.531-.793.41.018.025-1.256-.313-1.256-.313l-.858 1.978 2.25.561c.418.105.828.215 1.231.318l-.715 2.872 1.727.43.708-2.84c.472.127.93.245 1.378.357l-.706 2.828 1.728.43.715-2.866c2.948.558 5.164.333 6.097-2.333.752-2.146-.037-3.385-1.588-4.192 1.13-.26 1.98-1.003 2.207-2.538zm-3.95 5.538c-.533 2.147-4.148.986-5.32.695l.95-3.805c1.172.293 4.929.872 4.37 3.11zm.535-5.569c-.487 1.953-3.495.96-4.47.717l.86-3.45c.975.243 4.118.696 3.61 2.733z",
  },
  {
    symbol: "ETH",
    name: "Ethereum",
    holdings: 14.208,
    viewBox: "-3 -3 30 30",
    glyph: "",
    path: "M11.944 17.97 4.58 13.62 11.943 24l7.37-10.38-7.372 4.35h.003zM12.056 0 4.69 12.223l7.365 4.354 7.365-4.35L12.056 0z",
  },
  {
    symbol: "SOL",
    name: "Solana",
    holdings: 186.4,
    viewBox: "-3 -3 30 30",
    glyph: "",
    path: "M6 4h16l-4 4H2zM2 10h16l4 4H6zM6 16h16l-4 4H2z",
  },
  {
    symbol: "BNB",
    name: "BNB",
    holdings: 52.75,
    viewBox: "-4 -4 32 32",
    glyph: "",
    path: "M16.624 13.9202l2.7175 2.7154-7.353 7.353-7.353-7.352 2.7175-2.7164 4.6355 4.6595 4.6356-4.6595zm4.6366-4.6366L24 12l-2.7154 2.7164L18.5682 12l2.6924-2.7164zm-9.272.001l2.7163 2.6914-2.7164 2.7174v-.001L9.2721 12l2.7164-2.7154zm-9.2722-.001L5.4088 12l-2.6914 2.6924L0 12l2.7164-2.7164zM11.9885.0115l7.353 7.329-2.7174 2.7154-4.6356-4.6356-4.6355 4.6595-2.7174-2.7154 7.353-7.353z",
  },
];
type Token = (typeof TOKENS)[number];

/** Coin logo in one colour, so the four match each other and the card. */
function CoinLogo({ token, className }: { token: Token; className: string }) {
  return (
    <span
      className={`bg-foreground text-background grid place-items-center rounded-full ${className}`}
    >
      <svg
        aria-hidden="true"
        viewBox={token.viewBox}
        className={`h-[68%] w-[68%] fill-current ${token.glyph}`}
      >
        <path d={token.path} />
      </svg>
    </span>
  );
}

const SYMBOLS = TOKENS.map((token) => token.symbol);
const NO_PRICES: PricePoint[] = [];
const STATES = ["ready", "loading", "failed", "empty"] as const;
type State = (typeof STATES)[number];

export default function PriceChartDemo() {
  const [coin, setCoin] = useState(COINS[0]);
  const [timeframe, setTimeframe] = useState("1D");
  const [palette, setPalette] = useState<PricePalette | "custom">("ember");
  const [custom, setCustom] = useState({ up: "#22d3ee", down: "#f97316" });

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

  const token = TOKENS.find((item) => item.symbol === coin.symbol)!;

  const live = useLivePrices({
    symbols: SYMBOLS,
    symbol: token.symbol,
    timeframe,
  });
  const shown =
    state === "ready"
      ? live
      : {
          data: NO_PRICES,
          status: state === "empty" ? ("ready" as const) : state,
          onRetry: () => {
            setState("loading");
            setRetrying(true);
          },
        };

  return (
    <div className="flex w-full max-w-[420px] flex-col items-center gap-4">
      <CoinTabs value={coin} onValueChange={setCoin} />
      <PriceChart
        name={token.name}
        symbol={token.symbol}
        icon={
          <CoinLogo
            token={token}
            className="h-8 w-8 @sm:h-[38px] @sm:w-[38px]"
          />
        }
        holdings={token.holdings}
        timeframes={TIMEFRAMES}
        timeframe={timeframe}
        onTimeframeChange={setTimeframe}
        {...shown}
        {...(palette === "custom"
          ? { upColor: custom.up, downColor: custom.down }
          : { palette })}
      />
      <ChartPaletteBar
        palettes={pricePalettes}
        prefix="pc"
        value={palette}
        onValueChange={setPalette}
        custom={custom}
        onCustomChange={setCustom}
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
