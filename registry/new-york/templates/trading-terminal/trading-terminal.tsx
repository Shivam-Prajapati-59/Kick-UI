"use client";

import {
  useCallback,
  useDeferredValue,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import type { CSSProperties } from "react";
import { MotionConfig } from "motion/react";
import DepositModal from "@/components/ui/deposit-modal";
import {
  getTokenDetail,
  startingCash,
  tokens,
  feeRate,
  type ClosedPosition,
  type Fill,
  type Position,
  type Token,
} from "./data";
import {
  LiveQuotesContext,
  defaultDataSource,
  useLivePrices,
  useMarkets,
  type MarketDataSource,
} from "./market";
import { Nav } from "./sections/nav";
import { TokenList } from "./sections/token-list";
import { TokenHeader } from "./sections/token-header";
import { ChartPanel } from "./sections/chart-panel";
import { ChartDivider } from "./sections/chart-divider";
import { OrderPanel } from "./sections/order-panel";
import { TokenStats } from "./sections/token-stats";
import { Activity } from "./sections/activity";
import { Positions } from "./sections/positions";
import { StatusBar } from "./sections/status-bar";

// Both blocks below are the rebrand point: `themeVars` sets the light-mode
// terminal colors, `darkThemeVars` remaps the shadcn tokens the sections and
// the chart read, so every surface follows the same palette in dark mode.
// Both are classes: an inline style would outrank the `dark:` overrides.
const themeVars =
  "[--terminal-accent:#516af6] [--terminal-long:#04863a] [--terminal-short:#d34100] [--terminal-subtle:#6f6f79]";

const darkThemeVars =
  "dark:[--background:#060510] dark:[--card:#12111a] dark:[--popover:#12111a] dark:[--muted:#161522] dark:[--border:#cbd0eb1a] dark:[--input:#cbd0eb1a] dark:[--foreground:#f7f7f7] dark:[--card-foreground:#f7f7f7] dark:[--popover-foreground:#f7f7f7] dark:[--muted-foreground:#9899a3] dark:[--secondary:#161522] dark:[--secondary-foreground:#f7f7f7] dark:[--primary-foreground:#f7f7f7] dark:[--ring:#516af6] dark:[--terminal-accent:#516af6] dark:[--terminal-long:#21c95e] dark:[--terminal-short:#ff622e] dark:[--terminal-subtle:#80848d]";

const seedPrices: Record<string, number> = Object.fromEntries(
  tokens.map((token) => [token.id, token.price]),
);

// Demo data: a placeholder deposit address, not a real wallet.
const demoDepositAddress = "DemoDepositAddress1111111111111111111111111";

const ACCOUNT_STORAGE_KEY = "trading-terminal:account";
const DEMO_FILL_MS = 900;

/** A market order from the ticket or a quick buy. */
export type OrderRequest = Fill;

/** Execution details a backend may report for a filled order. */
export interface OrderResult {
  /** Actual fill price; defaults to the quoted price. */
  price?: number;
  /** Actual fill quantity in base units; defaults to the quoted amount. */
  amount?: number;
  /** Fee charged in USD; defaults to the quoted fee. */
  fee?: number;
  /** Position id assigned by the backend. */
  positionId?: string;
}

/** Settlement a backend may report when it closes a position. */
export interface CloseResult {
  /** Actual exit price; defaults to the mark at submission. */
  exit?: number;
  /** Realised PnL in USD; defaults to PnL computed from `exit`. */
  realisedPnl?: number;
}

/** Account state reported by a backend instead of the seeded demo account. */
export interface AccountSnapshot {
  cash: number;
  positions: Position[];
  closed?: ClosedPosition[];
}

export interface TradingTerminalProps {
  /** Token shown first when the URL has no `?token=`. @default the first token */
  defaultTokenId?: string;
  /**
   * Where prices, candles and market stats come from. Defaults to Hyperliquid
   * perpetual prices and candles and CoinGecko stats. Define it outside your
   * component; it is read on mount, so change the terminal's `key` to switch.
   */
  dataSource?: MarketDataSource;
  /**
   * Sends an order to your backend. Resolve when it fills and the terminal
   * books the position; return execution details to book the actual fill.
   * Throw an Error to show its message on the ticket. Without it, orders are
   * simulated and the account is a saved demo. The mode is read on mount: give
   * the terminal a new `key` to switch between demo and backend accounts.
   */
  onOrder?: (
    order: OrderRequest,
  ) => Promise<OrderResult | void> | OrderResult | void;
  /**
   * Closes a position on your backend; used with `onOrder`. Resolve when it
   * has closed; return the executed exit and PnL to record the settlement.
   * Throw an Error to keep it open and show the message.
   */
  onClosePosition?: (
    position: Position,
  ) => Promise<CloseResult | void> | CloseResult | void;
  /**
   * Reads cash and positions from your backend in place of the demo account.
   * Called on mount and after fills, closes and deposits, and replaces what
   * they returned; without it a backend account starts empty. Read once on mount: give the terminal a new
   * `key` to switch account readers.
   */
  onAccount?: () => Promise<AccountSnapshot> | AccountSnapshot;
  /** Opens your deposit flow. Without it Deposit opens the demo modal. */
  onDeposit?: () => void | Promise<void>;
}

interface StoredAccount {
  cash: number;
  positions: Position[];
  closed: ClosedPosition[];
  watchlist: string[];
}

const POSITION_NUMBERS = ["amount", "entry", "usd", "collateral"];
const CLOSED_NUMBERS = [...POSITION_NUMBERS, "exit", "realisedPnl"];

// One bad number in a saved or backend row would turn the cash balance into NaN.
function isStoredPosition(entry: unknown, numbers: string[]) {
  const row = entry as Record<string, unknown> | null;
  return (
    !!row &&
    [row.id, row.tokenId, row.symbol].every((v) => typeof v === "string") &&
    (row.side === "buy" || row.side === "sell") &&
    numbers.every((field) => Number.isFinite(row[field]))
  );
}

function readStoredAccount(): StoredAccount | null {
  try {
    const raw = window.localStorage.getItem(ACCOUNT_STORAGE_KEY);
    const value = raw ? (JSON.parse(raw) as StoredAccount) : null;
    return value &&
      Number.isFinite(value.cash) &&
      Array.isArray(value.positions) &&
      Array.isArray(value.closed) &&
      Array.isArray(value.watchlist)
      ? {
          ...value,
          positions: value.positions.filter((p) =>
            isStoredPosition(p, POSITION_NUMBERS),
          ),
          closed: value.closed.filter((p) =>
            isStoredPosition(p, CLOSED_NUMBERS),
          ),
        }
      : null;
  } catch {
    return null;
  }
}

const errorMessage = (error: unknown, fallback: string) =>
  error instanceof Error && error.message ? error.message : fallback;

const defaultWatchlist = () =>
  new Set(tokens.filter((t) => t.lists.includes("watchlist")).map((t) => t.id));

export default function TradingTerminal({
  defaultTokenId,
  dataSource = defaultDataSource,
  onOrder,
  onClosePosition,
  onAccount,
  onDeposit,
}: TradingTerminalProps = {}) {
  // Fixed for the mount: switching accounts mid-flight would mix demo cash,
  // positions and pending fills into a backend account. Use a new `key`.
  const [demo] = useState(() => !onOrder);
  // Fixed for the mount, like the data source: a mode change needs a new key.
  const [backendOrder] = useState(() => onOrder);
  const onOrderRef = useRef(onOrder);
  useEffect(() => {
    onOrderRef.current = onOrder;
  }, [onOrder]);
  // The demo account never reads a backend one.
  const [fetchAccount] = useState(() => (onOrder ? onAccount : undefined));
  // Fixed for the mount: one source's data never shows under another.
  const [source] = useState(dataSource);
  const [tokenId, setTokenId] = useState(() =>
    tokens.some((t) => t.id === defaultTokenId)
      ? (defaultTokenId as string)
      : tokens[0].id,
  );
  const [cash, setCash] = useState(() => (demo ? startingCash : 0));
  const [depositOpen, setDepositOpen] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [positions, setPositions] = useState<Position[]>([]);
  const [closed, setClosed] = useState<ClosedPosition[]>([]);
  const [accountReadFailed, setAccountReadFailed] = useState(false);
  const [pendingCloseIds, setPendingCloseIds] = useState<Set<string>>(
    new Set(),
  );
  const pendingCloseRef = useRef(new Set<string>());
  const [watchlist, setWatchlist] = useState<Set<string>>(defaultWatchlist);
  // Desktop activity-panel height; null keeps the default share of the column.
  const [activityHeight, setActivityHeight] = useState<number | null>(null);

  const toggleWatch = useCallback((id: string) => {
    setWatchlist((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }, []);

  const markets = useMarkets(tokens, source);
  const showCoinGeckoAttribution =
    source === defaultDataSource && Object.keys(markets).length > 0;
  const { prices: livePrices, quotes, status } = useLivePrices(tokens, source);

  // CoinGecko markets replace the seeds; anything it misses keeps its seed.
  const liveTokens = useMemo(
    () =>
      tokens.map((item) => {
        const quote = markets[item.id];
        if (!quote) return item;
        return {
          ...item,
          price: quote.price,
          change24h: quote.change24h ?? item.change24h,
          marketCap: quote.marketCap ?? item.marketCap,
          volume24h: quote.volume24h ?? item.volume24h,
          image: quote.image ?? item.image,
          supply: quote.supply || item.supply,
        };
      }),
    [markets],
  );

  // The list highlight follows `tokenId` at once; the panels follow the
  // deferred id, so the chart rebuild never blocks the highlight's glide.
  const activeId = useDeferredValue(tokenId);
  const token = useMemo(
    () => liveTokens.find((item) => item.id === activeId) ?? liveTokens[0],
    [liveTokens, activeId],
  );

  const prices = useMemo(
    () => ({
      ...Object.fromEntries(liveTokens.map((item) => [item.id, item.price])),
      ...livePrices,
    }),
    [liveTokens, livePrices],
  );

  const pricesRef = useRef(seedPrices);
  const positionsRef = useRef<Position[]>([]);
  const idCounter = useRef(0);
  const depositTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  // Single source of truth for cash: every fill, close and deposit debits or
  // credits through `updateCash`, so the check and the debit are atomic.
  const cashRef = useRef(demo ? startingCash : 0);
  // Cash held by orders that have not settled yet.
  const reservedRef = useRef(0);
  // Positions still open; pending closes are tracked separately.
  const openIds = useRef(new Set<string>());
  // Advanced by "Reset demo" so fills still in flight are dropped.
  const generationRef = useRef(0);
  // Set once the demo save or the first backend snapshot has been read.
  const hydrated = useRef(false);
  // Latest backend account reader; installed by the hydration effect.
  const refreshAccountRef = useRef<() => void>(() => {});
  const accountRequestId = useRef(0);
  const [notice, setNotice] = useState("");
  const noticeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  // Single helper for every cash change (fill, close, deposit): the ref is
  // updated synchronously, so the check and the debit are atomic.
  const updateCash = useCallback((delta: number) => {
    cashRef.current += delta;
    setCash(cashRef.current);
  }, []);
  const showNotice = useCallback((message: string) => {
    setNotice(message);
    if (noticeTimer.current) clearTimeout(noticeTimer.current);
    noticeTimer.current = setTimeout(() => setNotice(""), 3000);
  }, []);
  // A backend snapshot replaces the whole local ledger; ids keep counting
  // after it so the next simulated id cannot collide with a backend one.
  const applyAccount = useCallback((snapshot: AccountSnapshot) => {
    const nextCash = Number.isFinite(snapshot.cash) ? snapshot.cash : 0;
    cashRef.current = nextCash;
    setCash(nextCash);
    const list = (
      Array.isArray(snapshot.positions) ? snapshot.positions : []
    ).filter((p) => isStoredPosition(p, POSITION_NUMBERS));
    const closedList = (
      Array.isArray(snapshot.closed) ? snapshot.closed : []
    ).filter((p) => isStoredPosition(p, CLOSED_NUMBERS));
    setPositions(list);
    setClosed(closedList);
    openIds.current = new Set(list.map((p) => p.id));
    idCounter.current = Math.max(
      idCounter.current,
      ...[...list, ...closedList].map((p) => {
        const match = /^pos-(\d+)$/.exec(p.id);
        return match ? Number(match[1]) + 1 : 0;
      }),
    );
    hydrated.current = true;
  }, []);
  const columnRef = useRef<HTMLDivElement | null>(null);
  const headerRef = useRef<HTMLDivElement | null>(null);
  const activityRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    pricesRef.current = prices;
  }, [prices]);
  // A close awaits the backend; an add booked meanwhile must be seen after it.
  useEffect(() => {
    positionsRef.current = positions;
  }, [positions]);

  useEffect(() => {
    return () => {
      if (depositTimer.current) clearTimeout(depositTimer.current);
      if (noticeTimer.current) clearTimeout(noticeTimer.current);
    };
  }, []);

  // The divider leaves the chart at least ~300px below the token header.
  const chartRef = useRef<HTMLDivElement>(null);
  const activityBounds = useCallback(() => {
    if (
      typeof window === "undefined" ||
      !window.matchMedia("(min-width: 64rem)").matches
    )
      return null;
    const column = columnRef.current;
    const activity = activityRef.current;
    if (!column || !activity) return null;
    const current = activity.offsetHeight;
    const min = 140;
    // The chart publishes its smallest height (chrome + minimum plot).
    const chart = chartRef.current;
    const chartMin = Number(
      (chart?.firstElementChild as HTMLElement | null)?.dataset.minHeight,
    );
    const max = Math.max(
      min,
      chart && chartMin > 0
        ? current + chart.clientHeight - chartMin
        : column.clientHeight - (headerRef.current?.offsetHeight ?? 0) - 300,
    );
    return { current, min, max };
  }, []);

  // A shrunken window can leave a dragged panel taller than the column allows.
  useEffect(() => {
    if (activityHeight == null) return;
    const onResize = () => {
      const bounds = activityBounds();
      if (bounds && activityHeight > bounds.max) setActivityHeight(bounds.max);
    };
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, [activityHeight, activityBounds]);

  const openDemoDeposit = useCallback(() => setDepositOpen(true), []);
  const openDeposit = useCallback(() => {
    if (onDeposit) {
      // A backend deposit may land later; refresh once its flow settles.
      const refresh = () => refreshAccountRef.current();
      try {
        const done = onDeposit() as Promise<void> | undefined;
        if (done && typeof done.then === "function") {
          void done.then(refresh, refresh);
        } else {
          refresh();
        }
      } catch {
        refresh();
      }
      return;
    }
    // Backend mode has no demo cash to top up; never open the demo modal.
    if (!demo) return showNotice("Deposits need an onDeposit handler");
    openDemoDeposit();
  }, [onDeposit, demo, showNotice, openDemoDeposit]);

  // The demo account (cash, positions, history, watchlist) is saved in
  // localStorage. Backend mode reads `onAccount` instead: no demo snapshot is
  // restored or written there. Both load after mount so the first render
  // matches the server; saving waits until the demo save has loaded.
  useEffect(() => {
    if (demo) {
      const stored = readStoredAccount();
      queueMicrotask(() => {
        if (stored) {
          cashRef.current = stored.cash;
          setCash(stored.cash);
          openIds.current = new Set(stored.positions.map((p) => p.id));
          setPositions(stored.positions);
          setClosed(stored.closed);
          setWatchlist(new Set(stored.watchlist));
          // Position ids continue after the saved ones.
          idCounter.current =
            Math.max(
              -1,
              ...[...stored.positions, ...stored.closed].map(
                (p) => Number(p.id.replace("pos-", "")) || 0,
              ),
            ) + 1;
        }
        hydrated.current = true;
      });
      return;
    }
    if (!fetchAccount) {
      hydrated.current = true;
      return;
    }
    let cancelled = false;
    const load = () => {
      const id = ++accountRequestId.current;
      setAccountReadFailed(false);
      Promise.resolve()
        .then(() => fetchAccount())
        .then((snapshot) => {
          if (cancelled || id !== accountRequestId.current) return;
          if (!snapshot) throw new Error("Empty account response");
          applyAccount(snapshot);
          setAccountReadFailed(false);
        })
        .catch(() => {
          if (!cancelled && id === accountRequestId.current)
            setAccountReadFailed(true);
        })
        .finally(() => {
          if (!cancelled && id === accountRequestId.current) {
            hydrated.current = true;
          }
        });
    };
    refreshAccountRef.current = load;
    load();
    return () => {
      cancelled = true;
      accountRequestId.current += 1;
    };
  }, [demo, fetchAccount, applyAccount]);
  useEffect(() => {
    if (!demo || !hydrated.current) return;
    try {
      const account: StoredAccount = {
        cash,
        positions,
        closed,
        watchlist: [...watchlist],
      };
      window.localStorage.setItem(ACCOUNT_STORAGE_KEY, JSON.stringify(account));
    } catch {
      // Private mode can refuse storage; the account still works in memory.
    }
  }, [demo, cash, positions, closed, watchlist]);

  const resetAccount = useCallback(() => {
    generationRef.current += 1;
    reservedRef.current = 0;
    openIds.current.clear();
    if (depositTimer.current) clearTimeout(depositTimer.current);
    setRefreshing(false);
    cashRef.current = startingCash;
    setCash(startingCash);
    setPositions([]);
    setClosed([]);
    setWatchlist(defaultWatchlist());
  }, []);

  // Simulates the deposit landing: credits $1,000 and closes the modal.
  const refreshDeposit = useCallback(() => {
    setRefreshing(true);
    if (depositTimer.current) clearTimeout(depositTimer.current);
    depositTimer.current = setTimeout(() => {
      updateCash(1000);
      setRefreshing(false);
      setDepositOpen(false);
    }, 900);
  }, [updateCash]);

  const selectToken = useCallback((next: Token) => {
    setTokenId(next.id);
  }, []);

  // The selected token lives in the URL (`?token=`) so a copied link reopens
  // it. The URL is read once; writes wait until that token has been applied.
  const urlToken = useRef<string | null | undefined>(undefined);
  useEffect(() => {
    if (urlToken.current === undefined) {
      const id = new URLSearchParams(window.location.search).get("token");
      urlToken.current = id && tokens.some((t) => t.id === id) ? id : null;
    }
    const pending = urlToken.current;
    if (pending && pending !== tokenId) {
      queueMicrotask(() => setTokenId(pending));
      return;
    }
    urlToken.current = null;
    const params = new URLSearchParams(window.location.search);
    params.set("token", tokenId);
    window.history.replaceState(
      null,
      "",
      `${window.location.pathname}?${params}${window.location.hash}`,
    );
  }, [tokenId]);

  const handleFill = useCallback(
    (
      fill: Fill,
      confirmed: boolean,
      execution?: { id?: string; fee?: number },
    ): boolean => {
      // A fill your backend confirmed has happened, whatever cash says now.
      if (!confirmed && cashRef.current < fill.usd) return false;
      // Buy opens a long, sell opens a short: both post `usd` as collateral.
      updateCash(-fill.usd);
      let id = execution?.id;
      if (!id) {
        do {
          id = `pos-${idCounter.current++}`;
        } while (openIds.current.has(id));
      } else {
        const match = /^pos-(\d+)$/.exec(id);
        if (match)
          idCounter.current = Math.max(idCounter.current, Number(match[1]) + 1);
      }
      // A backend may report the same position id again on a later fill.
      const existing = openIds.current.has(id);
      const collateral = fill.usd - (execution?.fee ?? fill.usd * feeRate);
      openIds.current.add(id);
      setPositions((current) => {
        if (!existing)
          return [
            {
              id,
              tokenId: fill.tokenId,
              symbol: fill.symbol,
              side: fill.side,
              amount: fill.amount,
              entry: fill.price,
              usd: fill.usd,
              collateral,
            },
            ...current,
          ];
        // Same position: add size and collateral at the weighted entry price.
        return current.map((p) => {
          if (p.id !== id) return p;
          const amount = p.amount + fill.amount;
          return {
            ...p,
            entry:
              amount > 0
                ? (p.entry * p.amount + fill.price * fill.amount) / amount
                : fill.price,
            amount,
            usd: p.usd + fill.usd,
            collateral: p.collateral + collateral,
          };
        });
      });
      return true;
    },
    [updateCash],
  );

  // Every order goes through here: your `onOrder`, or a simulated fill.
  // Resolves to an error message, or null when the position is booked.
  const placeOrder = useCallback(
    async (order: OrderRequest): Promise<string | null> => {
      // Without an account reader the backend owns the balance, so don't
      // reject orders against the empty local cash. Otherwise the cash is
      // held until settlement, so pending orders can't spend it twice.
      if (
        (demo || fetchAccount) &&
        cashRef.current - reservedRef.current < order.usd
      )
        return "Insufficient balance";
      reservedRef.current += order.usd;
      const generation = generationRef.current;
      let booked = order;
      let execution: { id?: string; fee?: number } | undefined;
      try {
        if (backendOrder) {
          const handler = onOrderRef.current;
          if (!handler) return "Order handler unavailable";
          const result = (await handler(order)) as OrderResult | undefined;
          if (result) {
            const price =
              typeof result.price === "number" &&
              Number.isFinite(result.price) &&
              result.price > 0
                ? result.price
                : order.price;
            const amount =
              typeof result.amount === "number" &&
              Number.isFinite(result.amount) &&
              result.amount > 0
                ? result.amount
                : order.amount;
            const fee =
              typeof result.fee === "number" && Number.isFinite(result.fee)
                ? result.fee
                : order.usd * feeRate;
            // Book the executed fill, not the quote the ticket asked for.
            booked = { ...order, price, amount, usd: price * amount + fee };
            execution = { id: result.positionId, fee };
          }
        } else {
          await new Promise((done) => setTimeout(done, DEMO_FILL_MS));
        }
      } catch (error) {
        return errorMessage(error, "Order failed");
      } finally {
        // A reset already dropped every hold.
        if (generation === generationRef.current)
          reservedRef.current -= order.usd;
      }
      if (generation !== generationRef.current) return "Demo account was reset";
      if (
        !(backendOrder && fetchAccount) &&
        !handleFill(booked, Boolean(backendOrder), execution)
      )
        return "Insufficient balance";
      if (backendOrder) refreshAccountRef.current();
      return null;
    },
    [backendOrder, handleFill, demo, fetchAccount],
  );

  // The ticket follows the deferred token; reject a submit aimed at the
  // previously selected market until the panels catch up with the highlight.
  const placeTicketOrder = useCallback(
    (order: OrderRequest) =>
      order.tokenId === tokenId
        ? placeOrder(order)
        : Promise.resolve("Wait for the selected market to load"),
    [placeOrder, tokenId],
  );

  const onQuickBuy = useCallback(
    (token: Token) => {
      const price = pricesRef.current[token.id] ?? token.price;
      if (!(Number.isFinite(price) && price > 0)) return;
      // Same math as the order panel: amount is the order minus the fee.
      void placeOrder({
        tokenId: token.id,
        symbol: token.symbol,
        side: "buy",
        type: "market",
        usd: 100,
        amount: (100 * (1 - feeRate)) / price,
        price,
      }).then((error) => {
        if (error) showNotice(`${token.symbol} quick buy: ${error}`);
      });
    },
    [placeOrder, showNotice],
  );

  const handleClose = async (id: string) => {
    const position = positions.find((p) => p.id === id);
    // `positions` can be stale (an exiting row keeps its old handler).
    if (
      !position ||
      !openIds.current.has(id) ||
      pendingCloseRef.current.has(id)
    )
      return;
    pendingCloseRef.current.add(id);
    // Capture the submission-time mark: the feed can move while the backend
    // closes, and a demo close records this price.
    const mark = pricesRef.current[position.tokenId] ?? position.entry;
    let exit = mark;
    let settledPnl: number | undefined;
    if (backendOrder) {
      // A backend position stays open until your backend has closed it.
      setPendingCloseIds((current) => new Set(current).add(id));
      try {
        if (!onClosePosition) throw new Error("Closing needs onClosePosition");
        const result = (await onClosePosition(position)) as
          CloseResult | undefined;
        if (result) {
          if (typeof result.exit === "number" && Number.isFinite(result.exit))
            exit = result.exit;
          if (
            typeof result.realisedPnl === "number" &&
            Number.isFinite(result.realisedPnl)
          )
            settledPnl = result.realisedPnl;
        }
      } catch (error) {
        pendingCloseRef.current.delete(id);
        showNotice(
          `${position.symbol} close: ${errorMessage(error, "Close failed")}`,
        );
        return;
      } finally {
        // Covers success, a rejected close, and the early error path above.
        setPendingCloseIds((current) => {
          const next = new Set(current);
          next.delete(id);
          return next;
        });
      }
    }
    if (fetchAccount) {
      openIds.current.delete(id);
      pendingCloseRef.current.delete(id);
      refreshAccountRef.current();
      return;
    }
    const pnl =
      settledPnl ??
      (position.side === "buy"
        ? exit - position.entry
        : position.entry - exit) * position.amount;
    // Refund the posted collateral (order minus fee) plus realised PnL.
    updateCash(position.collateral + pnl);
    const currentPosition = positionsRef.current.find((item) => item.id === id);
    if (!currentPosition || currentPosition.amount <= position.amount + 1e-12)
      openIds.current.delete(id);
    pendingCloseRef.current.delete(id);
    setClosed((prev) => [
      {
        ...position,
        exit,
        realisedPnl: pnl,
      },
      ...prev,
    ]);
    setPositions((cur) =>
      cur.flatMap((p) => {
        if (p.id !== id) return [p];
        const amount = p.amount - position.amount;
        if (amount <= 1e-12) {
          return [];
        }
        return [
          {
            ...p,
            amount,
            entry:
              (p.entry * p.amount - position.entry * position.amount) / amount,
            usd: p.usd - position.usd,
            collateral: p.collateral - position.collateral,
          },
        ];
      }),
    );
    if (backendOrder) refreshAccountRef.current();
  };

  const detail = getTokenDetail(token);
  const price = prices[token.id] ?? token.price;
  // A backend without an account reader never tells us the balance.
  const cashUnknown = !demo && !fetchAccount;

  return (
    <MotionConfig reducedMotion="user">
      <div
        id="top"
        className={`${themeVars} ${darkThemeVars} bg-background text-foreground flex min-h-dvh w-full min-w-0 flex-col font-[family-name:var(--font-terminal,inherit)] text-sm font-medium lg:h-dvh lg:min-h-0 lg:overflow-hidden`}
      >
        <Nav
          cash={cash}
          cashUnknown={cashUnknown}
          demo={demo}
          tokens={liveTokens}
          prices={prices}
          selectedId={tokenId}
          onSelect={selectToken}
          onDeposit={openDeposit}
        />

        <main className="grid grid-cols-[minmax(0,1fr)] gap-2 p-2 lg:min-h-0 lg:flex-1 lg:grid-cols-[auto_minmax(0,1fr)_296px] lg:grid-rows-[minmax(0,1fr)] lg:overflow-hidden xl:grid-cols-[auto_minmax(0,1fr)_328px] min-[90rem]:grid-cols-[auto_minmax(0,1fr)_380px] min-[110rem]:grid-cols-[auto_minmax(0,1fr)_440px]">
          <div className="contents min-w-0 lg:flex lg:min-h-0 lg:flex-col">
            <div className="order-7 lg:h-full lg:min-h-0">
              <TokenList
                tokens={liveTokens}
                prices={prices}
                selectedId={tokenId}
                onSelect={selectToken}
                watchlist={watchlist}
                onToggleWatch={toggleWatch}
                cash={cash}
                cashUnknown={cashUnknown}
                onQuickBuy={onQuickBuy}
                showCoinGeckoAttribution={showCoinGeckoAttribution}
              />
            </div>
          </div>

          <div
            ref={columnRef}
            className="contents min-w-0 lg:flex lg:min-h-0 lg:flex-col lg:gap-2"
          >
            <div ref={headerRef} className="order-1 shrink-0">
              <TokenHeader
                token={token}
                price={price}
                watched={watchlist.has(token.id)}
                onToggleWatch={() => toggleWatch(token.id)}
              />
            </div>
            <div
              ref={chartRef}
              id="chart"
              className="order-2 lg:flex lg:min-h-0 lg:flex-1"
            >
              <LiveQuotesContext.Provider value={quotes}>
                <ChartPanel token={token} price={price} source={source} />
              </LiveQuotesContext.Provider>
            </div>
            <ChartDivider
              height={activityHeight}
              onChange={setActivityHeight}
              onReset={() => setActivityHeight(null)}
              getBounds={activityBounds}
            />
            <div
              id="activity"
              ref={activityRef}
              style={
                activityHeight == null
                  ? undefined
                  : ({
                      "--activity-h": `${activityHeight}px`,
                    } as CSSProperties)
              }
              className={`order-5 lg:flex lg:min-h-0 lg:shrink-0 lg:flex-col ${
                activityHeight == null
                  ? "lg:h-[36%] xl:h-[42%]"
                  : "lg:h-(--activity-h)"
              }`}
            >
              <Activity token={token} price={price} detail={detail} />
            </div>
          </div>

          <div className="contents min-w-0 [scrollbar-width:none] lg:flex lg:min-h-0 lg:flex-col lg:gap-4 lg:overflow-y-auto">
            <div id="order" className="order-3 shrink-0">
              <OrderPanel
                key={token.id}
                token={token}
                price={price}
                cash={cash}
                cashUnknown={cashUnknown}
                onPlace={placeTicketOrder}
                onError={(message) =>
                  showNotice(`${token.symbol} order: ${message}`)
                }
              />
            </div>
            <div className="order-4 shrink-0">
              <TokenStats token={token} detail={detail} />
            </div>
            <div className="order-6 shrink-0">
              {accountReadFailed ? (
                <div className="border-border mb-2 flex items-center justify-between gap-3 rounded-lg border px-3 py-2 text-xs">
                  <span className="text-muted-foreground">
                    Could not load account
                  </span>
                  <button
                    type="button"
                    onClick={() => refreshAccountRef.current()}
                    className="font-bold text-(--terminal-accent)"
                  >
                    Retry
                  </button>
                </div>
              ) : null}
              <Positions
                positions={positions}
                closed={closed}
                prices={prices}
                onClose={handleClose}
                pendingCloseIds={pendingCloseIds}
                onReset={demo ? resetAccount : undefined}
              />
            </div>
          </div>
        </main>

        <StatusBar tokens={liveTokens} prices={prices} status={status} />

        <p
          role="status"
          className={
            notice
              ? "border-border bg-popover fixed bottom-12 left-1/2 z-50 w-max max-w-[calc(100%-2rem)] -translate-x-1/2 rounded-lg border px-3 py-2 text-xs text-(--terminal-short) shadow-lg"
              : "sr-only"
          }
        >
          {notice}
        </p>
      </div>

      {demo ? (
        <DepositModal
          open={depositOpen}
          onOpenChange={setDepositOpen}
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
      ) : null}
    </MotionConfig>
  );
}
