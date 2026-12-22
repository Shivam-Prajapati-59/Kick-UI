/**
 * Simulated perpetual-futures account. Market data comes from the parent;
 * this module owns only the local account: positions, orders, fills, funding.
 * Every mutation is a pure function over an immutable AccountState, except the
 * useAccount hook at the bottom which applies them through a reducer function.
 */

import { useCallback, useEffect, useRef, useState } from "react";

export const TAKER_FEE = 0.00045;
export const MAKER_FEE = 0.00015;
export const MIN_ORDER_USD = 10;
export const DEFAULT_SLIPPAGE = 0.0005;
export const STARTING_BALANCE = 10_000;

const MAX_HISTORY = 200;
const EPS = 1e-12;

export function mmr(maxLeverage: number): number {
  return Number.isFinite(maxLeverage) && maxLeverage > 0
    ? 1 / (2 * maxLeverage)
    : 0.5;
}

export type Side = "long" | "short";
export type MarginMode = "cross" | "isolated";

export interface BookLevel {
  px: number;
  sz: number;
}

export interface Book {
  bids: BookLevel[];
  asks: BookLevel[];
}

export interface MarketCtx {
  markPx: number;
  maxLeverage: number;
  book?: Book;
  szDecimals?: number;
  spot?: boolean;
  marks?: Record<string, number>;
  slippage?: number;
}

export interface OrderInput {
  coin: string;
  side: Side;
  type: "market" | "limit" | "stop-market" | "stop-limit";
  size: number;
  limitPx?: number;
  triggerPx?: number;
  leverage: number;
  marginMode: MarginMode;
  reduceOnly?: boolean;
  tif?: "gtc" | "ioc" | "alo";
  slippage?: number;
  tp?: number;
  sl?: number;
}

export interface Position {
  coin: string;
  side: Side;
  size: number;
  entryPx: number;
  leverage: number;
  marginMode: MarginMode;
  margin: number;
  maxLeverage: number;
  realizedPnl: number;
  fundingPaid: number;
  tp?: number;
  sl?: number;
  openedAt: number;
  spot?: boolean;
}

export interface OpenOrder extends Required<
  Pick<OrderInput, "coin" | "side" | "size" | "leverage" | "marginMode">
> {
  id: string;
  type: "limit";
  kind: "limit" | "stop-market" | "stop-limit";
  limitPx: number;
  triggerPx?: number;
  tif: "gtc" | "ioc" | "alo";
  reduceOnly: boolean;
  tp?: number;
  sl?: number;
  maxLeverage: number;
  createdAt: number;
  spot?: boolean;
  /** Latest mark seen for crossing detection; an unchanged mark cannot fill. */
  lastMarkPx?: number;
}

export interface Fill {
  id: string;
  coin: string;
  side: Side;
  px: number;
  size: number;
  fee: number;
  realizedPnl: number;
  liquidity: "maker" | "taker";
  reason: "order" | "close" | "tp" | "sl" | "liquidation";
  time: number;
}

export interface FundingEvent {
  id: string;
  coin: string;
  time: number;
  rate: number;
  positionSize: number;
  side: Side;
  payment: number;
}

export interface OrderRecord {
  id: string;
  coin: string;
  side: Side;
  type: "market" | "limit";
  kind?: "limit" | "stop-market" | "stop-limit";
  size: number;
  limitPx?: number;
  triggerPx?: number;
  reduceOnly?: boolean;
  tif?: "gtc" | "ioc" | "alo";
  status: "filled" | "open" | "canceled" | "rejected" | "triggered";
  reason?: string;
  time: number;
  /** Quantity executed so far; `size` stays the quantity ordered. */
  filled?: number;
}

// A funding charge held until its coin has a live mark. Side, size and rate are
// those at the boundary `time`.
interface FundingDue {
  coin: string;
  side: Side;
  size: number;
  rate: number;
  time: number;
  openedAt: number;
}

export interface AccountState {
  balance: number;
  positions: Position[];
  openOrders: OpenOrder[];
  fills: Fill[];
  funding: FundingEvent[];
  orders: OrderRecord[];
  seq: number;
  /** Funding boundaries already settled, keyed `coin@time`; persisted. */
  fundingSettled?: string[];
  /** Funding still owed for boundaries that passed without a live mark. */
  fundingDue?: FundingDue[];
}

export interface Summary {
  equity: number;
  unrealizedPnl: number;
  marginUsed: number;
  maintenance: number;
  available: number;
  marginRatio: number;
  accountLeverage: number;
}

export interface OrderEstimate {
  avgPx: number;
  slippagePct: number;
  notional: number;
  margin: number;
  fee: number;
  liqPx: number | null;
  error?: string;
}

const isPrice = (value: number | undefined): value is number =>
  typeof value === "number" && Number.isFinite(value) && value > 0;

const direction = (side: Side): number => (side === "long" ? 1 : -1);

const timeOf = (now: number): number => (Number.isFinite(now) ? now : 0);

const HOUR = 3_600_000;
const nextHour = (now: number): number => Math.floor(now / HOUR) * HOUR + HOUR;

// Identity of one settled funding boundary, tied to coin + boundary.
const fundingSettlementKey = (coin: string, boundary: number): string =>
  `${coin}@${boundary}`;

const fundingSettledOf = (state: AccountState): string[] =>
  Array.isArray(state.fundingSettled) ? state.fundingSettled : [];

const fundingDueOf = (state: AccountState): FundingDue[] =>
  Array.isArray(state.fundingDue) ? state.fundingDue : [];

const bookSide = (
  book: Book | undefined,
  side: Side,
): BookLevel[] | undefined => (side === "long" ? book?.asks : book?.bids);

function takeId(state: AccountState, prefix: string): string {
  state.seq += 1;
  return `${prefix}-${state.seq}`;
}

function draftOf(state: AccountState): AccountState {
  return {
    ...state,
    positions: [...state.positions],
    openOrders: [...state.openOrders],
  };
}

// One row per order: a status change replaces the earlier record, keeping the
// size first ordered and adding up what has executed.
function recordOrder(state: AccountState, record: OrderRecord): void {
  const previous = state.orders.find((order) => order.id === record.id);
  const filled = (previous?.filled ?? 0) + (record.filled ?? 0);
  // Sanitize invalid fields (e.g. NaN size/prices) so a rejected order can
  // never persist a row that readStoredAccount would later discard.
  const safe: OrderRecord = {
    ...record,
    size: previous?.size ?? (Number.isFinite(record.size) ? record.size : 0),
    filled: filled > 0 ? filled : undefined,
    limitPx:
      record.limitPx === undefined || Number.isFinite(record.limitPx)
        ? record.limitPx
        : undefined,
    triggerPx:
      record.triggerPx === undefined || Number.isFinite(record.triggerPx)
        ? record.triggerPx
        : undefined,
  };
  const rest = state.orders.filter((order) => order.id !== safe.id);
  state.orders = [safe, ...rest].slice(0, MAX_HISTORY);
}

export function createAccount(balance = STARTING_BALANCE): AccountState {
  const initial =
    Number.isFinite(balance) && balance >= 0 ? balance : STARTING_BALANCE;
  return {
    balance: initial,
    positions: [],
    openOrders: [],
    fills: [],
    funding: [],
    orders: [],
    seq: 0,
    fundingSettled: [],
  };
}

