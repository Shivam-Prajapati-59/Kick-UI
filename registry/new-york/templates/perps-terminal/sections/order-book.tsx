"use client";

import {
  Fragment,
  memo,
  useId,
  useEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
} from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { Check, ChevronDown } from "lucide-react";
import { OrderBook as BookLadder } from "@/components/ui/order-book";
import { hasSeed } from "../data";
import {
  useOrderBook,
  useTrades,
  type BookLevel,
  type FeedStatus,
} from "../market";
import {
  formatBookPrice,
  formatCompact,
  formatPrice,
  formatSize,
} from "../primitives";

const SIG_FIGS = [null, 5, 4, 3, 2] as const;
const FOCUS_RING =
  "focus-visible:outline-2 focus-visible:outline-(--terminal-accent)";

const TABS = [
  { id: "book", label: "Order book" },
  { id: "trades", label: "Trades" },
] as const;

type Tab = (typeof TABS)[number]["id"];
type Unit = "coin" | "usd";

/** Price step a server-side `nSigFigs` grouping produces at this price. */
function stepLabel(mid: number, sigFigs: number | null) {
  if (sigFigs == null) return "Full";
  if (!(mid > 0)) return `${sigFigs} sig.`;
  const exponent = Math.floor(Math.log10(mid)) + 1 - sigFigs;
  const step = 10 ** exponent;
  return exponent >= 0
    ? step.toLocaleString("en-US")
    : step.toFixed(Math.min(10, -exponent));
}

function decimalsOf(n: number) {
  const [digits, exponent = "0"] = String(n).split("e");
  return Math.max(0, (digits.split(".")[1]?.length ?? 0) - Number(exponent));
}

