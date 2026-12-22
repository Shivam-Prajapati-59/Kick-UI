"use client";

import {
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
} from "react";
import { ChevronDown, Search, Star } from "lucide-react";
import type { AssetCtx, Market } from "../market";
import { useFundingCountdown } from "../market";
import {
  CoinIcon,
  Segmented,
  Signed,
  formatUsd,
  formatFunding,
  formatPct,
  formatPrice,
} from "../primitives";

type SortKey =
  "name" | "markPx" | "change24h" | "funding" | "volume24h" | "openInterestUsd";

type TabId =
  | "all"
  | "favorites"
  | "perps"
  | "spot"
  | "crypto"
  | "tradfi"
  | "hip3"
  | "trending";

const FAVORITES_KEY = "perps-terminal:favorites";
const STRICT_MIN_VOLUME = 50_000;
const TRENDING_MIN_VOLUME = 1_000_000;
const MAX_ROWS = 200;

const TABS: { id: TabId; label: string }[] = [
  { id: "all", label: "All" },
  { id: "favorites", label: "★ Favorites" },
  { id: "perps", label: "Perps" },
  { id: "spot", label: "Spot" },
  { id: "crypto", label: "Crypto" },
  { id: "tradfi", label: "Tradfi" },
  { id: "hip3", label: "HIP-3" },
  { id: "trending", label: "Trending" },
];

const COLUMNS: {
  key: SortKey;
  label: string;
  align?: "right";
  wide?: boolean;
}[] = [
  { key: "name", label: "Market" },
  { key: "markPx", label: "Last", align: "right" },
  { key: "change24h", label: "24h", align: "right" },
  { key: "funding", label: "Funding 8h", align: "right", wide: true },
  { key: "volume24h", label: "Volume", align: "right" },
  {
    key: "openInterestUsd",
    label: "Open interest",
    align: "right",
    wide: true,
  },
];

// Phones keep star, market, price, change and volume; funding and OI join at sm.
const GRID =
  "grid grid-cols-[16px_minmax(0,1.4fr)_minmax(0,0.9fr)_minmax(0,1fr)_minmax(0,0.9fr)] items-center gap-1.5 sm:grid-cols-[16px_minmax(120px,1.5fr)_minmax(76px,0.9fr)_minmax(92px,1fr)_minmax(70px,0.8fr)_minmax(90px,1fr)_minmax(96px,1fr)]";

const HINTS = [
  ["⌘K", "Open"],
  ["↑↓", "Navigate"],
  ["Enter", "Select"],
  ["⌘S", "Favorite"],
  ["Esc", "Close"],
];

function readFavorites(): string[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(FAVORITES_KEY);
    const parsed: unknown = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed)
      ? parsed.filter((value): value is string => typeof value === "string")
      : [];
  } catch {
    return [];
  }
}

/** Full dollars for the table, e.g. `$3,848,613,366`. */
function formatUsdFull(n: number): string {
  return `$${Math.round(n).toLocaleString("en-US")}`;
}

function inTab(market: Market, tab: TabId, favoriteSet: Set<string>): boolean {
  switch (tab) {
    case "all":
      return true;
    case "favorites":
      return favoriteSet.has(market.coin);
    case "perps":
      return market.kind === "perp";
    case "spot":
      return market.kind === "spot";
    case "crypto":
      return (
        market.kind === "spot" ||
        (market.kind === "perp" && market.dex === null)
      );
    case "tradfi":
      return market.kind === "perp" && market.dex === "xyz";
    case "hip3":
      return market.dex !== null;
    case "trending":
      return true;
  }
}

// Spot ids are raw (`@107`); their icon is the base token's.
function iconCoin(market: Market) {
  return market.kind === "spot" ? market.name.split("/")[0] : market.coin;
}

// The Last column shows the streamed mid when it has one; sorting must
// follow the same value the cell displays.
function lastPx(market: Market): number {
  return market.midPx || market.markPx;
}

// Index of the row holding DOM focus (itself or its star), or -1.
function focusedIndex(rows: (HTMLElement | null)[]): number {
  return rows.findIndex((row) => row?.contains(document.activeElement));
}

// Strict hides thin markets. Most real spot pairs (HYPE/USDC is `@107`) are
// "non-canonical" on Hyperliquid, so volume is the only filter.
function passesStrict(market: Market): boolean {
  return market.volume24h >= STRICT_MIN_VOLUME;
}