export function createDemoAccount(
  markets: {
    coin: string;
    markPx: number;
    maxLeverage: number;
    funding: number;
    szDecimals?: number;
  }[],
  now: number,
): AccountState {
  // Sizes keep at most `decimals` places, rounded down to the market's lots.
  const sizeOf = (
    raw: number,
    decimals: number,
    szDecimals: number | undefined,
  ): number => {
    if (szDecimals === undefined) return Number(raw.toFixed(decimals));
    const lot = 10 ** Math.min(decimals, szDecimals);
    return Math.floor(raw * lot + 1e-9) / lot;
  };

  // Filter markets with markPx > 0
  const selected = markets.filter((m) => isPrice(m.markPx));
  const marketMap: Record<string, (typeof markets)[number]> = {};
  for (const m of selected) {
    marketMap[m.coin] = m;
  }

  const nowTime = now || Date.now();
  const btcMarket = marketMap["BTC"];
  const ethMarket = marketMap["ETH"];
  const solMarket = marketMap["SOL"];

  const positions: Position[] = [];
  const openOrders: OpenOrder[] = [];
  const fills: Fill[] = [];
  const funding: FundingEvent[] = [];
  const orders: OrderRecord[] = [];

  let totalFees = 0;
  let isolatedMargin = 0;
  let realizedPnl = 0;
  let fundingTotal = 0;
  let seq = 0;

  const takeSeq = (id: string): void => {
    const m = id.match(/demo-(\d+)/);
    if (m) seq = Math.max(seq, parseInt(m[1], 10));
  };

  if (btcMarket && isPrice(btcMarket.markPx)) {
    // BTC long: cross 10x, ~$4k notional, entry 1.2% below mark (in profit)
    const btcSize = sizeOf(4000 / btcMarket.markPx, 8, btcMarket.szDecimals);
    const btcEntry = Number((btcMarket.markPx * 0.988).toFixed(2));
    const btcTp = Number((btcEntry * 1.06).toFixed(2));
    const btcSl = Number((btcEntry * 0.96).toFixed(2));
    const btcLeverage = Math.min(10, btcMarket.maxLeverage);
    const btcMargin = (btcSize * btcEntry) / btcLeverage;

    const fill1Fee = Number((btcSize * btcEntry * TAKER_FEE).toFixed(2));
    const fill4Px = btcTp;
    const fill4Size = 0.02;
    const fill4Fee = Number((fill4Size * fill4Px * TAKER_FEE).toFixed(2));
    const fill4Realized = Number((fill4Size * (fill4Px - btcEntry)).toFixed(2));

    // `demo-6` below is rejected, so it leaves no BTC fill and no fee.
    totalFees += fill1Fee + fill4Fee;
    realizedPnl += fill4Realized;

    const btcFundingEvents: FundingEvent[] = [];
    for (let i = 1; i <= 3; i++) {
      const hoursAgo = i * 3600000;
      const payment = -1 * btcSize * btcMarket.markPx * btcMarket.funding;
      const event: FundingEvent = {
        id: `demo-${7 + i}`,
        coin: "BTC",
        time: nowTime - hoursAgo,
        rate: btcMarket.funding,
        positionSize: btcSize,
        side: "long",
        payment: Number(payment.toFixed(4)),
      };
      btcFundingEvents.push(event);
      takeSeq(event.id);
      fundingTotal += event.payment;
    }
    funding.push(...btcFundingEvents);

    positions.push({
      coin: "BTC",
      side: "long",
      size: btcSize,
      entryPx: btcEntry,
      leverage: btcLeverage,
      marginMode: "cross",
      margin: btcMargin,
      maxLeverage: btcMarket.maxLeverage,
      realizedPnl: 0,
      // A payment is what the account received; paid is its negation.
      fundingPaid: Number(
        (-btcFundingEvents.reduce((sum, ev) => sum + ev.payment, 0)).toFixed(4),
      ),
      tp: btcTp,
      sl: btcSl,
      openedAt: nowTime - 10800000,
    });

    fills.push(
      {
        id: "demo-1",
        coin: "BTC",
        side: "long",
        px: btcEntry,
        size: btcSize,
        fee: fill1Fee,
        realizedPnl: 0,
        liquidity: "taker",
        reason: "order",
        time: nowTime - 10800000,
      },
      {
        id: "demo-4",
        coin: "BTC",
        side: "long",
        px: fill4Px,
        size: fill4Size,
        fee: fill4Fee,
        realizedPnl: fill4Realized,
        liquidity: "taker",
        reason: "tp",
        time: nowTime - 172800000,
      },
    );

    const btcRoSize = sizeOf(btcSize / 2, 4, btcMarket.szDecimals);
    const btcRoLimitPx = Number((btcMarket.markPx * 1.04).toFixed(2));
    const btcRoLeverage = Math.min(5, btcMarket.maxLeverage);
    openOrders.push({
      id: "demo-4",
      coin: "BTC",
      side: "short",
      type: "limit",
      kind: "limit",
      tif: "gtc",
      size: btcRoSize,
      limitPx: btcRoLimitPx,
      reduceOnly: true,
      leverage: btcRoLeverage,
      marginMode: "cross",
      maxLeverage: btcMarket.maxLeverage,
      tp: undefined,
      sl: undefined,
      createdAt: nowTime - 7200000,
    });

    orders.push(
      {
        id: "demo-1",
        coin: "BTC",
        side: "long",
        type: "market",
        size: btcSize,
        status: "filled",
        time: nowTime - 10800000,
      },
      {
        id: "demo-4",
        coin: "BTC",
        side: "short",
        type: "limit",
        size: btcRoSize,
        limitPx: btcRoLimitPx,
        reduceOnly: true,
        status: "open",
        time: nowTime - 7200000,
      },
      {
        id: "demo-6",
        coin: "BTC",
        side: "long",
        type: "market",
        size: 1000,
        status: "rejected",
        reason: "Insufficient margin",
        time: nowTime - 3600000,
      },
    );
  }

  if (ethMarket && isPrice(ethMarket.markPx)) {
    // ETH short: isolated 5x, ~$2k notional, entry 0.8% below mark (slightly losing)
    const ethSize = sizeOf(2000 / ethMarket.markPx, 6, ethMarket.szDecimals);
    const ethEntry = Number((ethMarket.markPx * 0.992).toFixed(4));
    const ethLeverage = Math.min(5, ethMarket.maxLeverage);
    const ethMargin = Number(((ethSize * ethEntry) / ethLeverage).toFixed(2));

    const fill2Fee = Number((ethSize * ethEntry * TAKER_FEE).toFixed(2));
    totalFees += fill2Fee;
    isolatedMargin += ethMargin;

    const ethFundingEvents: FundingEvent[] = [];
    for (let i = 1; i <= 3; i++) {
      const hoursAgo = i * 3600000;
      const payment = -(-1) * ethSize * ethMarket.markPx * ethMarket.funding;
      const event: FundingEvent = {
        id: `demo-${13 + i}`,
        coin: "ETH",
        time: nowTime - hoursAgo,
        rate: ethMarket.funding,
        positionSize: ethSize,
        side: "short",
        payment: Number(payment.toFixed(4)),
      };
      ethFundingEvents.push(event);
      takeSeq(event.id);
      fundingTotal += event.payment;
    }
    funding.push(...ethFundingEvents);

    positions.push({
      coin: "ETH",
      side: "short",
      size: ethSize,
      entryPx: ethEntry,
      leverage: ethLeverage,
      marginMode: "isolated",
      margin: ethMargin,
      maxLeverage: ethMarket.maxLeverage,
      realizedPnl: 0,
      // A payment is what the account received; paid is its negation.
      fundingPaid: Number(
        (-ethFundingEvents.reduce((sum, ev) => sum + ev.payment, 0)).toFixed(4),
      ),
      tp: undefined,
      sl: undefined,
      openedAt: nowTime - 10800000,
    });

    fills.push({
      id: "demo-2",
      coin: "ETH",
      side: "short",
      px: ethEntry,
      size: ethSize,
      fee: fill2Fee,
      realizedPnl: 0,
      liquidity: "taker",
      reason: "order",
      time: nowTime - 10800000,
    });

    orders.push(
      {
        id: "demo-2",
        coin: "ETH",
        side: "short",
        type: "market",
        size: ethSize,
        status: "filled",
        time: nowTime - 10800000,
      },
      {
        id: "demo-5",
        coin: "ETH",
        side: "long",
        type: "limit",
        size: 1,
        status: "canceled",
        reason: "Insufficient margin",
        time: nowTime - 3600000,
      },
    );
  }

  if (solMarket && isPrice(solMarket.markPx)) {
    const solSize = sizeOf(1500 / solMarket.markPx, 2, solMarket.szDecimals);
    const solLimitPx = Number((solMarket.markPx * 0.97).toFixed(2));
    const solLeverage = Math.min(5, solMarket.maxLeverage);

    const fill3Px = 84;
    const fill3Size = 7;
    const fill3Fee = Number((fill3Size * fill3Px * TAKER_FEE).toFixed(2));
    const fill3Realized = 84;
    const fill5Px = Number((solMarket.markPx * 1.05).toFixed(2));
    const fill5Size = sizeOf(3 / solMarket.markPx, 4, solMarket.szDecimals);
    const fill5Fee = Number((fill5Size * fill5Px * TAKER_FEE).toFixed(2));
    const fill5Realized = Number(
      (fill5Size * (fill5Px - solMarket.markPx)).toFixed(2),
    );

    totalFees += fill3Fee + fill5Fee;
    realizedPnl += fill3Realized + fill5Realized;

    openOrders.push({
      id: "demo-3",
      coin: "SOL",
      side: "long",
      type: "limit",
      kind: "limit",
      tif: "gtc",
      size: solSize,
      limitPx: solLimitPx,
      reduceOnly: false,
      leverage: solLeverage,
      marginMode: "cross",
      maxLeverage: solMarket.maxLeverage,
      tp: undefined,
      sl: undefined,
      createdAt: nowTime - 7200000,
    });

    fills.push(
      {
        id: "demo-3",
        coin: "SOL",
        side: "long",
        px: fill3Px,
        size: fill3Size,
        fee: fill3Fee,
        realizedPnl: fill3Realized,
        liquidity: "taker",
        reason: "close",
        time: nowTime - 86400000,
      },
      {
        id: "demo-5",
        coin: "SOL",
        side: "long",
        px: fill5Px,
        size: fill5Size,
        fee: fill5Fee,
        realizedPnl: fill5Realized,
        liquidity: "taker",
        reason: "close",
        time: nowTime - 12000000,
      },
    );

    orders.push({
      id: "demo-3",
      coin: "SOL",
      side: "long",
      type: "limit",
      size: solSize,
      limitPx: solLimitPx,
      status: "open",
      time: nowTime - 7200000,
    });
  }

  for (const entry of [...orders, ...fills, ...funding]) {
    takeSeq(entry.id);
  }

  const computedBalance = Number(
    (
      STARTING_BALANCE -
      Number(totalFees.toFixed(2)) -
      isolatedMargin +
      Number(realizedPnl.toFixed(2)) +
      Number(fundingTotal.toFixed(4))
    ).toFixed(2),
  );

  return {
    balance: computedBalance,
    positions,
    openOrders,
    fills,
    funding,
    orders,
    seq,
  };
}

export function walkBook(
  levels: BookLevel[] | undefined,
  size: number,
  limitPx?: number,
  side?: Side,
  {
    markPx,
    slippage = DEFAULT_SLIPPAGE,
  }: { markPx?: number; slippage?: number } = {},
): { filled: number; avgPx: number } {
  if (!Array.isArray(levels) || !Number.isFinite(size) || size <= 0) {
    return { filled: 0, avgPx: 0 };
  }
  // B3: the book walk stops at mark × (1 ± slippage); nothing beyond the cap
  // is fillable.
  let stopPx: number | undefined;
  if (isPrice(markPx) && slippage >= 0) {
    stopPx =
      side === "long" ? markPx * (1 + slippage) : markPx * (1 - slippage);
  }
  let remaining = size;
  let cost = 0;
  for (const level of levels) {
    if (remaining <= EPS) break;
    const px = level?.px;
    const sz = level?.sz;
    if (!isPrice(px) || !Number.isFinite(sz) || sz <= 0) continue;
    if (isPrice(stopPx)) {
      if (side === "long" ? px > stopPx : px < stopPx) break;
    }
    if (isPrice(limitPx)) {
      if (side === "short" ? px < limitPx : px > limitPx) break;
    }
    const take = Math.min(remaining, sz);
    cost += take * px;
    remaining -= take;
  }
  const filled = size - remaining;
  return { filled, avgPx: filled > 0 ? cost / filled : 0 };
}

// B3: market execution inside the slippage cap. Mark-based simulation is used
// only when no book was provided; with a book but an empty required side, or
// nothing fillable within the cap, report zero filled so the caller can reject.
function walkMarket(
  input: OrderInput,
  ctx: MarketCtx,
): { filled: number; avgPx: number } {
  const slippage = input.slippage ?? ctx.slippage ?? DEFAULT_SLIPPAGE;
  const levels = bookSide(ctx.book, input.side);
  const bookProvided = ctx.book !== undefined;
  const walk = walkBook(levels, input.size, undefined, input.side, {
    markPx: ctx.markPx,
    slippage,
  });
  const filled = Math.min(input.size, walk.filled);
  if (filled > 0) {
    return { filled, avgPx: walk.avgPx };
  }
  const fallback = ctx.markPx * (1 + direction(input.side) * slippage);
  return { filled: bookProvided ? 0 : input.size, avgPx: fallback };
}

