"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { MotionConfig } from "motion/react";
import DepositModal from "@/components/ui/deposit-modal";
import {
  closePosition as simulateClose,
  estimateOrder,
  liquidationPrice,
  useAccount,
  type MarketCtx,
  type OrderInput,
  type TerminalAccount,
} from "./engine";
import { OrderTicket } from "./sections/order-ticket";
import { AccountPanel } from "./sections/account-panel";
import { PositionsTabs } from "./sections/positions-tabs";
import { OrderBook } from "./sections/order-book";
import { StatusBar } from "./sections/status-bar";
import { Toasts, type Toast } from "./sections/toasts";
import { Nav } from "./sections/nav";
import { MarketBar } from "./sections/market-bar";
import { type ChartLine } from "./sections/chart-panel";
import { ChartTabs } from "./sections/chart-tabs";
import { useAssetCtx, useMarkets, useOrderBook, type Market } from "./market";
import { brand, defaultCoin } from "./data";
import { formatPrice, formatSize, PanelBoundary } from "./primitives";

// Both blocks below are the rebrand point: `themeVars` sets the light-mode
// terminal colors, `darkThemeVars` remaps the shadcn tokens the sections and
// the chart read, so every surface follows the same palette in dark mode.
// Both are classes: an inline style would outrank the `dark:` overrides.
const themeVars =
  "[--terminal-accent:oklch(0.586_0.210_270.8)] [--terminal-long:oklch(0.542_0.150_149.3)] [--terminal-short:oklch(0.582_0.192_37.7)] [--terminal-subtle:oklch(0.545_0.015_285.9)]";

const darkThemeVars =
  "dark:[--background:oklch(0.125_0.027_287.3)] dark:[--card:oklch(0.183_0.018_289.6)] dark:[--popover:oklch(0.183_0.018_289.6)] dark:[--muted:oklch(0.204_0.026_287.4)] dark:[--border:oklch(0.862_0.038_277.3_/_0.10)] dark:[--input:oklch(0.862_0.038_277.3_/_0.10)] dark:[--foreground:oklch(0.976_0_0)] dark:[--card-foreground:oklch(0.976_0_0)] dark:[--popover-foreground:oklch(0.976_0_0)] dark:[--muted-foreground:oklch(0.685_0.015_281.4)] dark:[--secondary:oklch(0.204_0.026_287.4)] dark:[--secondary-foreground:oklch(0.976_0_0)] dark:[--primary-foreground:oklch(0.976_0_0)] dark:[--ring:oklch(0.586_0.210_270.8)] dark:[--terminal-accent:oklch(0.586_0.210_270.8)] dark:[--terminal-long:oklch(0.733_0.197_149.3)] dark:[--terminal-short:oklch(0.693_0.202_37.7)] dark:[--terminal-subtle:oklch(0.613_0.014_266.6)]";

// Demo data: a placeholder deposit address, not a real wallet.
const demoDepositAddress = "DemoDepositAddress1111111111111111111111111";

const DEFAULT_INTERVAL = "15m";
const ACCOUNT_STORAGE_KEY = "perps-terminal:account";

export interface PerpsTerminalProps {
  /** Market shown first, as a Hyperliquid coin id (`BTC`, `xyz:TSLA`, `@107`). */
  defaultCoin?: string;
  /** First chart timeframe: `1m`, `5m`, `15m`, `1h`, `4h` or `1d`. */
  defaultInterval?: string;
  /** Your exchange account. Without it the terminal runs a simulated one. */
  account?: TerminalAccount;
  /** Opens your deposit flow. Without it Deposit opens the demo modal. */
  onDeposit?: () => void;
}