function Stat({
  label,
  hint,
  children,
}: {
  label: string;
  hint: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex shrink-0 flex-col justify-center gap-0.5">
      <span
        title={hint}
        className="text-muted-foreground decoration-muted-foreground/50 w-fit cursor-help text-xs leading-4 whitespace-nowrap underline decoration-dotted underline-offset-[3px]"
      >
        {label}
      </span>
      <span className="text-sm leading-5 font-medium whitespace-nowrap tabular-nums">
        {children}
      </span>
    </div>
  );
}

const FUNDING_PERIODS = {
  "1h": 1,
  "8h": 8,
  "1y": 24 * 365,
} as const;

type FundingPeriod = keyof typeof FUNDING_PERIODS;

function SortHeader({
  column,
  sort,
  onSort,
}: {
  column: (typeof COLUMNS)[number];
  sort: { key: SortKey; dir: "asc" | "desc" };
  onSort: (key: SortKey) => void;
}) {
  const active = sort.key === column.key;
  return (
    <div
      role="columnheader"
      aria-sort={
        active ? (sort.dir === "asc" ? "ascending" : "descending") : undefined
      }
      className={column.wide ? "hidden sm:flex" : "flex"}
    >
      <button
        type="button"
        onClick={() => onSort(column.key)}
        aria-label={`Sort by ${column.label}`}
        className={`flex flex-1 items-center gap-1 text-xs font-medium transition-colors outline-none focus-visible:outline-2 focus-visible:outline-(--terminal-accent) focus-visible:outline-solid ${column.align === "right" ? "justify-end" : ""} ${active ? "text-foreground" : "text-muted-foreground hover:text-foreground"}`}
      >
        {column.label}
        <span aria-hidden="true" className={active ? "" : "opacity-0"}>
          {active && sort.dir === "asc" ? "▲" : "▼"}
        </span>
      </button>
    </div>
  );
}

function PriceChange({ market }: { market: Market }) {
  const up = market.change24h >= 0;
  const delta = market.markPx - market.prevDayPx;
  return (
    <span
      role="gridcell"
      className={`text-right tabular-nums ${
        up ? "text-[var(--terminal-long)]" : "text-[var(--terminal-short)]"
      }`}
    >
      {delta >= 0 ? "+" : ""}
      {formatPrice(delta)} / {formatPct(market.change24h)}
    </span>
  );
}