function isMarketable(input: OrderInput, ctx: MarketCtx): boolean {
  if (input.type !== "limit" || !isPrice(input.limitPx)) return false;
  // The mark stands in only without a book; a supplied book with no price on
  // this side has nothing to match.
  const best =
    ctx.book === undefined
      ? ctx.markPx
      : bookSide(ctx.book, input.side)?.find((level) => isPrice(level.px))?.px;
  if (best === undefined) return false;
  return input.side === "long" ? input.limitPx >= best : input.limitPx <= best;
}

function estimateFill(
  input: OrderInput,
  ctx: MarketCtx,
): { avgPx: number; fillPx: number; fillSize: number } {
  const isStop = input.type === "stop-market" || input.type === "stop-limit";
  if (input.type === "market" || isStop) {
    if (isStop) {
      // Indicative execution at the current mark; the real fill happens on
      // trigger in onMarks.
      return { avgPx: ctx.markPx, fillPx: ctx.markPx, fillSize: input.size };
    }
    const { filled, avgPx } = walkMarket(input, ctx);
    return { avgPx, fillPx: avgPx, fillSize: filled };
  }
  const limitPx = input.limitPx;
  if (!isPrice(limitPx)) return { avgPx: 0, fillPx: 0, fillSize: 0 };
  if (!isMarketable(input, ctx)) {
    return { avgPx: limitPx, fillPx: limitPx, fillSize: 0 };
  }
  // Mark-based simulation only when no book was provided; a provided book
  // with an empty required side has nothing fillable.
  if (ctx.book === undefined) {
    return { avgPx: ctx.markPx, fillPx: ctx.markPx, fillSize: input.size };
  }
  const levels = bookSide(ctx.book, input.side);
  const walk = walkBook(levels, input.size, limitPx, input.side);
  if (walk.filled <= 0) {
    return { avgPx: limitPx, fillPx: limitPx, fillSize: 0 };
  }
  const fillSize = Math.min(input.size, walk.filled);
  if (fillSize >= input.size) {
    return { avgPx: walk.avgPx, fillPx: walk.avgPx, fillSize: input.size };
  }
  return {
    avgPx:
      (walk.avgPx * fillSize + limitPx * (input.size - fillSize)) / input.size,
    fillPx: walk.avgPx,
    fillSize,
  };
}

interface FillParams {
  coin: string;
  side: Side;
  size: number;
  px: number;
  leverage: number;
  marginMode: MarginMode;
  maxLeverage: number;
  reduceOnly: boolean;
  tp?: number;
  sl?: number;
  feeRate: number;
  liquidity: Fill["liquidity"];
  reason: Fill["reason"];
  time: number;
  forfeitMargin?: boolean;
  spot?: boolean;
}

function openPosition(
  params: FillParams,
  size: number,
  entryPx: number,
): Position {
  return {
    coin: params.coin,
    side: params.side,
    size,
    entryPx,
    leverage: params.leverage,
    marginMode: params.marginMode,
    margin: (size * entryPx) / params.leverage,
    maxLeverage: params.maxLeverage,
    realizedPnl: 0,
    fundingPaid: 0,
    tp: params.tp,
    sl: params.sl,
    openedAt: params.time,
    ...(params.spot ? { spot: true } : {}),
  };
}

function applyFill(state: AccountState, params: FillParams): Fill {
  const fee = params.size * params.px * params.feeRate;
  state.balance -= fee;

  // M2: clamp leverage to [1, maxLeverage] so margin math can never divide by
  // zero or a negative.
  const maxLev =
    Number.isFinite(params.maxLeverage) && params.maxLeverage >= 1
      ? params.maxLeverage
      : 1;
  const leverage = Math.min(
    Math.max(Number.isFinite(params.leverage) ? params.leverage : 1, 1),
    maxLev,
  );

  const index = state.positions.findIndex((pos) => pos.coin === params.coin);
  let nextPosition: Position | null = null;
  let removed = false;
  let realizedPnl = 0;
  const reduceOnly = Boolean(params.reduceOnly);

  if (index === -1) {
    if (!reduceOnly) {
      nextPosition = openPosition(
        { ...params, leverage },
        params.size,
        params.px,
      );
      if (params.marginMode === "isolated") {
        state.balance -= nextPosition.margin;
      }
    }
  } else {
    const position = state.positions[index];
    if (position.side === params.side) {
      const size = position.size + params.size;
      const entryPx =
        (position.size * position.entryPx + params.size * params.px) / size;
      const required = (size * entryPx) / leverage;
      let margin = position.margin;
      if (params.marginMode === "isolated") {
        if (position.marginMode === "isolated") {
          if (position.leverage === leverage) {
            const added = (params.size * params.px) / leverage;
            state.balance -= added;
            margin = position.margin + added;
          } else {
            state.balance -= required - position.margin;
            margin = required;
          }
        } else {
          state.balance -= required;
          margin = required;
        }
      } else {
        if (position.marginMode === "isolated")
          state.balance += position.margin;
        margin = required;
      }
      // The entry moved: a retained level on the wrong side of it is cleared.
      const moved = { ...position, entryPx };
      nextPosition = {
        ...position,
        size,
        entryPx,
        leverage,
        marginMode: params.marginMode,
        margin,
        maxLeverage: params.maxLeverage,
        tp:
          params.tp ??
          (validateTpSl(moved, position.tp) ? undefined : position.tp),
        sl:
          params.sl ??
          (validateTpSl(moved, undefined, position.sl)
            ? undefined
            : position.sl),
      };
    } else {
      const closed = Math.min(position.size, params.size);
      realizedPnl =
        closed * (params.px - position.entryPx) * direction(position.side);

      const isLiquidation = Boolean(params.forfeitMargin);
      const isolatedLiquidation =
        isLiquidation && position.marginMode === "isolated";
      // C2: isolated liquidation forfeits exactly the isolated margin and leaves
      // the free balance untouched (the realised loss is absorbed by the
      // forfeited margin). Any other close credits the realised PnL to balance.
      if (!isolatedLiquidation) state.balance += realizedPnl;

      const remaining = position.size - closed;
      const held = position.marginMode === "isolated" ? position.margin : 0;

      if (remaining <= EPS) {
        if (!isLiquidation) state.balance += held;
        removed = true;
        // C3: reduce-only never opens a flipped position; drop leftover size.
        if (!reduceOnly && params.size - closed > EPS) {
          nextPosition = openPosition(
            { ...params, leverage },
            params.size - closed,
            params.px,
          );
          if (params.marginMode === "isolated") {
            state.balance -= nextPosition.margin;
          }
        }
      } else if (reduceOnly) {
        // C3: preserve the existing margin mode and leverage; release isolated
        // margin proportionally to the reduced size.
        const released = held * (closed / position.size);
        let margin: number;
        if (position.marginMode === "isolated") {
          state.balance += released;
          margin = held - released;
        } else {
          margin = (remaining * position.entryPx) / position.leverage;
        }
        nextPosition = {
          ...position,
          size: remaining,
          entryPx: position.entryPx,
          leverage: position.leverage,
          marginMode: position.marginMode,
          margin,
          maxLeverage: position.maxLeverage,
          realizedPnl: position.realizedPnl + realizedPnl,
          tp: position.tp,
          sl: position.sl,
        };
      } else {
        const released = held * (closed / position.size);
        let margin: number;
        if (params.marginMode === "isolated") {
          if (
            position.marginMode === "isolated" &&
            position.leverage === leverage
          ) {
            state.balance += released;
            margin = held - released;
          } else {
            const required = (remaining * position.entryPx) / leverage;
            state.balance += held - required;
            margin = required;
          }
        } else {
          state.balance += held;
          margin = (remaining * position.entryPx) / leverage;
        }
        nextPosition = {
          ...position,
          size: remaining,
          entryPx: position.entryPx,
          leverage,
          marginMode: params.marginMode,
          margin,
          maxLeverage: params.maxLeverage,
          realizedPnl: position.realizedPnl + realizedPnl,
          tp: params.tp ?? position.tp,
          sl: params.sl ?? position.sl,
        };
      }
    }
  }

  if (params.forfeitMargin) state.balance = Math.max(0, state.balance);

  if (removed) {
    state.positions = state.positions.filter(
      (_, posIndex) => posIndex !== index,
    );
    if (nextPosition) state.positions.push(nextPosition);
    // With nothing left to reduce, reduce-only orders on this coin go too.
    if (!nextPosition) {
      for (const order of state.openOrders) {
        if (order.coin !== params.coin || !order.reduceOnly) continue;
        recordOrder(state, {
          id: order.id,
          coin: order.coin,
          side: order.side,
          type: "limit",
          kind: order.kind,
          size: order.size,
          limitPx: order.limitPx,
          triggerPx: order.triggerPx,
          reduceOnly: true,
          status: "canceled",
          reason: "Position closed",
          time: params.time,
        });
      }
      state.openOrders = state.openOrders.filter(
        (order) => order.coin !== params.coin || !order.reduceOnly,
      );
    }
  } else if (nextPosition) {
    state.positions =
      index === -1
        ? [...state.positions, nextPosition]
        : state.positions.map((pos, posIndex) =>
            posIndex === index ? nextPosition! : pos,
          );
  }

  const fill: Fill = {
    id: takeId(state, "fill"),
    coin: params.coin,
    side: params.side,
    px: params.px,
    size: params.size,
    fee,
    realizedPnl,
    liquidity: params.liquidity,
    reason: params.reason,
    time: params.time,
  };
  state.fills = [fill, ...state.fills].slice(0, MAX_HISTORY);
  return fill;
}
// The caller's live marks plus this coin's; summary() and liquidationPrice()
// fall back to the entry price for any coin without one.
function marksFor(coin: string, ctx: MarketCtx): Record<string, number> {
  return { ...ctx.marks, [coin]: ctx.markPx };
}

// Spot is always 1x isolated, whatever the input says.
function normalizeOrder(input: OrderInput, ctx: MarketCtx): OrderInput {
  return ctx.spot ? { ...input, leverage: 1, marginMode: "isolated" } : input;
}

function takerFill(
  input: OrderInput,
  ctx: MarketCtx,
  size: number,
  px: number,
): FillParams {
  return {
    coin: input.coin,
    side: input.side,
    size,
    px,
    leverage: input.leverage,
    marginMode: input.marginMode,
    maxLeverage: ctx.maxLeverage,
    reduceOnly: Boolean(input.reduceOnly),
    tp: input.tp,
    sl: input.sl,
    feeRate: TAKER_FEE,
    liquidity: "taker",
    reason: "order",
    time: 0,
    spot: Boolean(ctx.spot),
  };
}

