"use client";

import {
  Fragment,
  createContext,
  useContext,
  useEffect,
  useId,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { cn } from "@/lib/utils";
import type {
  AccountState,
  Fill,
  FundingEvent,
  OpenOrder,
  OrderRecord,
  Position,
} from "../engine";
import { liquidationPrice, validateTpSl } from "../engine";
import { CoinIcon, formatPrice, formatSize, formatUsd } from "../primitives";

type TabId = "positions" | "open" | "trades" | "funding" | "orders";

interface PositionsTabsProps {
  account: AccountState;
  marks: Record<string, number>;
  szDecimals: Record<string, number>;
  onClose: (coin: string, fraction?: number) => void;
  onCancel: (orderId: string) => void;
  onSetTpSl: (coin: string, tp?: number, sl?: number) => void;
  onSelectCoin: (coin: string) => void;
  /** Display names for raw market ids. */
  names?: Record<string, string>;
}

const LONG = "text-(--terminal-long)";
const SHORT = "text-(--terminal-short)";
const MUTED = "text-(--terminal-subtle)";
const focusRing =
  "focus-visible:outline-2 focus-visible:outline-(--terminal-accent)";

function dir(side: "long" | "short") {
  return side === "long" ? 1 : -1;
}

function formatTime(ts: number, now: number) {
  const d = new Date(ts);
  if (!Number.isFinite(ts) || d.getTime() <= 0) return "—";
  const today = new Date(now);
  const sameDay =
    d.getFullYear() === today.getFullYear() &&
    d.getMonth() === today.getMonth() &&
    d.getDate() === today.getDate();
  const hh = String(d.getHours()).padStart(2, "0");
  const mm = String(d.getMinutes()).padStart(2, "0");
  const ss = String(d.getSeconds()).padStart(2, "0");
  if (sameDay) return `${hh}:${mm}:${ss}`;
  const month = d.toLocaleString("en-US", { month: "short" });
  return `${month} ${d.getDate()} ${hh}:${mm}`;
}

// Today's local midnight. It is 0 on the server and during hydration, so the
// date format matches, then the current-day check becomes available.
const getServerToday = () => 0;
let todayStart = 0;
function startOfDay(offset = 0) {
  const d = new Date();
  return new Date(
    d.getFullYear(),
    d.getMonth(),
    d.getDate() + offset,
  ).getTime();
}
function getToday() {
  if (!todayStart) todayStart = startOfDay();
  return todayStart;
}
function subscribeToday(onChange: () => void) {
  let timer: ReturnType<typeof setTimeout>;
  function refresh() {
    todayStart = startOfDay();
    onChange();
    timer = setTimeout(refresh, startOfDay(1) - Date.now() + 50);
  }
  refresh();
  return () => clearTimeout(timer);
}
function useToday() {
  return useSyncExternalStore(subscribeToday, getToday, getServerToday);
}

function signedColor(value: number) {
  return value >= 0 ? LONG : SHORT;
}

function PnlCell({ value, roe }: { value: number; roe: number }) {
  const up = value >= 0;
  const cls = up ? LONG : SHORT;
  return (
    <div role="cell" className="tabular-nums">
      <div className={cn("text-sm font-medium", cls)}>
        {up ? "+" : "-"}
        {formatUsd(Math.abs(value))}
      </div>
      <div className="text-muted-foreground flex items-center gap-[3px] text-xs font-medium">
        <span aria-hidden="true" className={cn("text-[6px] font-normal", cls)}>
          {up ? "▲" : "▼"}
        </span>
        {roe >= 0 ? "" : "-"}
        {Math.abs(roe).toFixed(2)}%
      </div>
    </div>
  );
}

function SideText({ side }: { side: "long" | "short" }) {
  return (
    <span
      role="cell"
      className={cn(
        "text-xs font-medium uppercase",
        side === "long" ? LONG : SHORT,
      )}
    >
      {side}
    </span>
  );
}

function OrderType({ order }: { order: Pick<OrderRecord, "type" | "kind"> }) {
  return (
    <span role="cell" className="hidden text-xs uppercase @[640px]:block">
      {isStop(order) ? order.kind?.replace("-", " ") : order.type}
    </span>
  );
}

function isStop(order: Pick<OrderRecord, "kind">) {
  return order.kind === "stop-market" || order.kind === "stop-limit";
}

// A stop shows its trigger; a stop-limit shows the limit it places as well.
function OrderPrice({
  order,
}: {
  order: Pick<OrderRecord, "kind" | "limitPx" | "triggerPx">;
}) {
  const price = (px?: number) => (px !== undefined ? formatPrice(px) : "—");
  return (
    <span role="cell" className="tabular-nums">
      {isStop(order) ? (
        <>
          <span className="block">
            <span className={cn("text-[11px]", MUTED)}>Trig </span>
            {price(order.triggerPx)}
          </span>
          {order.kind === "stop-limit" ? (
            <span className="block">
              <span className={cn("text-[11px]", MUTED)}>Limit </span>
              {price(order.limitPx)}
            </span>
          ) : null}
        </>
      ) : (
        price(order.limitPx)
      )}
    </span>
  );
}

function EmptyState({ text }: { text: string }) {
  return (
    <div
      className={cn(
        "flex min-h-[120px] items-center justify-center text-sm",
        MUTED,
      )}
    >
      {text}
    </div>
  );
}

function TpSlEditor({
  position,
  onSave,
  onClear,
  onCancel,
}: {
  position: Position;
  onSave: (tp?: number, sl?: number) => void;
  onClear: () => void;
  onCancel: () => void;
}) {
  const id = useId();
  const [tpValue, setTpValue] = useState(position.tp?.toString() ?? "");
  const [slValue, setSlValue] = useState(position.sl?.toString() ?? "");
  const [tpEdited, setTpEdited] = useState(false);
  const [slEdited, setSlEdited] = useState(false);
  const [error, setError] = useState<string | null>(null);
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <label className="sr-only" htmlFor={`${id}-tp`}>
        Take profit
      </label>
      {/* Text inputs: a number input reports unparsable text as empty, which
          would silently clear the stored value. */}
      <input
        id={`${id}-tp`}
        type="text"
        inputMode="decimal"
        placeholder="TP"
        value={tpEdited ? tpValue : (position.tp?.toString() ?? "")}
        onChange={(e) => {
          setTpEdited(true);
          setTpValue(e.target.value);
          setError(null);
        }}
        className={cn(
          "bg-background border-border h-7 w-24 rounded-md border px-2 text-xs tabular-nums",
          focusRing,
        )}
      />
      <label className="sr-only" htmlFor={`${id}-sl`}>
        Stop loss
      </label>
      <input
        id={`${id}-sl`}
        type="text"
        inputMode="decimal"
        placeholder="SL"
        value={slEdited ? slValue : (position.sl?.toString() ?? "")}
        onChange={(e) => {
          setSlEdited(true);
          setSlValue(e.target.value);
          setError(null);
        }}
        className={cn(
          "bg-background border-border h-7 w-24 rounded-md border px-2 text-xs tabular-nums",
          focusRing,
        )}
      />
      <button
        type="button"
        onClick={() => {
          const tpTouched = tpEdited;
          const slTouched = slEdited;
          // Leave untouched fields at their live value: a fill that moved TP/SL
          // under an open editor must not be restored to a stale draft.
          const nextTp = tpTouched
            ? tpValue.trim() === ""
              ? undefined
              : Number(tpValue)
            : position.tp;
          const nextSl = slTouched
            ? slValue.trim() === ""
              ? undefined
              : Number(slValue)
            : position.sl;
          // Rejects non-numbers, non-positives and wrong-side prices.
          const invalid = validateTpSl(position, nextTp, nextSl);
          if (invalid) {
            setError(invalid);
            return;
          }
          onSave(nextTp, nextSl);
        }}
        className={cn(
          "border-border text-foreground hover:bg-muted h-7 rounded-md border px-2 text-xs font-medium",
          focusRing,
        )}
      >
        Save
      </button>
      <button
        type="button"
        onClick={onClear}
        className={cn(
          "text-muted-foreground hover:text-foreground h-7 rounded-md px-2 text-xs font-medium",
          focusRing,
        )}
      >
        Clear
      </button>
      <button
        type="button"
        onClick={onCancel}
        className={cn(
          "hover:text-foreground h-7 rounded-md px-2 text-xs text-(--terminal-subtle)",
          focusRing,
        )}
      >
        Cancel
      </button>
      {error ? (
        <p role="alert" className={cn("w-full text-xs", SHORT)}>
          {error}
        </p>
      ) : null}
    </div>
  );
}