export function MarketBar({
  markets,
  coin,
  onSelectCoin,
  ctx,
}: {
  markets: Market[];
  coin: string;
  onSelectCoin: (coin: string) => void;
  ctx: AssetCtx | null;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [activeCoin, setActiveCoin] = useState<string | null>(null);
  const [tab, setTab] = useState<TabId>("all");
  const [strict, setStrict] = useState(true);
  const [favorites, setFavorites] = useState<string[]>(readFavorites);
  const [sort, setSort] = useState<{ key: SortKey; dir: "asc" | "desc" }>({
    key: "volume24h",
    dir: "desc",
  });
  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const rowRefs = useRef<(HTMLDivElement | null)[]>([]);
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const keyboardNav = useRef(false);
  const searchReset = useRef(false);
  const uid = useId();
  const listId = `${uid}-list`;
  const panelId = `${uid}-panel`;
  const tabId = (id: TabId) => `${uid}-tab-${id}`;
  const countdown = useFundingCountdown();
  const [fundingPeriod, setFundingPeriod] = useState<FundingPeriod>("1h");

  const market = markets.find((item) => item.coin === coin) ?? markets[0];
  const live = ctx ? { ...market, ...ctx } : market;
  const isSpot = market.kind === "spot";

  const favoriteSet = useMemo(() => new Set(favorites), [favorites]);

  const rows = useMemo(() => {
    const needle = query.trim().toLowerCase();
    let pool = markets.filter(
      (item) =>
        inTab(item, tab, favoriteSet) &&
        (!strict || passesStrict(item)) &&
        (!needle ||
          item.name.toLowerCase().includes(needle) ||
          item.coin.toLowerCase().includes(needle) ||
          (item.dex ?? "").toLowerCase().includes(needle)),
    );

    if (tab === "trending") {
      pool = [...pool]
        .filter((item) => item.volume24h >= TRENDING_MIN_VOLUME)
        .sort((a, b) => Math.abs(b.change24h) - Math.abs(a.change24h))
        .slice(0, 20);
    }

    const compare = (a: Market, b: Market) => {
      if (sort.key === "name") {
        const order = a.name.localeCompare(b.name);
        return sort.dir === "asc" ? order : -order;
      }
      const order =
        sort.key === "markPx"
          ? lastPx(a) - lastPx(b)
          : a[sort.key] - b[sort.key];
      return sort.dir === "asc" ? order : -order;
    };

    return [...pool].sort(compare);
  }, [markets, query, tab, strict, sort, favoriteSet]);

  const visible = rows.slice(0, MAX_ROWS);
  const activeIndex = Math.max(
    0,
    visible.findIndex((item) => item.coin === activeCoin),
  );
  // The highlight is pinned to a market, so a feed reorder can't slide it onto
  // another one; it returns to the top once that market leaves the results.
  const pinned = open ? (visible[activeIndex]?.coin ?? null) : null;
  if (pinned !== activeCoin) setActiveCoin(pinned);

  useEffect(() => {
    if (open) inputRef.current?.focus();
  }, [open]);

  useEffect(() => {
    if (keyboardNav.current) {
      keyboardNav.current = false;
      rowRefs.current[activeIndex]?.scrollIntoView({ block: "nearest" });
    }
    if (searchReset.current) {
      searchReset.current = false;
      rowRefs.current[0]?.scrollIntoView({ block: "nearest" });
    }
  }, [activeIndex, query]);

  useEffect(() => {
    try {
      window.localStorage.setItem(FAVORITES_KEY, JSON.stringify(favorites));
    } catch {
      // Favorites are a convenience; private mode can refuse storage.
    }
  }, [favorites]);

  // Closing hands focus back to the trigger so keyboard users keep their place.
  const close = useCallback(() => {
    setOpen(false);
    triggerRef.current?.focus();
  }, []);

  const toggleOpen = useCallback(() => {
    if (open) close();
    else setOpen(true);
  }, [open, close]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        toggleOpen();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [toggleOpen]);

  const toggleFavorite = useCallback(
    (target: string) => {
      // Removing the focused row from Favorites unmounts it; hand focus to
      // the search field so it doesn't fall back to the body.
      if (
        tab === "favorites" &&
        favoriteSet.has(target) &&
        focusedIndex(rowRefs.current) >= 0
      )
        inputRef.current?.focus();
      setFavorites((current) =>
        current.includes(target)
          ? current.filter((value) => value !== target)
          : [...current, target],
      );
    },
    [tab, favoriteSet],
  );

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "s") {
        event.preventDefault();
        // A focused row wins over the highlight, which hover can move.
        const focused = focusedIndex(rowRefs.current);
        const row = rows[focused >= 0 ? focused : activeIndex];
        if (row) toggleFavorite(row.coin);
      } else if (event.key === "Escape") {
        close();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, rows, activeIndex, toggleFavorite, close]);

  const rowId = (index: number) => `${listId}-${index}`;

  const select = (next: Market) => {
    onSelectCoin(next.coin);
    setQuery("");
    close();
  };

  const onSort = (key: SortKey) => {
    setSort((current) =>
      current.key === key
        ? { key, dir: current.dir === "desc" ? "asc" : "desc" }
        : { key, dir: key === "name" ? "asc" : "desc" },
    );
    setActiveCoin(null);
  };

  const moveActive = (step: number, from = activeIndex) => {
    if (visible.length === 0) return -1;
    const next = (from + step + visible.length) % visible.length;
    keyboardNav.current = true;
    setActiveCoin(visible[next].coin);
    return next;
  };

  const onTabKeyDown = (
    event: React.KeyboardEvent<HTMLButtonElement>,
    index: number,
  ) => {
    const last = TABS.length - 1;
    let next = -1;
    if (event.key === "ArrowRight") next = index === last ? 0 : index + 1;
    else if (event.key === "ArrowLeft") next = index === 0 ? last : index - 1;
    else if (event.key === "Home") next = 0;
    else if (event.key === "End") next = last;
    if (next < 0) return;
    event.preventDefault();
    setTab(TABS[next].id);
    setActiveCoin(null);
    tabRefs.current[next]?.focus();
  };

  return (
    <div className="relative flex min-h-16 min-w-0 items-center gap-2 px-2 py-2">
      <div
        ref={rootRef}
        className="relative shrink-0"
        onBlur={(event) => {
          if (
            !event.currentTarget.contains(event.relatedTarget as Node | null)
          ) {
            setOpen(false);
          }
        }}
      >
        <button
          ref={triggerRef}
          type="button"
          aria-haspopup="grid"
          aria-expanded={open}
          aria-controls={listId}
          onMouseDown={(event) => event.preventDefault()}
          onClick={toggleOpen}
          className="hover:bg-muted/60 flex h-10 items-center gap-2.5 rounded-lg px-2 transition-colors outline-none focus-visible:outline-2 focus-visible:outline-(--terminal-accent) focus-visible:outline-solid"
        >
          <CoinIcon coin={iconCoin(market)} size={28} />
          <span className="text-lg font-semibold">{market.name}</span>
          {isSpot ? (
            <span className="text-muted-foreground border-border rounded-md border px-1.5 py-0.5 text-xs font-medium">
              Spot
            </span>
          ) : (
            <span className="text-muted-foreground border-border rounded-md border px-1.5 py-0.5 text-xs font-medium tabular-nums">
              {market.maxLeverage}x
            </span>
          )}
          {market.dex ? (
            <span className="text-muted-foreground border-border rounded-md border px-1.5 py-0.5 text-xs font-medium">
              {market.dex}
            </span>
          ) : null}
          <ChevronDown
            aria-hidden="true"
            className={`text-muted-foreground size-4 transition-transform ${
              open ? "rotate-180" : ""
            }`}
          />
        </button>

        {open ? (
          <div
            className="border-border bg-popover text-popover-foreground absolute top-full left-0 z-50 mt-1 max-h-[calc(100dvh-64px)] w-[min(860px,calc(100vw-16px))] overflow-y-auto rounded-xl border shadow-lg"
            onMouseDown={(event) => {
              // Keep focus inside the popover; only the search input keeps
              // its normal focus behaviour.
              if (event.target !== inputRef.current) event.preventDefault();
            }}
          >
            <div className="border-border flex flex-wrap items-center gap-2 border-b px-2.5 py-2">
              <div className="flex min-w-0 flex-1 items-center gap-2">
                <Search
                  aria-hidden="true"
                  className="text-muted-foreground size-3.5 shrink-0"
                />
                <input
                  ref={inputRef}
                  type="text"
                  role="combobox"
                  value={query}
                  aria-label="Search markets"
                  aria-expanded={open}
                  aria-controls={listId}
                  aria-haspopup="grid"
                  aria-autocomplete="list"
                  aria-activedescendant={
                    open && rows[activeIndex] ? rowId(activeIndex) : undefined
                  }
                  placeholder="Search markets…"
                  autoComplete="off"
                  spellCheck={false}
                  onChange={(event) => {
                    searchReset.current = true;
                    setQuery(event.target.value);
                    setActiveCoin(null);
                  }}
                  onKeyDown={(event) => {
                    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
                      event.preventDefault();
                      moveActive(event.key === "ArrowDown" ? 1 : -1);
                    } else if (event.key === "Enter") {
                      const row = rows[activeIndex];
                      if (row) {
                        event.preventDefault();
                        select(row);
                      }
                    }
                  }}
                  className="placeholder:text-muted-foreground/70 min-w-0 flex-1 bg-transparent text-[13px] outline-none"
                />
                <kbd className="border-border text-muted-foreground hidden shrink-0 rounded border px-1 font-mono text-[10px] leading-4 sm:block">
                  esc
                </kbd>
              </div>
              <Segmented
                label="Market scope"
                options={[
                  { id: "strict", label: "Strict" },
                  { id: "all", label: "All" },
                ]}
                value={strict ? "strict" : "all"}
                onChange={(id) => {
                  setStrict(id === "strict");
                  setActiveCoin(null);
                }}
                className="shrink-0"
              />
            </div>

            <div
              role="tablist"
              aria-label="Market categories"
              className="border-border flex [scrollbar-width:none] items-center gap-1 overflow-x-auto border-b px-2"
            >
              {TABS.map((item, index) => (
                <button
                  key={item.id}
                  ref={(node) => {
                    tabRefs.current[index] = node;
                  }}
                  type="button"
                  role="tab"
                  id={tabId(item.id)}
                  aria-controls={panelId}
                  aria-selected={tab === item.id}
                  tabIndex={tab === item.id ? 0 : -1}
                  onClick={() => {
                    setTab(item.id);
                    setActiveCoin(null);
                  }}
                  onKeyDown={(event) => onTabKeyDown(event, index)}
                  className={`shrink-0 border-b-2 px-2 py-2 text-xs font-medium whitespace-nowrap transition-colors outline-none focus-visible:outline-2 focus-visible:outline-(--terminal-accent) focus-visible:outline-solid ${
                    tab === item.id
                      ? "text-foreground border-(--terminal-accent)"
                      : "text-muted-foreground hover:text-foreground border-transparent"
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>

            <span aria-live="polite" className="sr-only">
              {rows.length} market{rows.length === 1 ? "" : "s"}
            </span>

            <div role="tabpanel" id={panelId} aria-labelledby={tabId(tab)}>
              {/* A grid, not a listbox: each row holds a favorite button.
                  It stays mounted so the combobox's aria-controls target
                  always exists, even with no results. */}
              <div role="grid" id={listId} aria-label="Markets">
                <div
                  role="row"
                  className={`${GRID} border-border/60 border-b px-3 py-1.5`}
                >
                  <span role="columnheader" aria-label="Favorite" />
                  {COLUMNS.map((column) => (
                    <SortHeader
                      key={column.key}
                      column={column}
                      sort={sort}
                      onSort={onSort}
                    />
                  ))}
                </div>

                <div
                  role="rowgroup"
                  onKeyDown={(event) => {
                    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
                      event.preventDefault();
                      // Focus rides the row itself, so Enter selects it and
                      // the row's star stays a dedicated favorite button.
                      const focused = focusedIndex(rowRefs.current);
                      const next = moveActive(
                        event.key === "ArrowDown" ? 1 : -1,
                        focused >= 0 ? focused : activeIndex,
                      );
                      rowRefs.current[next]?.focus();
                    }
                  }}
                  className="max-h-[min(56vh,420px)] overflow-y-auto py-1"
                >
                  {visible.map((item, index) => {
                    const favorite = favoriteSet.has(item.coin);
                    return (
                      <div
                        key={item.coin}
                        ref={(node) => {
                          rowRefs.current[index] = node;
                        }}
                        role="row"
                        id={rowId(index)}
                        aria-selected={index === activeIndex}
                        tabIndex={-1}
                        onKeyDown={(event) => {
                          // Enter on the row selects it; on the star it
                          // still toggles the favorite.
                          if (
                            event.key === "Enter" &&
                            event.target === event.currentTarget
                          )
                            select(item);
                        }}
                        onMouseDown={(event) => event.preventDefault()}
                        onMouseEnter={() => setActiveCoin(item.coin)}
                        onClick={() => select(item)}
                        className={`${GRID} mx-1 cursor-pointer rounded-md px-2 py-1.5 text-xs transition-colors outline-none focus-visible:outline-2 focus-visible:outline-(--terminal-accent) focus-visible:outline-solid ${
                          index === activeIndex ? "bg-muted" : ""
                        }`}
                      >
                        <span role="gridcell" className="flex">
                          <button
                            type="button"
                            tabIndex={index === activeIndex ? 0 : -1}
                            aria-label={
                              favorite
                                ? `Remove ${item.name} from favorites`
                                : `Add ${item.name} to favorites`
                            }
                            aria-pressed={favorite}
                            onMouseDown={(event) => event.preventDefault()}
                            onClick={(event) => {
                              event.stopPropagation();
                              toggleFavorite(item.coin);
                            }}
                            className={`grid size-4 place-items-center rounded transition-colors outline-none focus-visible:outline-2 focus-visible:outline-(--terminal-accent) focus-visible:outline-solid ${
                              favorite
                                ? "text-(--terminal-accent)"
                                : "text-muted-foreground/60 hover:text-foreground"
                            }`}
                          >
                            <Star
                              aria-hidden="true"
                              className="size-3.5"
                              fill={favorite ? "currentColor" : "none"}
                            />
                          </button>
                        </span>
                        <span
                          role="gridcell"
                          className="flex min-w-0 items-center gap-1.5"
                        >
                          <CoinIcon coin={iconCoin(item)} size={18} />
                          <span className="truncate font-semibold">
                            {item.kind === "perp"
                              ? `${item.name}-${item.quote}`
                              : item.name}
                          </span>
                          {item.kind === "perp" ? (
                            <span className="text-muted-foreground border-border shrink-0 rounded border px-1 text-[10px] tabular-nums">
                              {item.maxLeverage}x
                            </span>
                          ) : (
                            <span className="text-muted-foreground border-border shrink-0 rounded border px-1 text-[10px]">
                              Spot
                            </span>
                          )}
                          {item.dex ? (
                            <span className="text-muted-foreground border-border shrink-0 rounded border px-1 text-[10px]">
                              {item.dex}
                            </span>
                          ) : null}
                        </span>
                        <span
                          role="gridcell"
                          className="text-right tabular-nums"
                        >
                          {/* Mid streams live; mark refreshes on the poll. */}
                          {formatPrice(lastPx(item))}
                        </span>
                        <PriceChange market={item} />
                        <span
                          role="gridcell"
                          className="hidden text-right sm:block"
                        >
                          {item.kind === "perp" ? (
                            <Signed value={item.funding}>
                              {formatFunding(item.funding * 8)}
                            </Signed>
                          ) : (
                            <span className="text-muted-foreground">—</span>
                          )}
                        </span>
                        <span
                          role="gridcell"
                          className="text-right tabular-nums"
                        >
                          {formatUsdFull(item.volume24h)}
                        </span>
                        <span
                          role="gridcell"
                          className={`hidden text-right tabular-nums sm:block ${
                            item.kind === "spot" ? "text-muted-foreground" : ""
                          }`}
                        >
                          {item.kind === "perp"
                            ? formatUsdFull(item.openInterestUsd)
                            : "—"}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
              {rows.length === 0 ? (
                <p className="text-muted-foreground px-3 py-4 text-center text-xs">
                  {query.trim()
                    ? `No markets match “${query.trim()}”.`
                    : "No markets in this category."}
                </p>
              ) : null}

              {rows.length > MAX_ROWS ? (
                <p className="text-muted-foreground px-3 pb-2 text-center text-[11px]">
                  Showing {MAX_ROWS} of {rows.length} markets. Refine your
                  search.
                </p>
              ) : null}
            </div>

            <div className="border-border text-muted-foreground flex flex-wrap items-center gap-x-2 gap-y-1 border-t px-3 py-1.5 text-[11px]">
              {HINTS.map(([key, label], index) => (
                <span key={key} className="flex items-center gap-1">
                  {index > 0 ? (
                    <span aria-hidden="true" className="mr-0.5">
                      ·
                    </span>
                  ) : null}
                  <kbd className="border-border rounded border px-1 font-mono text-[10px] leading-4">
                    {key}
                  </kbd>
                  {label}
                </span>
              ))}
            </div>
          </div>
        ) : null}
      </div>

      <div className="flex min-w-0 flex-1 [scrollbar-width:none] items-center gap-6 overflow-x-auto pl-2">
        <Stat
          label="Mark"
          hint="Price used for margining, PnL and liquidations"
        >
          {formatPrice(live.markPx)}
        </Stat>
        <Stat label="Oracle" hint="Index price from external spot exchanges">
          {isSpot ? "—" : formatPrice(live.oraclePx)}
        </Stat>
        <Stat label="24h Change" hint="Change in mark price over 24 hours">
          <Signed value={live.change24h}>{formatPct(live.change24h)}</Signed>
        </Stat>
        <Stat label="24h Volume" hint="Notional traded over 24 hours">
          {formatUsd(live.volume24h)}
        </Stat>
        <Stat label="Open Interest" hint="Notional value of open positions">
          {isSpot ? "—" : formatUsd(live.openInterestUsd)}
        </Stat>
        <Stat
          label="Next Funding / Countdown"
          hint="Funding rate paid every hour, and time until the next payment"
        >
          {isSpot ? (
            "—"
          ) : (
            <span className="flex items-center gap-1.5">
              {/* Room for the widest usual rate (`+10.9500%` per year), so
                  the period and countdown stay put as the value changes. */}
              <span className="min-w-[9ch]">
                <Signed value={live.funding}>
                  {formatFunding(live.funding * FUNDING_PERIODS[fundingPeriod])}
                </Signed>
              </span>
              <span className="text-muted-foreground relative flex items-center">
                <select
                  aria-label="Funding period"
                  value={fundingPeriod}
                  onChange={(event) =>
                    setFundingPeriod(event.target.value as FundingPeriod)
                  }
                  className="hover:text-foreground cursor-pointer appearance-none bg-transparent pr-3.5 text-sm transition-colors outline-none focus-visible:underline"
                >
                  {Object.keys(FUNDING_PERIODS).map((period) => (
                    <option
                      key={period}
                      value={period}
                      className="bg-popover text-popover-foreground"
                    >
                      /{period}
                    </option>
                  ))}
                </select>
                <ChevronDown
                  aria-hidden="true"
                  className="pointer-events-none absolute right-0 size-3"
                />
              </span>
              <span className="text-muted-foreground ml-2">
                {countdown || "--:--:--"}
              </span>
            </span>
          )}
        </Stat>
      </div>
    </div>
  );
}