// The account as a fill would leave it, and its position on that coin.
function previewFill(
  state: AccountState,
  fill: FillParams,
): { draft: AccountState; position: Position | undefined } {
  const draft = draftOf(state);
  if (fill.size > EPS) applyFill(draft, fill);
  return {
    draft,
    position: draft.positions.find((pos) => pos.coin === fill.coin),
  };
}

// Whether the account after the fill, with its fee and PnL booked and any
// margin the order reserves while resting, still has free collateral. An
// account already short of it may only reduce, without digging deeper.
// `reserve` is zero for orders that can't rest (e.g. IOC).
function canAfford(
  state: AccountState,
  fill: FillParams,
  marks: Record<string, number>,
  reserve = 0,
): boolean {
  const before = state.positions.find((pos) => pos.coin === fill.coin);
  const { draft, position } = previewFill(state, fill);
  const free = totals(draft, marks).available - Math.max(0, reserve);
  if (free >= -EPS) return true;
  const grows =
    position !== undefined &&
    (position.side !== before?.side || position.size > before.size + EPS);
  return !grows && free >= totals(state, marks).available - EPS;
}

// Why a resting or triggered order cannot fill now. `state` must not hold a
// margin reservation for the order itself.
function fillError(
  state: AccountState,
  fill: FillParams,
  marks: Record<string, number>,
): string | undefined {
  if (!canAfford(state, fill, marks)) return "Insufficient margin";
  if (fill.reduceOnly) return undefined;
  const { position } = previewFill(state, fill);
  return position ? validateTpSl(position, fill.tp, fill.sl) : undefined;
}

function projectedLiqPx(
  state: AccountState,
  input: OrderInput,
  ctx: MarketCtx,
  avgPx: number,
  fillSize: number,
): number | null {
  const draft = draftOf(state);
  if (fillSize > EPS) {
    applyFill(draft, takerFill(input, ctx, fillSize, avgPx));
  }
  const position = draft.positions.find((pos) => pos.coin === input.coin);
  return position
    ? liquidationPrice(position, draft, marksFor(input.coin, ctx))
    : null;
}

export function estimateOrder(
  state: AccountState,
  order: OrderInput,
  ctx: MarketCtx,
): OrderEstimate {
  const input = normalizeOrder(order, ctx);
  const empty: OrderEstimate = {
    avgPx: 0,
    slippagePct: 0,
    notional: 0,
    margin: 0,
    fee: 0,
    liqPx: null,
  };

  if (!Number.isFinite(input.size) || input.size <= 0) {
    return { ...empty, error: "Invalid size" };
  }
  if (
    input.slippage !== undefined &&
    (!Number.isFinite(input.slippage) || input.slippage < 0)
  ) {
    return { ...empty, error: "Invalid slippage" };
  }
  if (!isPrice(ctx.markPx)) {
    return { ...empty, error: "Market unavailable" };
  }
  if (
    !Number.isFinite(ctx.maxLeverage) ||
    ctx.maxLeverage < 1 ||
    !Number.isFinite(input.leverage) ||
    input.leverage < 1 ||
    input.leverage > ctx.maxLeverage
  ) {
    return { ...empty, error: "Invalid leverage" };
  }
  if (input.type === "limit" && !isPrice(input.limitPx)) {
    return { ...empty, error: "Invalid limit price" };
  }
  // Post-only would be rejected at placement; say so before submitting.
  if (
    input.type === "limit" &&
    input.tif === "alo" &&
    isMarketable(input, ctx)
  ) {
    return { ...empty, error: "Post-only order would match" };
  }
  // B1: trigger orders need a trigger on the correct side of the mark.
  const isStop = input.type === "stop-market" || input.type === "stop-limit";
  if (isStop) {
    if (!isPrice(input.triggerPx)) {
      return { ...empty, error: "Invalid trigger price" };
    }
    const above =
      input.side === "long"
        ? input.triggerPx! > ctx.markPx
        : input.triggerPx! < ctx.markPx;
    if (!above) {
      return {
        ...empty,
        error:
          input.side === "long"
            ? "Trigger must be above the mark price"
            : "Trigger must be below the mark price",
      };
    }
    if (input.type === "stop-limit" && !isPrice(input.limitPx)) {
      return { ...empty, error: "Invalid limit price" };
    }
  }

  const existing = state.positions.find((pos) => pos.coin === input.coin);
  if (input.reduceOnly) {
    if (!existing || existing.side === input.side) {
      return { ...empty, error: "Reduce only would increase position" };
    }
    if (input.size > existing.size + EPS) {
      return {
        ...empty,
        error: ctx.spot
          ? "Spot sells are limited to your balance"
          : "Reduce only exceeds position size",
      };
    }
  }

  // B4: spot markets use 1x isolated leverage, no liquidation and no funding.
  // A spot short is only a reduce-only sell of an existing long holding.
  if (ctx.spot && input.side === "short") {
    if (
      !input.reduceOnly ||
      !existing ||
      existing.side !== "long" ||
      input.size > existing.size + EPS
    ) {
      return { ...empty, error: "Spot sells are limited to your balance" };
    }
  }

  const { avgPx, fillPx, fillSize } = estimateFill(input, ctx);
  if (!isPrice(avgPx)) {
    return { ...empty, error: "Market unavailable" };
  }
  // B3: a market order that cannot fill anything within the slippage cap is
  // rejected rather than filling at an unbounded price.
  if (input.type === "market" && fillSize <= EPS) {
    return { ...empty, error: "Exceeds max slippage" };
  }

  const notional = input.size * avgPx;
  if (!Number.isFinite(notional) || notional < MIN_ORDER_USD) {
    return { ...empty, error: "Minimum order is $10" };
  }

  // A stop fills at its trigger or limit, not at the current mark.
  const entryPx = !isStop
    ? avgPx
    : input.type === "stop-market"
      ? input.triggerPx!
      : input.limitPx!;
  // Actual executable price for the immediate part; stops validate TP/SL
  // against their trigger/limit price.
  const immediatePx = !isStop ? fillPx : entryPx;
  // C4: TP/SL are validated against the position remaining after the fill,
  // not a prediction made before accounting for the fill.
  const attachedTpSlError = (pos: Position | undefined): string | undefined => {
    if (!pos) return undefined;
    if (input.tp !== undefined) {
      if (!isPrice(input.tp)) return "Invalid take profit";
      const valid =
        pos.side === "long" ? input.tp > pos.entryPx : input.tp < pos.entryPx;
      if (!valid) return "Invalid take profit";
    }
    if (input.sl !== undefined) {
      if (!isPrice(input.sl)) return "Invalid stop loss";
      const valid =
        pos.side === "long" ? input.sl < pos.entryPx : input.sl > pos.entryPx;
      if (!valid) return "Invalid stop loss";
    }
    return undefined;
  };

  // With nothing filling immediately the current position is unchanged; only
  // the resting remainder (checked below) can affect it.
  if (fillSize > EPS) {
    const immediate = previewFill(
      state,
      takerFill(input, ctx, fillSize, immediatePx),
    ).position;
    const immediateError = attachedTpSlError(immediate);
    if (immediateError) return { ...empty, error: immediateError };
  }

  // A resting remainder must also leave TP/SL valid against the position it
  // produces when it later fills. Only orders that can rest are checked;
  // IOC cancels its remainder instead of resting.
  const restingRemainder = !isStop ? Math.max(0, input.size - fillSize) : 0;
  if (
    input.type === "limit" &&
    input.tif !== "ioc" &&
    restingRemainder > EPS &&
    isPrice(input.limitPx)
  ) {
    const withImmediate = draftOf(state);
    if (fillSize > EPS) {
      applyFill(withImmediate, takerFill(input, ctx, fillSize, immediatePx));
    }
    const resting = previewFill(
      withImmediate,
      takerFill(input, ctx, restingRemainder, input.limitPx!),
    ).position;
    const restingError = attachedTpSlError(resting);
    if (restingError) return { ...empty, error: restingError };
  }

  // C3: reduce-only never changes margin mode or leverage, so it needs no new
  // margin. Spot is 1x isolated, so margin equals the full notional. Stops
  // report indicative margin/fee but lock nothing at placement.
  const margin = input.reduceOnly ? 0 : notional / input.leverage;
  // M1: charge the fee only on the size that actually fills.
  const fee = fillSize * fillPx * TAKER_FEE;
  if (!isStop) {
    // The unfilled part of a resting limit reserves margin at its limit.
    const reserve =
      input.type === "limit" && !input.reduceOnly && input.tif !== "ioc"
        ? ((input.size - fillSize) * input.limitPx!) / input.leverage
        : 0;
    // H1/H2: judged on the whole resulting account at the caller's live
    // marks, so a close can pay its fee from the margin it releases. The
    // collateral estimate is based on the executable fill, not the requested
    // size; only a remainder that will rest reserves additional collateral.
    const affordable = canAfford(
      state,
      takerFill(input, ctx, fillSize, fillPx),
      marksFor(input.coin, ctx),
      reserve,
    );
    if (!affordable) {
      return { ...empty, error: "Insufficient margin" };
    }
  }

  const slippagePct = Math.abs(avgPx - ctx.markPx) / ctx.markPx;
  const liqPx = projectedLiqPx(state, input, ctx, fillPx, fillSize);

  return { avgPx, slippagePct, notional, margin, fee, liqPx };
}
export function placeOrder(
  state: AccountState,
  order: OrderInput,
  ctx: MarketCtx,
  now: number,
): { state: AccountState; error?: string; fillId?: string } {
  const input = normalizeOrder(order, ctx);
  const time = timeOf(now);
  const estimate = estimateOrder(state, input, ctx);

  if (estimate.error) {
    const draft = draftOf(state);
    recordOrder(draft, {
      id: takeId(draft, "order"),
      coin: input.coin,
      side: input.side,
      type: input.type === "market" ? "market" : "limit",
      kind: input.type === "market" ? undefined : input.type,
      size: input.size,
      limitPx: input.limitPx,
      triggerPx: input.triggerPx,
      status: "rejected",
      reason: estimate.error,
      time,
    });
    return { state: draft, error: estimate.error };
  }

  const draft = draftOf(state);
  const orderId = takeId(draft, "order");
  const base = {
    coin: input.coin,
    side: input.side,
    leverage: input.leverage,
    marginMode: input.marginMode,
    maxLeverage: ctx.maxLeverage,
    reduceOnly: Boolean(input.reduceOnly),
    tp: input.tp,
    sl: input.sl,
    time,
    spot: Boolean(ctx.spot),
  };
  const tif = input.tif ?? "gtc";

  // B1: stop orders are resting trigger orders; no fill and no margin lock
  // until the mark crosses the trigger.
  if (input.type === "stop-market" || input.type === "stop-limit") {
    draft.openOrders = [
      {
        ...base,
        id: orderId,
        type: "limit",
        kind: input.type,
        limitPx: input.limitPx ?? 0,
        triggerPx: input.triggerPx,
        tif,
        size: input.size,
        createdAt: time,
      },
      ...draft.openOrders,
    ];
    recordOrder(draft, {
      id: orderId,
      coin: input.coin,
      side: input.side,
      type: "limit",
      kind: input.type,
      size: input.size,
      limitPx: input.limitPx,
      triggerPx: input.triggerPx,
      reduceOnly: Boolean(input.reduceOnly),
      tif,
      status: "open",
      time,
    });
    return { state: draft };
  }

  if (input.type === "market") {
    // B3: market orders fill inside the slippage cap; the rest is not filled.
    const { filled, avgPx: fillPx } = walkMarket(input, ctx);
    const fill = applyFill(draft, {
      ...base,
      size: filled,
      px: fillPx,
      feeRate: TAKER_FEE,
      liquidity: "taker",
      reason: "order",
    });
    recordOrder(draft, {
      id: orderId,
      coin: input.coin,
      side: input.side,
      type: "market",
      size: filled,
      filled,
      status: "filled",
      time,
    });
    if (input.size - filled > EPS) {
      recordOrder(draft, {
        id: takeId(draft, "order"),
        coin: input.coin,
        side: input.side,
        type: "market",
        size: input.size - filled,
        status: "canceled",
        reason: "Unfilled beyond max slippage",
        time,
      });
    }
    return { state: draft, fillId: fill.id };
  }

  const limitPx = input.limitPx!;
  const levels = bookSide(ctx.book, input.side);
  let filled = 0;
  let fillPx = 0;
  const marketable = isMarketable(input, ctx);

  // B2: ALO (post-only) rejects if it would cross the book.
  if (tif === "alo" && marketable) {
    recordOrder(draft, {
      id: orderId,
      coin: input.coin,
      side: input.side,
      type: "limit",
      size: input.size,
      limitPx,
      status: "rejected",
      reason: "Post-only order would match",
      time,
    });
    return { state: draft, error: "Post-only order would match" };
  }

  if (marketable) {
    // Limit orders are bounded by their limit price, not the slippage cap
    // (the cap is a market-order guard in walkMarket). Mark-based simulation
    // only when no book was provided; a provided book with an empty required
    // side has nothing fillable.
    if (ctx.book !== undefined) {
      const walk = walkBook(levels, input.size, limitPx, input.side);
      filled = Math.min(input.size, walk.filled);
      fillPx = walk.avgPx;
    } else {
      filled = input.size;
      fillPx = ctx.markPx;
    }
  }

  let fillId: string | undefined;
  if (filled > EPS && isPrice(fillPx)) {
    const fill = applyFill(draft, {
      ...base,
      size: filled,
      px: fillPx,
      feeRate: TAKER_FEE,
      liquidity: "taker",
      reason: "order",
    });
    fillId = fill.id;
  }

  const remaining = input.size - filled;
  const open = remaining > EPS;
  // A partly filled IOC keeps a row for the fill; the remainder gets its own.
  const partialIoc = tif === "ioc" && open && fillId !== undefined;
  recordOrder(draft, {
    id: orderId,
    coin: input.coin,
    side: input.side,
    type: "limit",
    size: partialIoc ? filled : input.size,
    filled: fillId === undefined ? undefined : filled,
    limitPx,
    status: open && !partialIoc ? "open" : "filled",
    time,
  });

  if (open) {
    if (tif === "ioc") {
      // B2: IOC cancels the unfilled remainder instead of resting it.
      recordOrder(draft, {
        id: partialIoc ? takeId(draft, "order") : orderId,
        coin: input.coin,
        side: input.side,
        type: "limit",
        size: remaining,
        limitPx,
        status: "canceled",
        reason: "IOC remainder",
        time,
      });
    } else {
      draft.openOrders = [
        {
          id: orderId,
          coin: input.coin,
          side: input.side,
          type: "limit",
          size: remaining,
          limitPx,
          leverage: input.leverage,
          marginMode: input.marginMode,
          reduceOnly: Boolean(input.reduceOnly),
          tp: input.tp,
          sl: input.sl,
          maxLeverage: ctx.maxLeverage,
          kind: "limit",
          tif,
          createdAt: time,
          // Baseline mark for crossing detection: an unchanged mark cannot
          // fill an order placed against it.
          lastMarkPx: ctx.markPx,
          ...(ctx.spot ? { spot: true } : {}),
        },
        ...draft.openOrders,
      ];
    }
  }

  return { state: draft, fillId };
}