function PositionsTable({
  positions,
  account,
  marks,
  szDecimals,
  onClose,
  onSetTpSl,
  onSelectCoin,
}: {
  positions: Position[];
  account: AccountState;
  marks: Record<string, number>;
  szDecimals: Record<string, number>;
  onClose: (coin: string, fraction?: number) => void;
  onSetTpSl: (coin: string, tp?: number, sl?: number) => void;
  onSelectCoin: (coin: string) => void;
}) {
  const names = useContext(NamesContext);
  const [editing, setEditing] = useState<string | null>(null);
  // The button that opened the editor, to hand focus back on close.
  const openerRef = useRef<HTMLButtonElement | null>(null);
  function closeEditor() {
    const opener = openerRef.current;
    opener?.focus();
    // Gone with its row, or hidden by a resize: fall back to the active tab.
    if (document.activeElement !== opener) {
      document
        .querySelector<HTMLElement>('#positions [aria-selected="true"]')
        ?.focus();
    }
    setEditing(null);
  }
  if (positions.length === 0) return <EmptyState text="No open positions" />;

  const grid =
    "grid-cols-[minmax(140px,1.2fr)_minmax(90px,1fr)_72px_92px_72px] @[640px]:grid-cols-[minmax(110px,1fr)_minmax(90px,1fr)_72px_72px_80px_96px_84px_64px_minmax(96px,1fr)_124px]";

  return (
    <div
      role="table"
      aria-label="Open positions"
      className="@container min-w-full"
    >
      <div
        role="row"
        className={cn(
          "bg-background border-border/60 sticky top-0 z-[5] grid min-w-full items-center gap-3 border-b px-3 py-1.5 text-xs text-(--terminal-subtle) select-none",
          grid,
        )}
      >
        <span role="columnheader">Coin</span>
        <span role="columnheader">Size</span>
        <span role="columnheader" className="hidden @[640px]:block">
          Entry
        </span>
        <span role="columnheader">Mark</span>
        <span role="columnheader" className="hidden @[640px]:block">
          Liq. price
        </span>
        <span role="columnheader">PnL</span>
        <span role="columnheader" className="hidden @[640px]:block">
          Margin
        </span>
        <span role="columnheader" className="hidden @[640px]:block">
          Funding
        </span>
        <span role="columnheader" className="hidden @[640px]:block">
          TP/SL
        </span>
        <span role="columnheader">Close</span>
      </div>
      {positions.map((position) => {
        const mark = marks[position.coin] ?? position.entryPx;
        const decimals = szDecimals[position.coin] ?? 2;
        const pnl =
          position.size * (mark - position.entryPx) * dir(position.side);
        const roe = position.margin > 0 ? (pnl / position.margin) * 100 : 0;
        const liq = liquidationPrice(position, account, marks);
        const nearLiq =
          liq !== null && Math.abs(liq - mark) / Math.max(mark, 1e-12) <= 0.1;
        // Scope the editor to the specific position (coin + openedAt), not just
        // its coin, so a replaced position requires a fresh editor and stale
        // inputs are never validated against the replacement.
        const positionKey = `${position.coin}:${position.openedAt}`;
        const isEditing = editing === positionKey;
        const toggleEditor = (event: React.MouseEvent<HTMLButtonElement>) => {
          openerRef.current = event.currentTarget;
          setEditing(isEditing ? null : positionKey);
        };
        return (
          <Fragment key={positionKey}>
            <div
              role="row"
              className={cn(
                "hover:bg-muted/60 grid min-w-full items-center gap-3 px-3 py-2 text-sm transition-colors duration-150",
                grid,
              )}
            >
              <div role="cell" className="flex min-w-0 items-center gap-2">
                <CoinIcon coin={iconOf(position.coin)} size={20} />
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => onSelectCoin(position.coin)}
                      className={cn(
                        "text-foreground truncate font-medium hover:underline",
                        focusRing,
                      )}
                    >
                      <CoinName coin={position.coin} />
                    </button>
                    <span className="text-muted-foreground bg-muted/60 rounded px-1 py-px text-[10px] font-medium">
                      {position.leverage}x
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5 text-xs">
                    <span className={position.side === "long" ? LONG : SHORT}>
                      {position.side === "long" ? "Long" : "Short"}
                    </span>
                    {/* Narrow containers hide the TP/SL column. */}
                    <button
                      type="button"
                      aria-label={`Edit TP/SL for ${position.coin.split(":").pop()}`}
                      aria-expanded={isEditing}
                      onClick={toggleEditor}
                      className={cn(
                        "hover:text-foreground rounded px-1 whitespace-nowrap text-(--terminal-subtle) @[640px]:hidden",
                        focusRing,
                      )}
                    >
                      TP/SL
                    </button>
                  </div>
                </div>
              </div>
              <div role="cell" className="tabular-nums">
                <div className="text-sm">
                  {formatSize(position.size, decimals)}
                </div>
                <div className={cn("text-xs", MUTED)}>
                  {formatUsd(position.size * mark)}
                </div>
              </div>
              <div role="cell" className="hidden tabular-nums @[640px]:block">
                {formatPrice(position.entryPx)}
              </div>
              <div role="cell" className="tabular-nums">
                {formatPrice(mark)}
              </div>
              <div
                role="cell"
                className={cn(
                  "hidden tabular-nums @[640px]:block",
                  nearLiq ? SHORT : undefined,
                )}
              >
                {liq === null ? "—" : formatPrice(liq)}
              </div>
              <PnlCell value={pnl} roe={roe} />
              <div role="cell" className="hidden tabular-nums @[640px]:block">
                <div className="text-sm">{formatUsd(position.margin)}</div>
                <div className={cn("text-xs", MUTED)}>
                  {position.marginMode === "cross" ? "Cross" : "Isolated"}
                </div>
              </div>
              <div
                role="cell"
                className={cn(
                  "hidden tabular-nums @[640px]:block",
                  signedColor(-position.fundingPaid),
                )}
              >
                {position.fundingPaid === 0
                  ? formatUsd(0)
                  : `${-position.fundingPaid > 0 ? "+" : "-"}${formatUsd(Math.abs(position.fundingPaid))}`}
              </div>
              <div role="cell" className="hidden @[640px]:block">
                <div className="flex items-center gap-1.5 tabular-nums">
                  <span className="text-xs">
                    {position.tp !== undefined || position.sl !== undefined
                      ? `${position.tp !== undefined ? formatPrice(position.tp) : "—"} / ${position.sl !== undefined ? formatPrice(position.sl) : "—"}`
                      : "—"}
                  </span>
                  <button
                    type="button"
                    aria-label={`Edit TP/SL for ${position.coin.split(":").pop()}`}
                    aria-expanded={isEditing}
                    onClick={toggleEditor}
                    className={cn(
                      "hover:text-foreground rounded px-1 text-xs text-(--terminal-subtle)",
                      focusRing,
                    )}
                  >
                    Edit
                  </button>
                </div>
              </div>
              <div role="cell" className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => onClose(position.coin)}
                  aria-label={`Market close ${names[position.coin] ?? position.coin} ${position.side}`}
                  className={cn(
                    "border-muted text-muted-foreground hover:bg-muted hover:text-foreground h-6 rounded-md border px-1.5 text-xs font-bold transition-[color,background-color,scale] duration-150 active:scale-[0.97]",
                    focusRing,
                  )}
                >
                  Market
                </button>
                <button
                  type="button"
                  onClick={() => onClose(position.coin, 0.5)}
                  aria-label={`Close 50% of ${names[position.coin] ?? position.coin} ${position.side}`}
                  className={cn(
                    "border-muted text-muted-foreground hover:bg-muted hover:text-foreground h-6 rounded-md border px-1.5 text-xs font-bold transition-[color,background-color,scale] duration-150 active:scale-[0.97]",
                    focusRing,
                  )}
                >
                  50%
                </button>
              </div>
            </div>
            {isEditing ? (
              <div role="row" className="border-border/40 border-b px-3 py-2">
                <div role="cell" aria-colspan={10}>
                  <TpSlEditor
                    position={position}
                    onSave={(tp, sl) => {
                      onSetTpSl(position.coin, tp, sl);
                      closeEditor();
                    }}
                    onClear={() => {
                      onSetTpSl(position.coin, undefined, undefined);
                      closeEditor();
                    }}
                    onCancel={closeEditor}
                  />
                </div>
              </div>
            ) : null}
          </Fragment>
        );
      })}
    </div>
  );
}