function timeLabel(time: number) {
  return new Date(time).toLocaleTimeString("en-US", {
    hour12: false,
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
}

function GroupingMenu({
  mid,
  value,
  onChange,
}: {
  mid: number;
  value: number | null;
  onChange: (value: number | null) => void;
}) {
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const optionRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const reduceMotion = useReducedMotion();

  const selectedIndex = Math.max(
    0,
    SIG_FIGS.findIndex((option) => option === value),
  );

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener("pointerdown", onPointerDown);
    return () => document.removeEventListener("pointerdown", onPointerDown);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    optionRefs.current[activeIndex]?.focus();
  }, [open, activeIndex]);

  const openMenu = (index: number) => {
    setActiveIndex(index);
    setOpen(true);
  };

  const closeMenu = (focusTrigger = true) => {
    setOpen(false);
    if (focusTrigger) triggerRef.current?.focus();
  };

  const selectIndex = (index: number) => {
    onChange(SIG_FIGS[index] ?? null);
    closeMenu();
  };

  const onTriggerKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
    if (
      event.key === "ArrowDown" ||
      event.key === "Enter" ||
      event.key === " "
    ) {
      event.preventDefault();
      if (!open) openMenu(selectedIndex);
    } else if (event.key === "Escape" && open) {
      event.preventDefault();
      closeMenu();
    }
  };

  const onOptionKeyDown = (
    event: KeyboardEvent<HTMLButtonElement>,
    index: number,
  ) => {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      setActiveIndex((index + 1) % SIG_FIGS.length);
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setActiveIndex((index - 1 + SIG_FIGS.length) % SIG_FIGS.length);
    } else if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      selectIndex(index);
    } else if (event.key === "Escape") {
      event.preventDefault();
      closeMenu();
    } else if (event.key === "Tab") {
      setOpen(false);
    }
  };

  const transition = reduceMotion
    ? { duration: 0 }
    : { duration: 0.12, ease: "easeOut" as const };

  return (
    <div ref={rootRef} className="relative">
      <button
        ref={triggerRef}
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label="Price grouping"
        onClick={() => (open ? closeMenu(false) : openMenu(selectedIndex))}
        onKeyDown={onTriggerKeyDown}
        className={`border-border bg-background/60 hover:bg-muted flex h-6 items-center gap-1 rounded-md border px-1.5 text-xs tabular-nums ${FOCUS_RING}`}
      >
        <span>{stepLabel(mid, value)}</span>
        <ChevronDown
          aria-hidden="true"
          className={`size-3 transition-transform motion-reduce:transition-none ${open ? "rotate-180" : ""}`}
        />
      </button>
      <AnimatePresence>
        {open ? (
          <motion.div
            role="listbox"
            aria-label="Price grouping"
            initial={reduceMotion ? false : { opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={reduceMotion ? { opacity: 0 } : { opacity: 0, scale: 0.95 }}
            transition={transition}
            className="border-border bg-popover absolute top-full right-0 z-30 mt-1 min-w-24 origin-top-right rounded-lg border p-1 shadow-lg"
          >
            {SIG_FIGS.map((option, index) => {
              const selected = option === value;
              const active = index === activeIndex;
              return (
                <button
                  key={option ?? "full"}
                  ref={(node) => {
                    optionRefs.current[index] = node;
                  }}
                  type="button"
                  role="option"
                  aria-selected={selected}
                  tabIndex={active ? 0 : -1}
                  onClick={() => selectIndex(index)}
                  onKeyDown={(event) => onOptionKeyDown(event, index)}
                  onMouseEnter={() => setActiveIndex(index)}
                  className={`flex h-7 w-full items-center justify-between rounded-md px-2 text-xs tabular-nums ${active ? "bg-muted" : ""} ${FOCUS_RING}`}
                >
                  <span>{stepLabel(mid, option)}</span>
                  {selected ? (
                    <Check aria-hidden="true" className="size-3" />
                  ) : null}
                </button>
              );
            })}
          </motion.div>
        ) : null}
      </AnimatePresence>
    </div>
  );
}

function FeedBadge({ status }: { status: FeedStatus }) {
  return (
    <span
      role="status"
      aria-live="polite"
      className={
        status === "live"
          ? "sr-only"
          : "flex items-center gap-1 text-[11px] text-(--terminal-subtle)"
      }
    >
      <span aria-hidden="true" className="size-1.5 rounded-full bg-current" />
      {status === "live"
        ? "Live"
        : status === "simulated"
          ? "Simulated"
          : "Connecting"}
    </span>
  );
}

// Memoised: the book runs on its own feed, so the terminal's price ticks
// (marks, account) don't need to re-render it.
const NO_LEVELS: BookLevel[] = [];

export const OrderBook = memo(function OrderBook({
  coin,
  label,
  szDecimals,
  onPickPrice,
}: {
  coin: string;
  /** Market name; the part before any `/` labels sizes. */
  label: string;
  szDecimals: number;
  onPickPrice?: (px: number) => void;
}) {
  const [tab, setTab] = useState<Tab>("book");
  const [unit, setUnit] = useState<Unit>("coin");
  const [sigFigs, setSigFigs] = useState<number | null>(null);
  const reduceMotion = useReducedMotion();
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const id = useId();

  const feed = useOrderBook(coin, sigFigs);
  // Without its own seed a market's levels are generic, around $1: show none
  // until the real ones arrive.
  const waiting = feed.source === "seed" && !hasSeed(coin);
  const book = waiting ? { ...feed, bids: NO_LEVELS, asks: NO_LEVELS } : feed;
  const { trades, status: tradesStatus } = useTrades(coin);

  // The finest raw level price sets the ladder's precision, so labels never
  // round an executable price; gaps between levels can be far coarser.
  const tickDecimals = useMemo(() => {
    const levels = [...book.bids, ...book.asks];
    if (levels.length === 0) return null;
    return Math.min(
      10,
      Math.max(...levels.map((level) => decimalsOf(level.px))),
    );
  }, [book.bids, book.asks]);
  const ladderPrice = (px: number) =>
    tickDecimals === null ? formatPrice(px) : formatBookPrice(px, tickDecimals);

  const bestBid = book.bids[0]?.px ?? 0;
  const bestAsk = book.asks[0]?.px ?? 0;
  const mid = bestBid && bestAsk ? (bestBid + bestAsk) / 2 : bestBid || bestAsk;

  const amount = (sz: number, px: number) =>
    unit === "usd" ? formatCompact(sz * px) : formatSize(sz, szDecimals);
  // `coin` is the feed id (`@107`, `xyz:TSLA`); sizes show the base asset.
  const base = label.split("/")[0];
  const unitLabel = unit === "usd" ? "USD" : base;

  // Trades that arrive after the first render get a brief highlight.
  const [prevTrades, setPrevTrades] = useState(trades);
  const [freshTrades, setFreshTrades] = useState<Set<string>>(() => new Set());
  if (prevTrades !== trades) {
    const seen = new Set(prevTrades.map((t) => t.id));
    setPrevTrades(trades);
    setFreshTrades(
      new Set(trades.filter((t) => !seen.has(t.id)).map((t) => t.id)),
    );
  }

  const onTabKeyDown = (
    event: KeyboardEvent<HTMLButtonElement>,
    index: number,
  ) => {
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
    event.preventDefault();
    const step = event.key === "ArrowRight" ? 1 : -1;
    const next = (index + step + TABS.length) % TABS.length;
    setTab(TABS[next].id);
    tabRefs.current[next]?.focus();
  };

  const tabClass = (active: boolean) =>
    `whitespace-nowrap transition-colors ${FOCUS_RING} ${
      active
        ? "text-foreground"
        : "text-(--terminal-subtle) hover:text-muted-foreground"
    }`;

  return (
    <section
      id="book"
      aria-label="Order book and trades"
      className="border-border flex min-h-0 flex-col overflow-hidden rounded-xl border lg:h-full"
    >
      <div className="border-border flex h-10 shrink-0 items-center justify-between gap-2 border-b px-2 pl-3">
        <div
          role="tablist"
          aria-label="Book view"
          className="flex items-center gap-3 text-sm"
        >
          {TABS.map((item, index) => (
            <Fragment key={item.id}>
              {index > 0 ? (
                <span aria-hidden="true" className="bg-border h-4 w-px" />
              ) : null}
              <button
                ref={(node) => {
                  tabRefs.current[index] = node;
                }}
                type="button"
                role="tab"
                id={`${id}-${item.id}`}
                aria-controls={`${id}-panel-${item.id}`}
                aria-selected={tab === item.id}
                tabIndex={tab === item.id ? 0 : -1}
                onClick={() => setTab(item.id)}
                onKeyDown={(event) => onTabKeyDown(event, index)}
                className={tabClass(tab === item.id)}
              >
                {item.label}
              </button>
            </Fragment>
          ))}
        </div>
        <div className="flex items-center gap-1.5">
          <FeedBadge status={tab === "book" ? book.status : tradesStatus} />
          {tab === "book" ? (
            <GroupingMenu mid={mid} value={sigFigs} onChange={setSigFigs} />
          ) : null}
          <button
            type="button"
            onClick={() =>
              setUnit((value) => (value === "coin" ? "usd" : "coin"))
            }
            aria-label={`Show sizes in ${unit === "coin" ? "USD" : base}`}
            className={`border-border text-muted-foreground hover:text-foreground h-6 rounded-md border px-1.5 text-xs font-bold transition-colors ${FOCUS_RING}`}
          >
            {unitLabel}
          </button>
        </div>
      </div>

      {/* Both panels stay mounted so each tab's aria-controls target
          exists; only the active body renders. */}
      <div
        role="tabpanel"
        id={`${id}-panel-book`}
        aria-labelledby={`${id}-book`}
        hidden={tab !== "book"}
        className="flex min-h-0 flex-1 flex-col"
      >
        {tab === "book" ? (
          <BookLadder
            bids={book.bids}
            asks={book.asks}
            status={
              waiting
                ? book.status === "simulated"
                  ? "failed"
                  : "loading"
                : "ready"
            }
            sizeLabel={base}
            unit={unit === "usd" ? "quote" : "base"}
            onPriceClick={onPickPrice}
            formatPrice={ladderPrice}
            formatSize={(sz) => formatSize(sz, szDecimals)}
            formatNotional={formatCompact}
            bidColor="var(--terminal-long)"
            askColor="var(--terminal-short)"
            className="min-h-[380px] flex-1 lg:min-h-0"
          />
        ) : null}
      </div>
      <div
        role="tabpanel"
        id={`${id}-panel-trades`}
        aria-labelledby={`${id}-trades`}
        hidden={tab !== "trades"}
        tabIndex={0}
        className={`flex min-h-0 flex-1 flex-col ${FOCUS_RING}`}
      >
        {tab === "trades" ? (
          <>
            <div className="grid shrink-0 grid-cols-3 px-3 py-1 text-xs text-(--terminal-subtle)">
              <span>Price</span>
              <span className="text-right">Size ({unitLabel})</span>
              <span className="text-right">Time</span>
            </div>
            <div className="min-h-[320px] flex-1 [scrollbar-width:none] overflow-y-auto lg:min-h-0">
              {trades.slice(0, 60).map((trade) => (
                <motion.div
                  key={trade.id}
                  initial={
                    freshTrades.has(trade.id) && !reduceMotion
                      ? { backgroundColor: "var(--card)" }
                      : false
                  }
                  animate={{ backgroundColor: "rgba(0, 0, 0, 0)" }}
                  transition={{ duration: 0.6, ease: "easeOut" }}
                  className="grid h-[22px] grid-cols-3 items-center px-3 text-xs tabular-nums"
                >
                  <span
                    className={`flex items-center gap-1 ${trade.side === "buy" ? "text-(--terminal-long)" : "text-(--terminal-short)"}`}
                  >
                    <span className="w-2.5 text-[10px] font-semibold">
                      {trade.side === "buy" ? "B" : "S"}
                    </span>
                    {formatPrice(trade.px)}
                  </span>
                  <span className="text-right">
                    {amount(trade.sz, trade.px)}
                  </span>
                  <span className="text-muted-foreground text-right">
                    {timeLabel(trade.time)}
                  </span>
                </motion.div>
              ))}
            </div>
          </>
        ) : null}
      </div>
    </section>
  );
});