export function cancelOrder(
  state: AccountState,
  id: string,
  now: number,
): AccountState {
  const order = state.openOrders.find((open) => open.id === id);
  if (!order) return state;
  const draft = draftOf(state);
  draft.openOrders = draft.openOrders.filter((open) => open.id !== id);
  recordOrder(draft, {
    id: order.id,
    coin: order.coin,
    side: order.side,
    type: "limit",
    kind: order.kind,
    size: order.size,
    limitPx: isPrice(order.limitPx) ? order.limitPx : undefined,
    triggerPx: order.triggerPx,
    status: "canceled",
    time: timeOf(now),
  });
  return draft;
}

export function closePosition(
  state: AccountState,
  coin: string,
  ctx: MarketCtx,
  now: number,
  fraction = 1,
): AccountState {
  const position = state.positions.find((pos) => pos.coin === coin);
  if (!position || !isPrice(ctx.markPx)) return state;
  if (!Number.isFinite(fraction) || fraction <= 0) return state;
  let requested = position.size * Math.min(1, fraction);
  // A partial close trades whole lots (below one lot it is a no-op); a full
  // close takes the position as held.
  if (fraction < 1 && ctx.szDecimals !== undefined) {
    const lot = 10 ** ctx.szDecimals;
    requested = Math.floor(requested * lot + 1e-9) / lot;
  }
  if (!(requested > EPS)) return state;
  const side = position.side === "long" ? "short" : "long";
  const slippage =
    Number.isFinite(ctx.slippage) && ctx.slippage! >= 0
      ? ctx.slippage!
      : DEFAULT_SLIPPAGE;
  const levels = bookSide(ctx.book, side);
  const bookProvided = ctx.book !== undefined;
  const walk = walkBook(levels, requested, undefined, side, {
    markPx: ctx.markPx,
    slippage,
  });
  let size = Math.min(requested, walk.filled);
  let px = walk.avgPx;
  if (size <= EPS) {
    // No book: preserve the explicit fallback; a provided book with an empty
    // required side or no fillable depth leaves the remainder open.
    if (!bookProvided) {
      size = requested;
      px = ctx.markPx * (1 + direction(side) * slippage);
    } else {
      return state;
    }
  }
  const draft = draftOf(state);
  applyFill(draft, {
    coin,
    side,
    size,
    px,
    leverage: position.leverage,
    marginMode: position.marginMode,
    maxLeverage: position.maxLeverage,
    reduceOnly: true,
    feeRate: TAKER_FEE,
    liquidity: "taker",
    reason: "close",
    time: timeOf(now),
    spot: position.spot ?? Boolean(ctx.spot),
  });
  return draft;
}

// C4: validate TP/SL against the position. Returns an error message or
// undefined when the values are acceptable (unset values are always fine).
export function validateTpSl(
  position: Position,
  tp?: number,
  sl?: number,
): string | undefined {
  const entry = position.entryPx;
  if (!isPrice(entry)) return "Invalid entry price";
  if (tp !== undefined) {
    if (!isPrice(tp)) return "Invalid take profit";
    const above = position.side === "long" ? tp > entry : tp < entry;
    if (!above) {
      return position.side === "long"
        ? "Take profit must be above entry"
        : "Take profit must be below entry";
    }
  }
  if (sl !== undefined) {
    if (!isPrice(sl)) return "Invalid stop loss";
    const below = position.side === "long" ? sl < entry : sl > entry;
    if (!below) {
      return position.side === "long"
        ? "Stop loss must be below entry"
        : "Stop loss must be above entry";
    }
  }
  return undefined;
}

export function setTpSl(
  state: AccountState,
  coin: string,
  tp?: number,
  sl?: number,
): AccountState {
  const index = state.positions.findIndex((pos) => pos.coin === coin);
  if (index === -1) return state;
  const position = state.positions[index];
  // C4: invalid values leave the state unchanged.
  if (validateTpSl(position, tp, sl)) return state;
  const nextTp = isPrice(tp) ? tp : undefined;
  const nextSl = isPrice(sl) ? sl : undefined;
  if (position.tp === nextTp && position.sl === nextSl) return state;
  const draft = draftOf(state);
  draft.positions[index] = { ...position, tp: nextTp, sl: nextSl };
  return draft;
}
export function liquidationPrice(
  position: Position,
  state: AccountState,
  marks: Record<string, number>,
): number | null {
  if (
    position.spot ||
    !Number.isFinite(position.size) ||
    position.size <= 0 ||
    !isPrice(position.entryPx) ||
    !Number.isFinite(position.leverage) ||
    position.leverage <= 0
  ) {
    return null;
  }

  const rate = mmr(position.maxLeverage);
  const dir = direction(position.side);
  const size = position.size;
  let margin: number;

  if (position.marginMode === "isolated") {
    margin = Number.isFinite(position.margin)
      ? Math.max(0, position.margin)
      : 0;
  } else {
    let crossPnl = 0;
    let otherCrossMaintenance = 0;
    for (const other of state.positions) {
      if (other.marginMode === "isolated" || other.spot) continue;
      const mark = isPrice(marks[other.coin])
        ? marks[other.coin]
        : other.entryPx;
      const upnl = other.size * (mark - other.entryPx) * direction(other.side);
      if (other.coin === position.coin) continue;
      crossPnl += upnl;
      otherCrossMaintenance += other.size * mark * mmr(other.maxLeverage);
    }
    margin = state.balance + crossPnl - otherCrossMaintenance;
  }

  const px =
    (position.entryPx * size - dir * margin) / (size * (1 - dir * rate));
  return Number.isFinite(px) && px > 0 ? px : null;
}