function OpenOrdersTable({
  orders,
  szDecimals,
  onCancel,
}: {
  orders: OpenOrder[];
  szDecimals: Record<string, number>;
  onCancel: (orderId: string) => void;
}) {
  const names = useContext(NamesContext);
  const now = useToday();
  if (orders.length === 0) return <EmptyState text="No open orders" />;
  const grid =
    "grid-cols-[88px_minmax(90px,1fr)_56px_80px_72px_56px] @[640px]:grid-cols-[96px_minmax(100px,1fr)_64px_64px_88px_88px_72px_112px_72px]";
  return (
    <div
      role="table"
      aria-label="Open orders"
      className="@container min-w-full"
    >
      <div
        role="row"
        className={cn(
          "bg-background border-border/60 sticky top-0 z-[5] grid min-w-full items-center gap-3 border-b px-3 py-1.5 text-xs text-(--terminal-subtle) select-none",
          grid,
        )}
      >
        <span role="columnheader">Time</span>
        <span role="columnheader">Coin</span>
        <span role="columnheader">Side</span>
        <span role="columnheader" className="hidden @[640px]:block">
          Type
        </span>
        <span role="columnheader">Price</span>
        <span role="columnheader">Remaining</span>
        <span role="columnheader" className="hidden @[640px]:block">
          Reduce only
        </span>
        <span role="columnheader" className="hidden @[640px]:block">
          TP/SL
        </span>
        <span role="columnheader">Cancel</span>
      </div>
      {orders.map((order) => {
        const decimals = szDecimals[order.coin] ?? 2;
        return (
          <div
            key={order.id}
            role="row"
            className={cn(
              "hover:bg-muted/60 grid min-w-full items-center gap-3 px-3 py-2 text-sm transition-colors duration-150",
              grid,
            )}
          >
            <span role="cell" className={cn("text-xs tabular-nums", MUTED)}>
              {formatTime(order.createdAt, now)}
            </span>
            <span role="cell" className="truncate font-medium">
              <CoinName coin={order.coin} />
            </span>
            <SideText side={order.side} />
            <OrderType order={order} />
            <OrderPrice order={order} />
            <span role="cell" className="tabular-nums">
              {formatSize(order.size, decimals)}
            </span>
            <span role="cell" className="hidden text-xs @[640px]:block">
              {order.reduceOnly ? "Yes" : "No"}
            </span>
            <span
              role="cell"
              className="hidden text-xs tabular-nums @[640px]:block"
            >
              {order.tp !== undefined || order.sl !== undefined
                ? `${order.tp !== undefined ? formatPrice(order.tp) : "—"} / ${order.sl !== undefined ? formatPrice(order.sl) : "—"}`
                : "—"}
            </span>
            <span role="cell">
              <button
                type="button"
                onClick={() => onCancel(order.id)}
                aria-label={`Cancel ${names[order.coin] ?? order.coin} ${order.side} order`}
                className={cn(
                  "text-muted-foreground hover:text-foreground w-fit text-xs font-medium",
                  focusRing,
                )}
              >
                Cancel
              </button>
            </span>
          </div>
        );
      })}
    </div>
  );
}