export default function PerpsTerminal({
  defaultCoin: initialCoin = defaultCoin,
  defaultInterval = DEFAULT_INTERVAL,
  account: externalAccount,
  onDeposit,
}: PerpsTerminalProps = {}) {
  const [coin, setCoin] = useState(initialCoin);
  const [interval, setInterval] = useState(defaultInterval);
  const [depositOpen, setDepositOpen] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [limitPx, setLimitPx] = useState<number | null>(null);
  const depositTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const depositRef = useRef<(amount: number) => void>(() => {});

  useEffect(() => {
    return () => {
      if (depositTimer.current) clearTimeout(depositTimer.current);
    };
  }, []);

  const openDemoDeposit = useCallback(() => setDepositOpen(true), []);

  // The ticket applies a picked price on change, so clear it once applied to
  // let the same price be picked again.
  useEffect(() => {
    if (limitPx === null) return;
    const timer = setTimeout(() => setLimitPx(null));
    return () => clearTimeout(timer);
  }, [limitPx]);

  // A new market starts with a fresh ticket: no carried-over limit price.
  const selectCoin = useCallback((next: string) => {
    setCoin(next);
    setLimitPx(null);
  }, []);

  // Simulates the deposit landing: credits $1,000 and closes the modal.
  const refreshDeposit = useCallback(() => {
    setRefreshing(true);
    if (depositTimer.current) clearTimeout(depositTimer.current);
    depositTimer.current = setTimeout(() => {
      depositRef.current(1000);
      setRefreshing(false);
      setDepositOpen(false);
    }, 900);
  }, []);

  const markets = useMarkets();
  const market: Market =
    markets.markets.find((item) => item.coin === coin) ?? markets.markets[0];
  const activeCoin = market?.coin ?? coin;
  const { ctx } = useAssetCtx(activeCoin);
  const live = ctx ? { ...market, ...ctx } : market;

  // Marks and funding for every listed market drive the simulated account;
  // the selected market uses its live context.
  const marks = useMemo(() => {
    const next: Record<string, number> = {};
    for (const item of markets.markets) next[item.coin] = item.markPx;
    next[live.coin] = live.markPx;
    return next;
  }, [markets.markets, live.coin, live.markPx]);
  // Seed and outdated prices stay on screen through `marks` but never reach the
  // account: fills, stops, liquidations and the saved snapshot must not move on
  // a market whose group has no current data.
  const accountMarks = useMemo(() => {
    const next: Record<string, number> = {};
    for (const item of markets.markets) {
      if (item.fresh) next[item.coin] = marks[item.coin];
    }
    return next;
  }, [markets.markets, marks]);
  const fundingRates = useMemo(() => {
    const next: Record<string, number> = {};
    for (const item of markets.markets) next[item.coin] = item.funding;
    next[live.coin] = live.funding;
    return next;
  }, [markets.markets, live.coin, live.funding]);
  const names = useMemo(() => {
    const next: Record<string, string> = {};
    for (const item of markets.markets) next[item.coin] = item.name;
    return next;
  }, [markets.markets]);
  const szDecimals = useMemo(() => {
    const next: Record<string, number> = {};
    for (const item of markets.markets) next[item.coin] = item.szDecimals;
    return next;
  }, [markets.markets]);

  // The simulated account always runs (hooks can't be conditional) but is
  // ignored, and never saved or seeded, when an exchange account is passed.
  const demo = !externalAccount;
  const simulated = useAccount(
    accountMarks,
    fundingRates,
    demo ? ACCOUNT_STORAGE_KEY : undefined,
  );
  const account: TerminalAccount = externalAccount ?? simulated;
  // A supplied `onDeposit` always wins; without one a real account hides
  // Deposit and the simulated one opens the demo modal.
  const openDeposit = onDeposit ?? (demo ? openDemoDeposit : undefined);
  useEffect(() => {
    depositRef.current = simulated.deposit;
  }, [simulated.deposit]);

  // Seed example positions and history once live prices arrive, so the demo
  // is priced from real marks rather than seeds. It never replaces the
  // user's trades.
  const { loadDemo } = simulated;
  const demoRequested = useRef(false);
  useEffect(() => {
    if (!demo || demoRequested.current || markets.status !== "live") return;
    demoRequested.current = true;
    loadDemo(markets.markets);
  }, [demo, markets.status, markets.markets, loadDemo]);

  // Chart lines for the selected market: entry, liquidation, TP/SL, orders.
  const lines = useMemo(() => {
    const result: ChartLine[] = [];
    const position = account.state.positions.find((p) => p.coin === activeCoin);
    if (position) {
      result.push({ price: position.entryPx, tone: "accent", title: "Entry" });
      const liq = liquidationPrice(position, account.state, marks);
      if (liq != null)
        result.push({ price: liq, tone: "short", title: "Liq." });
      if (position.tp)
        result.push({
          price: position.tp,
          tone: "long",
          title: "TP",
          style: "dashed",
        });
      if (position.sl)
        result.push({
          price: position.sl,
          tone: "short",
          title: "SL",
          style: "dashed",
        });
    }
    for (const order of account.state.openOrders) {
      if (order.coin !== activeCoin) continue;
      const stop = "kind" in order && String(order.kind).startsWith("stop");
      const trigger = "triggerPx" in order ? order.triggerPx : undefined;
      result.push({
        price:
          (stop && typeof trigger === "number" ? trigger : order.limitPx) ?? 0,
        tone: "subtle",
        title: stop ? "Stop" : "Limit",
        style: "dashed",
      });
    }
    return result;
  }, [account.state, activeCoin, marks]);

  // Toasts for new fills and cancels.
  const [toasts, setToasts] = useState<Toast[]>([]);
  const dismissToast = useCallback(
    (id: string) => setToasts((current) => current.filter((t) => t.id !== id)),
    [],
  );
  const [prevAccount, setPrevAccount] = useState(account.state);
  if (prevAccount !== account.state) {
    const before = prevAccount;
    const after = account.state;
    setPrevAccount(after);
    // The demo seed (its fills have `demo-` ids) and a restored account are
    // history, not news.
    const seeding =
      (before.fills.length === 0 &&
        after.fills.some((f) => f.id.startsWith("demo-"))) ||
      after === simulated.restored;
    if (!seeding) {
      const knownFills = new Set(before.fills.map((f) => f.id));
      const wasCanceled = new Set(
        before.orders.filter((o) => o.status === "canceled").map((o) => o.id),
      );
      const next: Toast[] = [];
      for (const fill of after.fills) {
        if (knownFills.has(fill.id)) continue;
        const title =
          fill.reason === "tp"
            ? "Take profit hit"
            : fill.reason === "sl"
              ? "Stop loss hit"
              : fill.reason === "liquidation"
                ? "Liquidated"
                : fill.reason === "close"
                  ? demo && after.positions.some((p) => p.coin === fill.coin)
                    ? "Position reduced"
                    : "Position closed"
                  : "Order filled";
        next.push({
          id: fill.id,
          tone:
            fill.reason === "liquidation" || fill.side === "short"
              ? "short"
              : "long",
          title,
          body: `${fill.side === "long" ? "Long" : "Short"} ${formatSize(fill.size, szDecimals[fill.coin] ?? 2)} ${names[fill.coin] ?? fill.coin} @ ${formatPrice(fill.px)}`,
        });
      }
      for (const order of after.orders) {
        if (order.status !== "canceled" || wasCanceled.has(order.id)) continue;
        next.push({
          id: `cancel-${order.id}`,
          tone: "neutral",
          title: "Order canceled",
          body: order.reason ?? `${order.coin} ${order.side}`,
        });
      }
      if (next.length > 0)
        setToasts((current) => [...next, ...current].slice(0, 4));
    }
  }

  // Live price in the tab title; the original title comes back on unmount.
  useEffect(() => {
    const original = document.title;
    return () => {
      document.title = original;
    };
  }, []);
  useEffect(() => {
    if (!(live.markPx > 0)) return;
    document.title = `${formatPrice(live.markPx)} · ${live.name}${live.kind === "spot" ? "" : "-USD"} · ${brand.name}`;
  }, [live.markPx, live.name, live.kind]);

  // Execution walks a real L2 snapshot. Seed depth stays display-only:
  // without a live book `book` is withheld, an explicit signal that makes
  // the engine simulate fills from the market's own mark, so synthetic
  // prices never execute an order.
  const { bids, asks, status } = useOrderBook(activeCoin);
  const book = useMemo(
    () => (status === "live" ? { bids, asks } : undefined),
    [bids, asks, status],
  );

  const ctxFor = useCallback(
    (target: string): MarketCtx => {
      const item = markets.markets.find((m) => m.coin === target);
      return {
        markPx: marks[target] ?? item?.markPx ?? 0,
        maxLeverage: item?.maxLeverage ?? 1,
        szDecimals: item?.szDecimals,
        book: target === activeCoin ? book : undefined,
      };
    },
    [markets.markets, marks, activeCoin, book],
  );

  const { place, close, cancel, setTpSl } = account;
  // Adapter constraint: `place` runs only after `estimateOrder` passes on
  // the same `orderCtx`, so an external venue is validated against this
  // local book and cannot rest on liquidity the book does not show.
  const placeOrder = useCallback(
    (input: OrderInput, orderCtx: MarketCtx) => {
      const error = estimateOrder(account.state, input, orderCtx).error;
      if (error) return error;
      place(input, orderCtx);
      return undefined;
    },
    [account.state, place],
  );
  const closePosition = useCallback(
    (target: string, fraction?: number) => {
      const orderCtx = ctxFor(target);
      // The simulated close is pure, so a no-op can be reported up front.
      const now = Date.now();
      if (
        demo &&
        simulateClose(account.state, target, orderCtx, now, fraction) ===
          account.state
      ) {
        // The engine rounds a partial close down to whole lots.
        const held = account.state.positions.find((p) => p.coin === target);
        const belowLot =
          held !== undefined &&
          fraction !== undefined &&
          fraction < 1 &&
          orderCtx.szDecimals !== undefined &&
          held.size * fraction < 10 ** -orderCtx.szDecimals;
        const toast: Toast = {
          id: `unfilled-${target}-${now}`,
          tone: "neutral",
          title: "Nothing filled",
          body: !(orderCtx.markPx > 0)
            ? "Market unavailable"
            : belowLot
              ? "Close size is below one lot"
              : "No liquidity within max slippage",
        };
        setToasts((current) => [toast, ...current].slice(0, 4));
        return;
      }
      close(target, orderCtx, fraction);
    },
    [account.state, close, ctxFor, demo],
  );

  return (
    <MotionConfig reducedMotion="user">
      <div
        id="top"
        className={`${themeVars} ${darkThemeVars} bg-background text-foreground flex min-h-dvh w-full min-w-0 flex-col font-[family-name:var(--font-terminal,inherit)] text-sm font-medium lg:h-dvh lg:min-h-0 lg:overflow-hidden`}
      >
        <Nav
          equity={account.summary.equity}
          demo={demo}
          onDeposit={openDeposit}
        />

        <main className="grid grid-cols-[minmax(0,1fr)] gap-2 p-2 lg:min-h-0 lg:flex-1 lg:grid-cols-[minmax(0,1fr)_280px_320px] lg:grid-rows-[auto_minmax(0,1fr)_260px] xl:grid-cols-[minmax(0,1fr)_300px_340px]">
          {/* The market bar heads the chart column only, so the book and the
              ticket run up to the nav. */}
          <div className="border-border relative z-20 min-w-0 rounded-xl border lg:col-start-1 lg:row-start-1">
            <PanelBoundary label="The market bar">
              <MarketBar
                markets={markets.markets}
                coin={coin}
                onSelectCoin={selectCoin}
                ctx={ctx}
              />
            </PanelBoundary>
          </div>
          <div
            id="chart"
            className="flex flex-col lg:col-start-1 lg:row-start-2 lg:min-h-0"
          >
            <PanelBoundary label="The chart">
              <ChartTabs
                market={live}
                interval={interval}
                onIntervalChange={setInterval}
                lines={lines}
              />
            </PanelBoundary>
          </div>

          <div className="min-h-0 lg:col-start-2 lg:row-span-2 lg:row-start-1">
            <PanelBoundary label="The order book">
              <OrderBook
                coin={live.coin}
                label={live.name}
                szDecimals={live.szDecimals}
                onPickPrice={setLimitPx}
              />
            </PanelBoundary>
          </div>

          <div className="[scrollbar-width:none] lg:col-start-3 lg:row-span-3 lg:row-start-1 lg:min-h-0 lg:overflow-y-auto">
            <PanelBoundary label="The order ticket">
              <OrderTicket
                key={live.coin}
                kind={live.kind}
                label={live.name}
                marks={marks}
                coin={live.coin}
                szDecimals={live.szDecimals}
                maxLeverage={live.maxLeverage}
                noCross={live.noCross}
                markPx={live.markPx}
                book={book}
                account={account.state}
                available={account.summary.available}
                limitPx={limitPx}
                onPlace={placeOrder}
              />
            </PanelBoundary>
            <div className="mt-2">
              <AccountPanel
                summary={account.summary}
                balance={account.state.balance}
                onDeposit={openDeposit}
                onReset={demo ? simulated.reset : undefined}
              />
            </div>
          </div>

          <div className="min-h-[240px] lg:col-span-2 lg:col-start-1 lg:row-start-3 lg:min-h-0">
            <PanelBoundary label="Positions and history">
              <PositionsTabs
                account={account.state}
                marks={marks}
                szDecimals={szDecimals}
                onClose={closePosition}
                onCancel={cancel}
                onSetTpSl={setTpSl}
                onSelectCoin={selectCoin}
                names={names}
              />
            </PanelBoundary>
          </div>
        </main>

        <StatusBar status={markets.status} />

        <DepositModal
          open={depositOpen}
          onOpenChange={(open) => {
            setDepositOpen(open);
            if (!open) {
              if (depositTimer.current) clearTimeout(depositTimer.current);
              depositTimer.current = null;
              setRefreshing(false);
            }
          }}
          address={demoDepositAddress}
          amount="1,000.00"
          amountLabel="Demo deposit"
          token={{
            symbol: "USDC",
            iconUrl:
              "https://assets.coingecko.com/coins/images/6319/standard/USDC.png",
          }}
          network={{
            name: "Solana",
            iconUrl:
              "https://assets.coingecko.com/coins/images/4128/standard/solana.png",
          }}
          minDeposit="10"
          onRefresh={refreshDeposit}
          isRefreshing={refreshing}
        />
        <Toasts items={toasts} onDismiss={dismissToast} />
      </div>
    </MotionConfig>
  );
}