function triggerFor(position: Position, mark: number): "tp" | "sl" | null {
  if (
    Number.isFinite(position.tp) &&
    (position.side === "long" ? mark >= position.tp! : mark <= position.tp!)
  ) {
    return "tp";
  }
  if (
    Number.isFinite(position.sl) &&
    (position.side === "long" ? mark <= position.sl! : mark >= position.sl!)
  ) {
    return "sl";
  }
  return null;
}

function isLiquidatable(
  position: Position,
  state: AccountState,
  marks: Record<string, number>,
): boolean {
  const liqPx = liquidationPrice(position, state, marks);
  if (liqPx === null) return false;
  const mark = marks[position.coin];
  return position.side === "long" ? mark <= liqPx : mark >= liqPx;
}

function closeAt(
  state: AccountState,
  position: Position,
  px: number,
  reason: "tp" | "sl" | "liquidation",
  time: number,
  feeRate: number,
  forfeitMargin: boolean,
): void {
  applyFill(state, {
    coin: position.coin,
    side: position.side === "long" ? "short" : "long",
    size: position.size,
    px,
    leverage: position.leverage,
    marginMode: position.marginMode,
    maxLeverage: position.maxLeverage,
    reduceOnly: true,
    feeRate,
    liquidity: "taker",
    reason,
    time,
    forfeitMargin,
    spot: position.spot,
  });
}

export function onMarks(
  state: AccountState,
  marks: Record<string, number>,
  now: number,
): AccountState {
  const time = timeOf(now);
  let draft: AccountState | undefined;
  const get = (): AccountState => (draft ??= draftOf(state));
  // An earlier fill in this update may have canceled a later order.
  const isOpen = (id: string): boolean =>
    (draft ?? state).openOrders.some((open) => open.id === id);

  for (const order of state.openOrders) {
    if (order.kind !== "limit" || !isOpen(order.id)) continue;
    const mark = marks[order.coin];
    if (!isPrice(mark) || !isPrice(order.limitPx)) continue;
    // Require the mark to cross the limit strictly after the order is placed
    // (marks proxy maker fills).
    const crossed =
      order.side === "long" ? mark < order.limitPx : mark > order.limitPx;
    const prevMark = order.lastMarkPx;
    const wasCrossed =
      prevMark !== undefined &&
      (order.side === "long"
        ? prevMark < order.limitPx
        : prevMark > order.limitPx);
    if (!crossed || wasCrossed) {
      // Only a mark that moves back off the limit changes what a later one
      // means; tracking every tick would save the whole account each time.
      if (crossed || !wasCrossed) continue;
      const next = get();
      next.openOrders = next.openOrders.map((open) =>
        open.id === order.id ? { ...open, lastMarkPx: mark } : open,
      );
      continue;
    }

    const next = get();
    const position = next.positions.find((pos) => pos.coin === order.coin);

    if (order.reduceOnly && (!position || position.side === order.side)) {
      next.openOrders = next.openOrders.filter((open) => open.id !== order.id);
      recordOrder(next, {
        id: order.id,
        coin: order.coin,
        side: order.side,
        type: "limit",
        size: order.size,
        limitPx: order.limitPx,
        status: "canceled",
        reason: "No position to reduce",
        time,
      });
      continue;
    }

    const size = order.reduceOnly
      ? Math.min(order.size, position!.size)
      : order.size;
    if (size <= EPS) continue;

    const fill: FillParams = {
      coin: order.coin,
      side: order.side,
      size,
      px: order.limitPx,
      leverage: order.leverage,
      marginMode: order.marginMode,
      maxLeverage: order.maxLeverage,
      reduceOnly: order.reduceOnly,
      tp: order.tp,
      sl: order.sl,
      feeRate: MAKER_FEE,
      liquidity: "maker",
      reason: "order",
      time,
      spot: order.spot ?? position?.spot,
    };
    // Removed first, so its own reservation does not count against it.
    next.openOrders = next.openOrders.filter((open) => open.id !== order.id);
    const error = fillError(next, fill, marks);
    if (!error) applyFill(next, fill);
    recordOrder(next, {
      id: order.id,
      coin: order.coin,
      side: order.side,
      type: "limit",
      size: order.size,
      filled: error ? undefined : size,
      limitPx: order.limitPx,
      status: error ? "rejected" : "filled",
      reason: error,
      time,
    });
  }

  // B1: stop orders fire when the mark crosses the trigger price: long stops
  // trigger at or above the trigger, short stops at or below it.
  for (const order of state.openOrders) {
    const kind = order.kind;
    if (kind !== "stop-market" && kind !== "stop-limit") continue;
    if (!isOpen(order.id)) continue;
    const mark = marks[order.coin];
    if (!isPrice(mark) || !isPrice(order.triggerPx)) continue;
    const triggered =
      order.side === "long"
        ? mark >= order.triggerPx!
        : mark <= order.triggerPx!;
    if (!triggered) continue;

    const next = get();
    const position = next.positions.find((pos) => pos.coin === order.coin);
    if (order.reduceOnly && (!position || position.side === order.side)) {
      next.openOrders = next.openOrders.filter((open) => open.id !== order.id);
      recordOrder(next, {
        id: order.id,
        coin: order.coin,
        side: order.side,
        type: "limit",
        kind: order.kind,
        size: order.size,
        limitPx: order.limitPx,
        triggerPx: order.triggerPx,
        reduceOnly: true,
        tif: order.tif,
        status: "canceled",
        reason: "No position to reduce",
        time,
      });
      continue;
    }
    recordOrder(next, {
      id: order.id,
      coin: order.coin,
      side: order.side,
      type: "limit",
      kind: order.kind,
      size: order.size,
      limitPx: order.limitPx,
      triggerPx: order.triggerPx,
      reduceOnly: order.reduceOnly,
      tif: order.tif,
      status: "triggered",
      time,
    });

    const stopSize = order.reduceOnly
      ? Math.min(order.size, position?.size ?? 0)
      : order.size;
    const stopFill = (px: number): FillParams => ({
      coin: order.coin,
      side: order.side,
      size: stopSize,
      px,
      leverage: order.leverage,
      marginMode: order.marginMode,
      maxLeverage: order.maxLeverage,
      reduceOnly: order.reduceOnly,
      tp: order.tp,
      sl: order.sl,
      feeRate: TAKER_FEE,
      liquidity: "taker",
      reason: "order",
      time,
      spot: order.spot ?? position?.spot,
    });
    const rejectStop = (reason: string) => {
      next.openOrders = next.openOrders.filter((open) => open.id !== order.id);
      recordOrder(next, {
        id: order.id,
        coin: order.coin,
        side: order.side,
        type: "limit",
        kind: order.kind,
        size: order.size,
        limitPx: order.limitPx,
        triggerPx: order.triggerPx,
        reduceOnly: order.reduceOnly,
        tif: order.tif,
        status: "rejected",
        reason,
        time,
      });
    };
    const fillStop = (px: number) => {
      if (stopSize <= EPS) return;
      // Past its liquidation price an isolated position is liquidated below,
      // so a triggered reduce-only stop cannot close it first and charge free
      // collateral; liquidation takes precedence (matches attached-SL).
      const live = next.positions.find((pos) => pos.coin === order.coin);
      if (
        order.reduceOnly &&
        live?.marginMode === "isolated" &&
        isLiquidatable(live, next, marks)
      ) {
        return;
      }
      const fill = stopFill(px);
      const error = fillError(next, fill, marks);
      if (error) {
        rejectStop(error);
        return;
      }
      applyFill(next, fill);
      next.openOrders = next.openOrders.filter((open) => open.id !== order.id);
      recordOrder(next, {
        id: order.id,
        coin: order.coin,
        side: order.side,
        type: "limit",
        kind: order.kind,
        size: order.size,
        filled: stopSize,
        limitPx: order.limitPx,
        triggerPx: order.triggerPx,
        reduceOnly: order.reduceOnly,
        tif: order.tif,
        status: "filled",
        time,
      });
    };

    if (order.kind === "stop-market") {
      // B1: stop-market fills as taker at the mark.
      fillStop(mark);
    } else {
      // stop-limit becomes a resting limit; fills immediately if marketable.
      const limitPx = order.limitPx!;
      const marketable =
        order.side === "long" ? limitPx >= mark : limitPx <= mark;
      if (order.tif === "alo" && marketable) {
        next.openOrders = next.openOrders.filter(
          (open) => open.id !== order.id,
        );
        recordOrder(next, {
          id: order.id,
          coin: order.coin,
          side: order.side,
          type: "limit",
          kind: "limit",
          size: order.size,
          limitPx,
          reduceOnly: order.reduceOnly,
          tif: order.tif,
          status: "canceled",
          reason: "Post-only order would match",
          time,
        });
      } else if (order.tif === "ioc" && !marketable) {
        next.openOrders = next.openOrders.filter(
          (open) => open.id !== order.id,
        );
        recordOrder(next, {
          id: order.id,
          coin: order.coin,
          side: order.side,
          type: "limit",
          kind: "limit",
          size: order.size,
          limitPx,
          reduceOnly: order.reduceOnly,
          tif: order.tif,
          status: "canceled",
          reason: "IOC remainder",
          time,
        });
      } else if (marketable) {
        // IOC fills the crossing amount and cancels any unfilled remainder.
        fillStop(mark);
        if (order.tif === "ioc") {
          const rest = next.openOrders.find((open) => open.id === order.id);
          if (rest) {
            next.openOrders = next.openOrders.filter(
              (open) => open.id !== order.id,
            );
            recordOrder(next, {
              id: order.id,
              coin: order.coin,
              side: order.side,
              type: "limit",
              kind: "limit",
              size: rest.size,
              limitPx,
              reduceOnly: order.reduceOnly,
              tif: order.tif,
              status: "canceled",
              reason: "IOC remainder",
              time,
            });
          }
        }
      } else {
        const reserve = order.reduceOnly
          ? 0
          : (stopSize * limitPx) / order.leverage;
        // Resting only reserves margin; the fill and fee are checked when it
        // executes.
        if (stopSize <= EPS || reserve > summary(next, marks).available + EPS) {
          rejectStop("Insufficient margin");
        } else {
          next.openOrders = next.openOrders.filter(
            (open) => open.id !== order.id,
          );
          next.openOrders = [
            {
              id: order.id,
              coin: order.coin,
              side: order.side,
              type: "limit",
              kind: "limit",
              size: order.reduceOnly
                ? Math.min(order.size, position!.size)
                : order.size,
              limitPx,
              leverage: order.leverage,
              marginMode: order.marginMode,
              reduceOnly: order.reduceOnly,
              tp: order.tp,
              sl: order.sl,
              maxLeverage: order.maxLeverage,
              tif: order.tif,
              createdAt: order.createdAt,
              lastMarkPx: mark,
              ...(order.spot ? { spot: true } : {}),
            },
            ...next.openOrders,
          ];
          recordOrder(next, {
            id: order.id,
            coin: order.coin,
            side: order.side,
            type: "limit",
            kind: "limit",
            size: order.size,
            limitPx,
            reduceOnly: order.reduceOnly,
            tif: order.tif,
            status: "open",
            time,
          });
        }
      }
    }
  }

  const afterLimits = draft ?? state;
  for (const coin of afterLimits.positions.map((position) => position.coin)) {
    const mark = marks[coin];
    if (!isPrice(mark)) continue;
    const base = draft ?? state;
    const position = base.positions.find((pos) => pos.coin === coin);
    if (!position) continue;
    const reason = triggerFor(position, mark);
    if (!reason) continue;
    // Past its liquidation price an isolated position is liquidated below, so
    // a stop cannot charge free cash for more than the isolated margin.
    if (
      position.marginMode === "isolated" &&
      isLiquidatable(position, base, marks)
    ) {
      continue;
    }
    const next = get();
    const live = next.positions.find((pos) => pos.coin === coin);
    if (!live) continue;
    const again = triggerFor(live, mark);
    if (!again) continue;
    closeAt(next, live, mark, again, time, TAKER_FEE, false);
  }

  const afterTpSl = draft ?? state;
  for (const coin of afterTpSl.positions.map((position) => position.coin)) {
    const mark = marks[coin];
    if (!isPrice(mark)) continue;
    const base = draft ?? state;
    const position = base.positions.find((pos) => pos.coin === coin);
    if (!position || position.spot) continue;
    if (!isLiquidatable(position, base, marks)) continue;
    const next = get();
    const live = next.positions.find((pos) => pos.coin === coin);
    if (!live || live.spot) continue;
    closeAt(next, live, mark, "liquidation", time, 0, true);
  }

  return draft ?? state;
}
export function applyFunding(
  state: AccountState,
  rates: Record<string, number>,
  marks: Record<string, number>,
  time: number,
): AccountState {
  const boundary = timeOf(time);
  const pending = fundingDueOf(state);
  // One charge per coin and boundary: settled (also by another tab) or already
  // waiting is never added again, so separate timers can't pay twice.
  const known = new Set([
    ...fundingSettledOf(state),
    ...pending.map((row) => fundingSettlementKey(row.coin, row.time)),
  ]);
  // Charged on the positions held now, so settle a boundary before anything
  // after it changes them. Positions opened after it are not charged.
  const added: FundingDue[] = [];
  for (const position of state.positions) {
    if (position.spot || position.openedAt > boundary) continue;
    const key = fundingSettlementKey(position.coin, boundary);
    const rate = rates[position.coin];
    if (known.has(key) || !Number.isFinite(rate)) continue;
    known.add(key);
    added.push({
      coin: position.coin,
      side: position.side,
      size: position.size,
      rate,
      time: boundary,
      openedAt: position.openedAt,
    });
  }
  return settleFunding(
    added.length === 0
      ? state
      : { ...state, fundingDue: [...pending, ...added].slice(-MAX_HISTORY) },
    marks,
  );
}