function TradeHistoryTable({
  fills,
  szDecimals,
}: {
  fills: Fill[];
  szDecimals: Record<string, number>;
}) {
  const now = useToday();
  if (fills.length === 0) return <EmptyState text="No trades yet" />;
  const grid =
    "grid-cols-[88px_minmax(90px,1fr)_56px_80px_88px] @[640px]:grid-cols-[96px_minmax(100px,1fr)_64px_88px_88px_72px_96px_72px_88px]";
  return (
    <div
      role="table"
      aria-label="Trade history"
      className="@container min-w-full"
    >
      <div
        role="row"
        className={cn(
          "bg-background border-border/60 sticky top-0 z-[5] grid min-w-full items-center gap-3 border-b px-3 py-1.5 text-xs text-(--terminal-subtle) select-none",
          grid,
        )}
      >
        <span role="columnheader">Time</span>
        <span role="columnheader">Coin</span>
        <span role="columnheader">Side</span>
        <span role="columnheader">Price</span>
        <span role="columnheader" className="hidden @[640px]:block">
          Size
        </span>
        <span role="columnheader" className="hidden @[640px]:block">
          Fee
        </span>
        <span role="columnheader">Realized PnL</span>
        <span role="columnheader" className="hidden @[640px]:block">
          Liquidity
        </span>
        <span role="columnheader" className="hidden @[640px]:block">
          Reason
        </span>
      </div>
      {fills.map((fill) => {
        const decimals = szDecimals[fill.coin] ?? 2;
        const reason =
          fill.reason === "tp"
            ? "TP"
            : fill.reason === "sl"
              ? "SL"
              : fill.reason.charAt(0).toUpperCase() + fill.reason.slice(1);
        return (
          <div
            key={fill.id}
            role="row"
            className={cn(
              "hover:bg-muted/60 grid min-w-full items-center gap-3 px-3 py-2 text-sm transition-colors duration-150",
              grid,
            )}
          >
            <span role="cell" className={cn("text-xs tabular-nums", MUTED)}>
              {formatTime(fill.time, now)}
            </span>
            <span role="cell" className="truncate font-medium">
              <CoinName coin={fill.coin} />
            </span>
            <SideText side={fill.side} />
            <span role="cell" className="tabular-nums">
              {formatPrice(fill.px)}
            </span>
            <span role="cell" className="hidden tabular-nums @[640px]:block">
              {formatSize(fill.size, decimals)}
            </span>
            <span role="cell" className="hidden tabular-nums @[640px]:block">
              {formatUsd(fill.fee)}
            </span>
            <span
              role="cell"
              className={cn("tabular-nums", signedColor(fill.realizedPnl))}
            >
              {fill.realizedPnl === 0
                ? formatUsd(0)
                : `${fill.realizedPnl > 0 ? "+" : "-"}${formatUsd(Math.abs(fill.realizedPnl))}`}
            </span>
            <span
              role="cell"
              className="hidden text-xs capitalize @[640px]:block"
            >
              {fill.liquidity}
            </span>
            <span
              role="cell"
              className={cn(
                "hidden text-xs @[640px]:block",
                fill.reason === "liquidation" ? SHORT : MUTED,
              )}
            >
              {reason}
            </span>
          </div>
        );
      })}
    </div>
  );
}