// Pays every waiting charge whose coin has a live mark; the rest stay pending.
function settleFunding(
  state: AccountState,
  marks: Record<string, number>,
): AccountState {
  const pending = fundingDueOf(state);
  const ready = pending.filter((row) => isPrice(marks[row.coin]));
  if (ready.length === 0) return state;
  const draft = draftOf(state);
  draft.fundingDue = pending.filter((row) => !isPrice(marks[row.coin]));
  const settled = new Set(fundingSettledOf(state));

  for (const row of ready) {
    const key = fundingSettlementKey(row.coin, row.time);
    if (settled.has(key)) continue;
    const payment =
      -direction(row.side) * row.size * marks[row.coin] * row.rate;
    if (!Number.isFinite(payment)) continue;
    settled.add(key);
    if (payment === 0) continue;
    // The position may have closed since the boundary; it still owes, from
    // the balance.
    const index = draft.positions.findIndex(
      (pos) =>
        pos.coin === row.coin &&
        pos.side === row.side &&
        pos.openedAt === row.openedAt,
    );
    const position: Position | undefined = draft.positions[index];
    let margin = position?.margin ?? 0;
    if (position?.marginMode === "isolated") {
      // M1: clamp isolated funding so a payment larger than the margin doesn't
      // silently vanish; the excess is drawn from the balance.
      margin = Math.max(0, position.margin + payment);
      draft.balance -= margin - (position.margin + payment);
    } else {
      draft.balance += payment;
    }
    if (position) {
      draft.positions[index] = {
        ...position,
        margin,
        fundingPaid: position.fundingPaid - payment,
      };
    }
    draft.funding = [
      {
        id: takeId(draft, "funding"),
        coin: row.coin,
        time: row.time,
        rate: row.rate,
        positionSize: row.size,
        side: row.side,
        payment,
      },
      ...draft.funding,
    ].slice(0, MAX_HISTORY);
  }

  // Keep only recent boundaries: enough to dedup current/historical keys
  // without growing localStorage forever.
  draft.fundingSettled = [...settled].slice(-MAX_HISTORY);
  return draft;
}

export function summary(
  state: AccountState,
  marks: Record<string, number>,
): Summary {
  const result = totals(state, marks);
  return { ...result, available: Math.max(0, result.available) };
}

// summary() with `available` left signed, so a shortfall stays visible.
function totals(state: AccountState, marks: Record<string, number>): Summary {
  let unrealizedPnl = 0;
  let isolatedMargin = 0;
  let isolatedUnrealized = 0;
  let marginUsed = 0;
  let maintenance = 0;
  let notional = 0;

  for (const position of state.positions) {
    const mark = isPrice(marks[position.coin])
      ? marks[position.coin]
      : position.entryPx;
    const positionNotional = position.size * mark;
    const pnl =
      position.size * (mark - position.entryPx) * direction(position.side);
    unrealizedPnl += pnl;
    if (position.marginMode === "isolated") {
      isolatedUnrealized += pnl;
      isolatedMargin += position.margin;
      marginUsed += position.margin;
    } else {
      // M2: guard against non-positive leverage.
      marginUsed +=
        position.leverage > 0 ? positionNotional / position.leverage : 0;
    }
    if (!position.spot) {
      maintenance += positionNotional * mmr(position.maxLeverage);
      notional += positionNotional;
    }
  }

  const equity = state.balance + isolatedMargin + unrealizedPnl;

  let orderMargin = 0;
  for (const order of state.openOrders) {
    if (order.reduceOnly) continue;
    // Stop orders reserve no margin until triggered; a stop-limit only
    // reserves margin once it has become a resting limit order.
    if (order.kind === "stop-market" || order.kind === "stop-limit") continue;
    const px = isPrice(order.limitPx)
      ? order.limitPx
      : isPrice(marks[order.coin])
        ? marks[order.coin]
        : 0;
    if (isPrice(px) && order.leverage > 0) {
      orderMargin += (order.size * px) / order.leverage;
    }
  }

  // Free buying power comes from free cash and cross collateral; isolated
  // unrealized PnL stays in equity but cannot back other orders. Existing
  // deductions for margin used and order margin are preserved.
  const available = equity - isolatedUnrealized - marginUsed - orderMargin;
  const marginRatio = equity > 0 ? maintenance / equity : 1;
  const accountLeverage = equity > 0 ? notional / equity : 0;

  return {
    equity,
    unrealizedPnl,
    marginUsed,
    maintenance,
    available,
    marginRatio,
    accountLeverage,
  };
}

export function deposit(state: AccountState, amount: number): AccountState {
  if (!Number.isFinite(amount) || amount <= 0) return state;
  return { ...state, balance: state.balance + amount };
}

interface HookState {
  account: AccountState;
  lastError?: string;
  /** The account loaded from storage, so callers can tell it from new fills. */
  restored?: AccountState;
  /** The storage key `account` was loaded or started for. */
  key?: string;
}

type AccountAction =
  | { type: "replace"; account: AccountState; key?: string }
  | { type: "restore"; account: AccountState; key: string }
  | {
      type: "marks";
      marks: Record<string, number>;
      now: number;
    }
  | {
      type: "funding";
      rates: Record<string, number>;
      marks: Record<string, number>;
      now: number;
    }
  | { type: "place"; input: OrderInput; ctx: MarketCtx; now: number }
  | { type: "cancel"; id: string; now: number }
  | {
      type: "close";
      coin: string;
      ctx: MarketCtx;
      fraction?: number;
      now: number;
    }
  | { type: "tpSl"; coin: string; tp?: number; sl?: number }
  | { type: "deposit"; amount: number }
  | {
      type: "demo";
      markets: {
        coin: string;
        markPx: number;
        maxLeverage: number;
        funding: number;
      }[];
      now: number;
    };

function accountReducer(state: HookState, action: AccountAction): HookState {
  switch (action.type) {
    case "restore":
      return {
        account: action.account,
        restored: action.account,
        key: action.key,
      };
    case "replace": {
      const key = action.key ?? state.key;
      return state.account === action.account && state.key === key
        ? state
        : { account: action.account, lastError: state.lastError, key };
    }
    case "marks": {
      const account = onMarks(
        settleFunding(state.account, action.marks),
        action.marks,
        action.now,
      );
      return account === state.account ? state : { ...state, account };
    }
    case "funding": {
      const account = applyFunding(
        state.account,
        action.rates,
        action.marks,
        action.now,
      );
      return account === state.account ? state : { ...state, account };
    }
    case "place": {
      const result = placeOrder(
        state.account,
        action.input,
        action.ctx,
        action.now,
      );
      return { ...state, account: result.state, lastError: result.error };
    }
    case "cancel": {
      const account = cancelOrder(state.account, action.id, action.now);
      return account === state.account ? state : { ...state, account };
    }
    case "close": {
      const account = closePosition(
        state.account,
        action.coin,
        action.ctx,
        action.now,
        action.fraction,
      );
      return account === state.account ? state : { ...state, account };
    }
    case "tpSl": {
      const account = setTpSl(state.account, action.coin, action.tp, action.sl);
      return account === state.account ? state : { ...state, account };
    }
    case "deposit": {
      const account = deposit(state.account, action.amount);
      return account === state.account ? state : { ...state, account };
    }
    case "demo": {
      const { markets, now: actionNow } = action;
      // Only replace if the current account is still pristine
      const isPristine =
        state.account.seq === 0 &&
        state.account.positions.length === 0 &&
        state.account.openOrders.length === 0 &&
        state.account.fills.length === 0 &&
        state.account.balance === STARTING_BALANCE;
      if (isPristine) {
        const newAccount = createDemoAccount(markets, actionNow);
        return { ...state, account: newAccount };
      }
      return state;
    }
  }
}