function FundingTable({
  funding,
  szDecimals,
}: {
  funding: FundingEvent[];
  szDecimals: Record<string, number>;
}) {
  const now = useToday();
  if (funding.length === 0)
    return <EmptyState text="No funding payments yet" />;
  const grid =
    "grid-cols-[88px_minmax(90px,1fr)_56px_80px_88px] @[640px]:grid-cols-[96px_minmax(100px,1fr)_64px_88px_88px_96px]";
  return (
    <div
      role="table"
      aria-label="Funding payments"
      className="@container min-w-full"
    >
      <div
        role="row"
        className={cn(
          "bg-background border-border/60 sticky top-0 z-[5] grid min-w-full items-center gap-3 border-b px-3 py-1.5 text-xs text-(--terminal-subtle) select-none",
          grid,
        )}
      >
        <span role="columnheader">Time</span>
        <span role="columnheader">Coin</span>
        <span role="columnheader">Side</span>
        <span role="columnheader" className="hidden @[640px]:block">
          Size
        </span>
        <span role="columnheader">Rate</span>
        <span role="columnheader">Payment</span>
      </div>
      {funding.map((event) => {
        const decimals = szDecimals[event.coin] ?? 2;
        const ratePct = event.rate * 100;
        return (
          <div
            key={event.id}
            role="row"
            className={cn(
              "hover:bg-muted/60 grid min-w-full items-center gap-3 px-3 py-2 text-sm transition-colors duration-150",
              grid,
            )}
          >
            <span role="cell" className={cn("text-xs tabular-nums", MUTED)}>
              {formatTime(event.time, now)}
            </span>
            <span role="cell" className="truncate font-medium">
              <CoinName coin={event.coin} />
            </span>
            <SideText side={event.side} />
            <span role="cell" className="hidden tabular-nums @[640px]:block">
              {formatSize(event.positionSize, decimals)}
            </span>
            <span
              role="cell"
              className="tabular-nums"
            >{`${ratePct > 0 ? "+" : ""}${ratePct.toFixed(4)}%`}</span>
            <span
              role="cell"
              className={cn("tabular-nums", signedColor(event.payment))}
            >
              {event.payment === 0
                ? formatUsd(0)
                : `${event.payment > 0 ? "+" : "-"}${formatUsd(Math.abs(event.payment))}`}
            </span>
          </div>
        );
      })}
    </div>
  );
}

function OrderHistoryTable({
  orders,
  szDecimals,
}: {
  orders: OrderRecord[];
  szDecimals: Record<string, number>;
}) {
  const now = useToday();
  if (orders.length === 0) return <EmptyState text="No orders yet" />;
  const grid =
    "grid-cols-[88px_minmax(90px,1fr)_56px_80px_96px] @[640px]:grid-cols-[96px_minmax(100px,1fr)_64px_64px_88px_88px_120px]";
  return (
    <div
      role="table"
      aria-label="Order history"
      className="@container min-w-full"
    >
      <div
        role="row"
        className={cn(
          "bg-background border-border/60 sticky top-0 z-[5] grid min-w-full items-center gap-3 border-b px-3 py-1.5 text-xs text-(--terminal-subtle) select-none",
          grid,
        )}
      >
        <span role="columnheader">Time</span>
        <span role="columnheader">Coin</span>
        <span role="columnheader">Side</span>
        <span role="columnheader" className="hidden @[640px]:block">
          Type
        </span>
        <span role="columnheader">Price</span>
        <span role="columnheader" className="hidden @[640px]:block">
          Size
        </span>
        <span role="columnheader">Status</span>
      </div>
      {orders.map((order) => {
        const decimals = szDecimals[order.coin] ?? 2;
        return (
          <div
            key={`${order.id}-${order.time}-${order.status}`}
            role="row"
            className={cn(
              "hover:bg-muted/60 grid min-w-full items-center gap-3 px-3 py-2 text-sm transition-colors duration-150",
              grid,
            )}
          >
            <span role="cell" className={cn("text-xs tabular-nums", MUTED)}>
              {formatTime(order.time, now)}
            </span>
            <span role="cell" className="truncate font-medium">
              <CoinName coin={order.coin} />
            </span>
            <SideText side={order.side} />
            <OrderType order={order} />
            <OrderPrice order={order} />
            <span role="cell" className="hidden tabular-nums @[640px]:block">
              {formatSize(order.size, decimals)}
            </span>
            <div role="cell" className="min-w-0">
              <div className="text-xs capitalize">{order.status}</div>
              {order.reason ? (
                <div className={cn("truncate text-[11px]", MUTED)}>
                  {order.reason}
                </div>
              ) : null}
            </div>
          </div>
        );
      })}
    </div>
  );
}