/**
 * What the terminal needs from an account. `useAccount` is the simulated one;
 * pass your own to `<PerpsTerminal account={...} />` to trade on a real venue.
 */
export interface TerminalAccount {
  state: AccountState;
  summary: Summary;
  place: (input: OrderInput, ctx: MarketCtx) => void;
  cancel: (id: string) => void;
  close: (coin: string, ctx: MarketCtx, fraction?: number) => void;
  setTpSl: (coin: string, tp?: number, sl?: number) => void;
}

// A saved list is usable when every row has its required strings and numbers,
// and any optional price it carries is a number.
function areRows(list: unknown, strings: string, numbers: string): boolean {
  return (
    Array.isArray(list) &&
    list.every((row: unknown) => {
      if (!row || typeof row !== "object") return false;
      const fields = row as Record<string, unknown>;
      return (
        strings.split(" ").every((name) => typeof fields[name] === "string") &&
        numbers.split(" ").every((name) => Number.isFinite(fields[name])) &&
        ["tp", "sl", "limitPx", "triggerPx", "lastMarkPx", "filled"].every(
          (name) =>
            fields[name] === undefined ||
            fields[name] === null ||
            Number.isFinite(fields[name]),
        )
      );
    })
  );
}

// Revision counter stored alongside the account (not part of AccountState).
function revisionFromRaw(raw: string | null): number {
  if (!raw) return 0;
  try {
    const value: unknown = JSON.parse(raw);
    if (!value || typeof value !== "object") return 0;
    const revision = (value as { revision?: number }).revision;
    return Number.isFinite(revision) ? revision! : 0;
  } catch {
    return 0;
  }
}

function storedRevision(key: string): number {
  try {
    return revisionFromRaw(window.localStorage.getItem(key));
  } catch {
    return 0;
  }
}

// Account snapshot with any persisted revision stripped back off.
function stripRevision(
  value: AccountState & { revision?: number },
): AccountState {
  const { revision, ...account } = value;
  void revision;
  return account;
}

function readStoredAccount(key: string): AccountState | null {
  try {
    const raw = window.localStorage.getItem(key);
    const value: unknown = raw ? JSON.parse(raw) : null;
    if (!value || typeof value !== "object") return null;
    const stored = value as AccountState;
    return Number.isFinite(stored.balance) &&
      Number.isFinite(stored.seq) &&
      areRows(
        stored.positions,
        "coin side marginMode",
        "size entryPx leverage margin maxLeverage realizedPnl fundingPaid openedAt",
      ) &&
      areRows(
        stored.openOrders,
        "id coin side marginMode kind tif",
        "size limitPx leverage maxLeverage createdAt",
      ) &&
      areRows(
        stored.fills,
        "id coin side liquidity reason",
        "px size fee realizedPnl time",
      ) &&
      areRows(
        stored.funding,
        "id coin side",
        "time rate positionSize payment",
      ) &&
      areRows(stored.orders, "id coin side type status", "size time")
      ? {
          ...stored,
          // Restored settlement identities drive duplicate funding checks.
          fundingSettled: Array.isArray(stored.fundingSettled)
            ? stored.fundingSettled.filter(
                (key): key is string => typeof key === "string",
              )
            : [],
          fundingDue: areRows(
            stored.fundingDue,
            "coin side",
            "size rate time openedAt",
          )
            ? stored.fundingDue!.slice(-MAX_HISTORY)
            : [],
        }
      : null;
  } catch {
    return null;
  }
}

/**
 * The simulated account. With a `storageKey` it is saved to `localStorage`
 * and restored on the next visit.
 */
export function useAccount(
  marks: Record<string, number>,
  fundingRates: Record<string, number>,
  storageKey?: string,
) {
  // The first render matches the server; the saved account loads after mount.
  const [initial] = useState(createAccount);
  const [hookState, setHookState] = useState<HookState>(() => ({
    account: initial,
  }));
  const { account, lastError, restored: restoredAccount } = hookState;
  const restored = useRef(false);
  // The newest state, ahead of the render, and the saved revision it matches.
  const current = useRef(hookState);
  const revisionRef = useRef(0);

  // Reads, applies and saves in one synchronous step. An account another tab
  // saved since our last look is adopted first, so the action replays on it
  // instead of overwriting it.
  const commit = useCallback(
    (action: AccountAction) => {
      let base = current.current;
      if (base.key && action.type !== "restore") {
        const revision = storedRevision(base.key);
        const stored =
          revision === revisionRef.current ? null : readStoredAccount(base.key);
        if (stored) {
          revisionRef.current = revision;
          base = accountReducer(base, {
            type: "restore",
            account: stripRevision(stored),
            key: base.key,
          });
        }
      }
      const next = accountReducer(base, action);
      if (next === current.current) return;
      current.current = next;
      setHookState(next);
      // Nothing to save for a load, an unchanged or the untouched account.
      if (
        !next.key ||
        action.type === "restore" ||
        next.account === base.account ||
        next.account === initial
      ) {
        return;
      }
      try {
        const revision = revisionRef.current + 1;
        window.localStorage.setItem(
          next.key,
          JSON.stringify({ ...next.account, revision }),
        );
        revisionRef.current = revision;
      } catch {
        // Private mode can refuse storage; the account still works in memory.
      }
    },
    [initial],
  );

  useEffect(() => {
    const stored = storageKey ? readStoredAccount(storageKey) : null;
    restored.current = stored !== null;
    if (!storageKey) return;
    revisionRef.current = storedRevision(storageKey);
    commit(
      stored
        ? { type: "restore", account: stripRevision(stored), key: storageKey }
        : { type: "replace", account: initial, key: storageKey },
    );
    // Until another key loads, changes are not saved anywhere.
    return () => {
      current.current = { ...current.current, key: undefined };
    };
  }, [storageKey, initial, commit]);

  // Cross-tab sync: adopt changes written by another tab for the same key.
  useEffect(() => {
    if (!storageKey) return;
    const onStorage = (event: StorageEvent) => {
      if (event.key !== storageKey) return;
      const stored = readStoredAccount(storageKey);
      if (!stored) return;
      revisionRef.current = storedRevision(storageKey);
      commit({
        type: "restore",
        account: stripRevision(stored),
        key: storageKey,
      });
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, [storageKey, commit]);

  const latest = useRef({ marks, rates: fundingRates });

  useEffect(() => {
    latest.current = { marks, rates: fundingRates };
  }, [marks, fundingRates]);

  // The next funding boundary not yet charged. Anything that changes positions
  // charges a passed one first, even when the timer is running late.
  const fundingAt = useRef(0);
  const pendingFunding = useRef(new Set<string>());
  const chargeDueFunding = useCallback(() => {
    const boundary = fundingAt.current;
    const now = Date.now();
    if (!boundary || now < boundary) return;
    pendingFunding.current.clear();
    for (const position of current.current.account.positions) {
      if (
        !position.spot &&
        position.openedAt <= boundary &&
        !Number.isFinite(latest.current.rates[position.coin])
      ) {
        pendingFunding.current.add(
          fundingSettlementKey(position.coin, boundary),
        );
      }
    }
    for (const key of pendingFunding.current) {
      const coin = key.slice(0, key.lastIndexOf("@"));
      if (Number.isFinite(latest.current.rates[coin]))
        pendingFunding.current.delete(key);
    }
    commit({
      type: "funding",
      rates: latest.current.rates,
      marks: latest.current.marks,
      now: boundary,
    });
    // Keep retrying this exact boundary while a held coin has no rate. The
    // timer below uses the past boundary as a signal for a short retry.
    if (pendingFunding.current.size === 0) fundingAt.current = nextHour(now);
  }, [commit]);

  useEffect(() => {
    chargeDueFunding();
    commit({ type: "marks", marks, now: Date.now() });
  }, [marks, chargeDueFunding, commit]);

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;

    function schedule() {
      const now = Date.now();
      fundingAt.current = nextHour(now);
      timer = setTimeout(
        () => {
          chargeDueFunding();
          schedule();
        },
        fundingAt.current > now ? fundingAt.current - now + 50 : 30_000,
      );
    }

    schedule();
    return () => clearTimeout(timer);
  }, [chargeDueFunding]);

  const place = useCallback(
    (input: OrderInput, ctx: MarketCtx) => {
      chargeDueFunding();
      commit({ type: "place", input, ctx, now: Date.now() });
    },
    [chargeDueFunding, commit],
  );
  const cancel = useCallback(
    (id: string) => commit({ type: "cancel", id, now: Date.now() }),
    [commit],
  );
  const close = useCallback(
    (coin: string, ctx: MarketCtx, fraction?: number) => {
      chargeDueFunding();
      commit({ type: "close", coin, ctx, fraction, now: Date.now() });
    },
    [chargeDueFunding, commit],
  );
  const updateTpSl = useCallback(
    (coin: string, tp?: number, sl?: number) =>
      commit({ type: "tpSl", coin, tp, sl }),
    [commit],
  );
  const depositFunds = useCallback(
    (amount: number) => commit({ type: "deposit", amount }),
    [commit],
  );
  const loadDemo = useCallback(
    (markets: Parameters<typeof createDemoAccount>[0]) => {
      // A saved account, even an emptied one, is never replaced by the demo.
      const key = current.current.key;
      if (restored.current || (key && readStoredAccount(key))) return;
      commit({ type: "demo", markets, now: Date.now() });
    },
    [commit],
  );
  const reset = useCallback(
    () => commit({ type: "replace", account: createAccount() }),
    [commit],
  );

  return {
    state: account,
    summary: summary(account, marks),
    place,
    cancel,
    close,
    setTpSl: updateTpSl,
    deposit: depositFunds,
    loadDemo,
    reset,
    lastError,
    restored: restoredAccount,
  };
}