// Display names for raw market ids (`xyz:TSLA` → `TSLA`, `@107` → `HYPE/USDC`).
const NO_NAMES: Record<string, string> = {};
const NamesContext = createContext(NO_NAMES);

function CoinName({ coin }: { coin: string }) {
  const names = useContext(NamesContext);
  return <>{names[coin] ?? coin}</>;
}

function iconOf(coin: string) {
  return coin.split(":").pop() ?? coin;
}

export function PositionsTabs({
  account,
  marks,
  szDecimals,
  onClose,
  onCancel,
  onSetTpSl,
  onSelectCoin,
  names,
}: PositionsTabsProps) {
  const [tab, setTab] = useState<TabId>("positions");
  // The set of positions the first "Close all" click was made against.
  const [closeAllFor, setCloseAllFor] = useState<string | null>(null);
  const id = useId();

  const positions = account.positions;
  const positionSet = positions
    .map((p) => `${p.coin}:${p.side}:${p.openedAt}:${p.size}`)
    .sort()
    .join("|");

  useEffect(() => {
    if (closeAllFor === null) return;
    // A change to the position set invalidates the pending confirmation on the
    // first change, even if the set later returns to its original value. Defer
    // the clear so it is not a synchronous setState within an effect.
    if (positionSet !== closeAllFor) {
      setTimeout(() => setCloseAllFor(null), 0);
      return;
    }
    const timer = setTimeout(() => setCloseAllFor(null), 3000);
    return () => clearTimeout(timer);
  }, [closeAllFor, positionSet]);

  // Any position opened, closed or flipped since then needs a fresh confirm.
  const confirmCloseAll = closeAllFor === positionSet;
  const openOrders = account.openOrders;

  const tabs: { id: TabId; label: string; count?: number }[] = [
    { id: "positions", label: "Positions", count: positions.length },
    { id: "open", label: "Open orders", count: openOrders.length },
    { id: "trades", label: "Trade history" },
    { id: "funding", label: "Funding" },
    { id: "orders", label: "Order history" },
  ];

  return (
    <NamesContext.Provider value={names ?? NO_NAMES}>
      <section
        id="positions"
        aria-label="Positions and orders"
        className="border-border flex min-h-0 flex-col overflow-hidden rounded-xl border lg:h-full"
      >
        <div className="border-border flex h-10 shrink-0 items-center justify-between gap-3 border-b px-2 pl-3">
          <div
            role="tablist"
            aria-label="Positions and orders"
            onKeyDown={(event) => {
              const buttons = Array.from(
                event.currentTarget.querySelectorAll<HTMLButtonElement>(
                  '[role="tab"]',
                ),
              );
              const from = buttons.indexOf(event.target as HTMLButtonElement);
              if (
                !["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)
              )
                return;
              const to = {
                ArrowLeft: from - 1,
                ArrowRight: from + 1,
                Home: 0,
                End: buttons.length - 1,
              }[event.key];
              if (from < 0 || to === undefined) return;
              event.preventDefault();
              const next = buttons[(to + buttons.length) % buttons.length];
              next.focus();
              next.click();
            }}
            className="flex min-w-0 [scrollbar-width:none] items-center gap-3 overflow-x-auto text-sm"
          >
            {tabs.map((item, index) => {
              const active = tab === item.id;
              return (
                <Fragment key={item.id}>
                  {index > 0 ? (
                    <span
                      aria-hidden="true"
                      className="bg-border h-4 w-px shrink-0"
                    />
                  ) : null}
                  <button
                    type="button"
                    role="tab"
                    id={`${id}-${item.id}`}
                    aria-controls={`${id}-panel`}
                    aria-selected={active}
                    tabIndex={active ? 0 : -1}
                    onClick={() => setTab(item.id)}
                    className={cn(
                      "hover:text-muted-foreground whitespace-nowrap transition-colors duration-150",
                      focusRing,
                      active ? "text-foreground" : MUTED,
                    )}
                  >
                    {item.label}
                    {item.count !== undefined ? (
                      <span> ({item.count})</span>
                    ) : null}
                  </button>
                </Fragment>
              );
            })}
          </div>
          {tab === "positions" && positions.length > 0 ? (
            <button
              type="button"
              onClick={() => {
                if (!confirmCloseAll) {
                  setCloseAllFor(positionSet);
                  return;
                }
                for (const position of positions) onClose(position.coin);
                setCloseAllFor(null);
              }}
              className={cn(
                "text-muted-foreground hover:text-foreground shrink-0 rounded-md px-2 py-1 text-xs font-medium transition-colors duration-150",
                focusRing,
              )}
            >
              {confirmCloseAll ? "Confirm close all" : "Close all"}
            </button>
          ) : null}
        </div>

        <div
          role="tabpanel"
          id={`${id}-panel`}
          aria-labelledby={`${id}-${tab}`}
          tabIndex={0}
          className={cn(
            "min-h-0 flex-1 [scrollbar-width:none] overflow-auto focus-visible:-outline-offset-2",
            focusRing,
          )}
        >
          {tab === "positions" ? (
            <PositionsTable
              positions={positions}
              account={account}
              marks={marks}
              szDecimals={szDecimals}
              onClose={onClose}
              onSetTpSl={onSetTpSl}
              onSelectCoin={onSelectCoin}
            />
          ) : null}
          {tab === "open" ? (
            <OpenOrdersTable
              orders={openOrders}
              szDecimals={szDecimals}
              onCancel={onCancel}
            />
          ) : null}
          {tab === "trades" ? (
            <TradeHistoryTable fills={account.fills} szDecimals={szDecimals} />
          ) : null}
          {tab === "funding" ? (
            <FundingTable funding={account.funding} szDecimals={szDecimals} />
          ) : null}
          {tab === "orders" ? (
            <OrderHistoryTable
              orders={account.orders}
              szDecimals={szDecimals}
            />
          ) : null}
        </div>
      </section>
    </NamesContext.Provider>
  );
}
