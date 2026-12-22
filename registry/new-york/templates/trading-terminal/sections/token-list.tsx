"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import type { CSSProperties, KeyboardEvent, PointerEvent } from "react";
import { ChevronsLeft, Copy, Info, Star, Tag } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { feeRate, type Token, type TokenListTab } from "../data";
import {
  Change,
  TokenAvatar,
  formatCompact,
  formatCount,
  formatUsd,
  SampleTag,
} from "../primitives";

type View = "all" | TokenListTab;

const CHIPS: { id: View; label: string }[] = [
  { id: "all", label: "All" },
  { id: "trending", label: "Trending" },
  { id: "new", label: "New" },
  { id: "top", label: "Top" },
];

// Desktop drag range. The panel is also capped (26vw, 32vw from xl) so the
// chart keeps room on small laptops.
const MIN_WIDTH = 280;
const MAX_WIDTH = 480;
const DEFAULT_WIDTH = 327;
// Icon column: list padding + row padding + 36px logo on each side.
const COLLAPSED_WIDTH = 68;

// The widest the panel renders: MAX_WIDTH or the CSS vw cap, which can sit
// below MIN_WIDTH on small laptops.
const widthCap = () =>
  Math.floor(
    Math.min(
      MAX_WIDTH,
      window.innerWidth *
        (window.matchMedia("(min-width: 80rem)").matches ? 0.32 : 0.26),
    ),
  );

const subscribeResize = (onChange: () => void) => {
  window.addEventListener("resize", onChange);
  return () => window.removeEventListener("resize", onChange);
};

const CARD_WIDTH = 272;

// Beside the row when it fits; otherwise below it, or above when that side has
// more room.
function placeCard(rect: DOMRect) {
  const { innerWidth, innerHeight } = window;
  if (rect.right + CARD_WIDTH + 16 <= innerWidth) {
    const y = Math.max(8, Math.min(rect.top, innerHeight - 360));
    return {
      left: rect.right + 8,
      y,
      above: false,
      maxHeight: innerHeight - y - 8,
      // Grow out of the hovered row, not the card's own centre.
      origin: `0 ${rect.top + rect.height / 2 - y}px`,
    };
  }
  const roomBelow = innerHeight - rect.bottom - 16;
  const roomAbove = rect.top - 16;
  const above = roomBelow < 320 && roomAbove > roomBelow;
  return {
    left: Math.max(8, Math.min(rect.left, innerWidth - CARD_WIDTH - 8)),
    y: above ? rect.top - 8 : rect.bottom + 8,
    above,
    maxHeight: above ? roomAbove : roomBelow,
    origin: above ? "50% 100%" : "50% 0",
  };
}

function shortenContract(value: string): string {
  if (value.length <= 12) return value;
  return `${value.slice(0, 6)}…${value.slice(-6)}`;
}

export function TokenList({
  tokens,
  prices,
  selectedId,
  onSelect,
  watchlist,
  onToggleWatch,
  cash,
  cashUnknown,
  onQuickBuy,
  showCoinGeckoAttribution,
}: {
  tokens: Token[];
  prices: Record<string, number>;
  selectedId: string;
  onSelect: (t: Token) => void;
  watchlist: Set<string>;
  onToggleWatch: (id: string) => void;
  cash: number;
  /** The balance isn't known here: never block quick buy on it. */
  cashUnknown?: boolean;
  onQuickBuy: (t: Token) => void;
  showCoinGeckoAttribution?: boolean;
}) {
  const [view, setView] = useState<View>("all");
  const [collapsed, setCollapsed] = useState(false);
  const [width, setWidth] = useState(DEFAULT_WIDTH);
  const [dragging, setDragging] = useState(false);
  const [innerWidth, setInnerWidth] = useState<number | null>(null);
  const [hovered, setHovered] = useState<{
    id: string;
    rect: DOMRect;
  } | null>(null);
  const [copyFailedId, setCopyFailedId] = useState<string | null>(null);
  const copyAttempt = useRef(0);
  const hoveredIdRef = useRef<string | null>(null);
  useEffect(() => {
    hoveredIdRef.current = hovered?.id ?? null;
  }, [hovered?.id]);
  const maxWidth = useSyncExternalStore(
    subscribeResize,
    widthCap,
    () => MAX_WIDTH,
  );
  const minWidth = Math.min(MIN_WIDTH, maxWidth);
  const shownWidth = Math.min(maxWidth, Math.max(minWidth, width));
  const openTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const closeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const listRef = useRef<HTMLDivElement | null>(null);
  const cardRef = useRef<HTMLDivElement | null>(null);
  const watchButtonRef = useRef<HTMLButtonElement | null>(null);
  const panelRef = useRef<HTMLElement | null>(null);
  // The control that opened the card, and the keyboard's trips into the card.
  const openerRef = useRef<HTMLButtonElement | null>(null);
  const enterCard = useRef(false);
  const restoringFocus = useRef(false);
  const drag = useRef<{
    pointerId: number;
    x: number;
    width: number;
    min: number;
    max: number;
  } | null>(null);
  const resizeCursor = useRef("");

  const visible =
    view === "all"
      ? tokens
      : view === "watchlist"
        ? tokens.filter((token) => watchlist.has(token.id))
        : tokens.filter((token) => token.lists.includes(view));
  const cardToken = hovered
    ? visible.find((token) => token.id === hovered.id)
    : undefined;
  const card = hovered && cardToken ? placeCard(hovered.rect) : null;

  const finePointer = () =>
    typeof window !== "undefined" &&
    window.matchMedia("(hover: hover) and (pointer: fine)").matches;

  const clearTimers = useCallback(() => {
    if (openTimer.current) clearTimeout(openTimer.current);
    if (closeTimer.current) clearTimeout(closeTimer.current);
    openTimer.current = null;
    closeTimer.current = null;
  }, []);

  const showCard = (
    token: Token,
    opener: HTMLButtonElement,
    anchor: Element = opener,
  ) => {
    openerRef.current = opener;
    setHovered({ id: token.id, rect: anchor.getBoundingClientRect() });
  };

  // A card holding focus hands it back to its row instead of dropping it.
  const closeCard = useCallback(() => {
    if (cardRef.current?.contains(document.activeElement)) {
      restoringFocus.current = true;
      const opener = openerRef.current;
      if (opener && opener.isConnected) {
        opener.focus({ preventScroll: true });
      } else {
        const rows =
          listRef.current?.querySelectorAll<HTMLButtonElement>("[data-row]");
        if (rows && rows.length > 0) {
          rows[0].focus({ preventScroll: true });
        } else if (collapsed) {
          (
            document.querySelector(
              'button[aria-controls="markets"]',
            ) as HTMLElement | null
          )?.focus({ preventScroll: true });
        } else {
          watchButtonRef.current?.focus({ preventScroll: true });
        }
      }
      restoringFocus.current = false;
    }
    clearTimers();
    setHovered(null);
    setCopyFailedId(null);
  }, [clearTimers, collapsed]);

  const scheduleClose = () => {
    if (openTimer.current) clearTimeout(openTimer.current);
    openTimer.current = null;
    if (closeTimer.current) clearTimeout(closeTimer.current);
    closeTimer.current = setTimeout(closeCard, 120);
  };

  useEffect(() => {
    const node = listRef.current;
    if (!node) return;
    const onScroll = () => closeCard();
    node.addEventListener("scroll", onScroll);
    return () => node.removeEventListener("scroll", onScroll);
  }, [closeCard]);

  useEffect(() => {
    const onKey = (event: globalThis.KeyboardEvent) => {
      if (event.key === "Escape") closeCard();
    };
    // A tap elsewhere closes it; touch has no mouse leave.
    const onPointerDown = (event: globalThis.PointerEvent) => {
      const target = event.target as Node;
      if (
        cardRef.current?.contains(target) ||
        openerRef.current?.contains(target)
      ) {
        return;
      }
      if (event.pointerType !== "mouse") closeCard();
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("pointerdown", onPointerDown);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("pointerdown", onPointerDown);
    };
  }, [closeCard]);

  useEffect(() => {
    return () => {
      clearTimers();
      if (drag.current) {
        document.documentElement.style.cursor = resizeCursor.current;
      }
    };
  }, [clearTimers]);

  useEffect(() => {
    if (!hovered || !enterCard.current) return;
    enterCard.current = false;
    cardRef.current?.focus({ preventScroll: true });
  }, [hovered]);

  const hoveredId = hovered?.id ?? null;

  useEffect(() => {
    if (!hoveredId) return;
    const sync = () => {
      const opener = openerRef.current;
      if (!opener || !opener.isConnected) {
        closeCard();
        return;
      }
      const rect = opener.getBoundingClientRect();
      setHovered((current) => {
        if (!current) return current;
        const prev = current.rect;
        if (
          prev.top === rect.top &&
          prev.left === rect.left &&
          prev.width === rect.width &&
          prev.height === rect.height &&
          prev.bottom === rect.bottom &&
          prev.right === rect.right
        ) {
          return current;
        }
        return { ...current, rect };
      });
    };
    window.addEventListener("resize", sync);
    // The card is fixed, so it has to follow its row when the page scrolls.
    window.addEventListener("scroll", sync, { passive: true });
    const observer =
      typeof ResizeObserver === "undefined" ? null : new ResizeObserver(sync);
    if (observer && panelRef.current) observer.observe(panelRef.current);
    return () => {
      window.removeEventListener("resize", sync);
      window.removeEventListener("scroll", sync);
      observer?.disconnect();
    };
  }, [hoveredId, closeCard]);

  // The expand button is desktop-only, so a narrower viewport reopens the list.
  useEffect(() => {
    const desktop = window.matchMedia("(min-width: 64rem)");
    const onChange = () => {
      if (desktop.matches) return;
      setCollapsed(false);
      setInnerWidth(null);
    };
    desktop.addEventListener("change", onChange);
    return () => desktop.removeEventListener("change", onChange);
  }, []);

  const handleCopy = async (id: string, value: string) => {
    const attempt = ++copyAttempt.current;
    try {
      await navigator.clipboard.writeText(value);
      if (attempt !== copyAttempt.current || hoveredIdRef.current !== id)
        return;
      setCopyFailedId(null);
    } catch {
      if (attempt !== copyAttempt.current || hoveredIdRef.current !== id)
        return;
      setCopyFailedId(id);
    }
  };

  const toggleWatch = (id: string) => {
    // Unstarring in the watchlist view removes the row, and its card with it.
    if (view === "watchlist" && watchlist.has(id)) {
      const index = visible.findIndex((token) => token.id === id);
      const rows =
        listRef.current?.querySelectorAll<HTMLButtonElement>("[data-row]");
      openerRef.current =
        rows?.[index + 1] ?? rows?.[index - 1] ?? watchButtonRef.current;
      closeCard();
    }
    onToggleWatch(id);
  };

  const reducedMotion = () =>
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  // Collapsing keeps the open layout at its last width and only moves the
  // clipping edge, so rows never reflow mid-animation and the icons stay put.
  const setCollapsedTo = (next: boolean) => {
    clearTimers();
    setHovered(null);
    if (next) setInnerWidth(panelRef.current?.offsetWidth ?? width);
    else if (reducedMotion()) setInnerWidth(null);
    setCollapsed(next);
  };

  const startResize = (event: PointerEvent<HTMLDivElement>) => {
    const panel = panelRef.current;
    if (!panel || drag.current) return;
    event.preventDefault();
    setWidth(panel.offsetWidth);
    event.currentTarget.setPointerCapture(event.pointerId);
    drag.current = {
      pointerId: event.pointerId,
      x: event.clientX,
      width: panel.offsetWidth,
      min: minWidth,
      max: maxWidth,
    };
    resizeCursor.current = document.documentElement.style.cursor;
    document.documentElement.style.cursor = "ew-resize";
    clearTimers();
    setHovered(null);
    setDragging(true);
  };

  const moveResize = (event: PointerEvent<HTMLDivElement>) => {
    const state = drag.current;
    if (state?.pointerId !== event.pointerId) return;
    // Dragging stops dead at the bounds; only the chevron collapses the panel.
    const next = state.width + event.clientX - state.x;
    setWidth(Math.round(Math.min(state.max, Math.max(state.min, next))));
  };

  const endResize = (event: PointerEvent<HTMLDivElement>) => {
    if (drag.current?.pointerId !== event.pointerId) return;
    drag.current = null;
    document.documentElement.style.cursor = resizeCursor.current;
    setDragging(false);
  };

  const keyResize = (event: KeyboardEvent<HTMLDivElement>) => {
    const step = event.shiftKey ? 48 : 16;
    // From the rendered width, not a stored one the vw cap is hiding.
    const keys: Record<string, number> = {
      ArrowLeft: shownWidth - step,
      ArrowRight: shownWidth + step,
      Home: minWidth,
      End: maxWidth,
    };
    if (!(event.key in keys)) return;
    event.preventDefault();
    setWidth(Math.min(maxWidth, Math.max(minWidth, keys[event.key])));
  };

  const openCard = (token: Token, row: HTMLButtonElement) => {
    clearTimers();
    // Keep keyboard focus inside the card from being retargeted by pointer hover.
    if (cardRef.current?.contains(document.activeElement)) return;
    // The first card waits for intent; once one is open, moving down the list
    // retargets it immediately and it glides to the new row.
    if (hovered) showCard(token, row);
    else openTimer.current = setTimeout(() => showCard(token, row), 300);
  };

  const rowKey = (token: Token, event: KeyboardEvent<HTMLButtonElement>) => {
    if (event.key !== "ArrowRight") return;
    event.preventDefault();
    clearTimers();
    enterCard.current = true;
    showCard(token, event.currentTarget);
  };

  // Escape, Left arrow, or tabbing past either end returns to the row.
  const cardKey = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === "Tab") {
      const buttons = event.currentTarget.querySelectorAll<HTMLElement>(
        "button:not(:disabled)",
      );
      const leaving = event.shiftKey
        ? event.target === event.currentTarget || event.target === buttons[0]
        : event.target === buttons[buttons.length - 1];
      if (!leaving) return;
    } else if (event.key !== "Escape" && event.key !== "ArrowLeft") {
      return;
    }
    event.preventDefault();
    closeCard();
  };

  const focusRing =
    "focus-visible:outline-2 focus-visible:outline-(--terminal-accent)";
  const ease = "ease-[cubic-bezier(0.32,0.72,0,1)]";
  const fade = `transition-opacity duration-200 motion-reduce:transition-none ${
    collapsed ? "pointer-events-none opacity-0" : "opacity-100"
  }`;

  return (
    <section
      ref={panelRef}
      id="markets"
      aria-label="Markets"
      style={
        {
          "--sidebar-w": `${collapsed ? COLLAPSED_WIDTH : width}px`,
          "--sidebar-inner": innerWidth === null ? "100%" : `${innerWidth}px`,
        } as CSSProperties
      }
      onTransitionEnd={(event) => {
        if (
          event.target === event.currentTarget &&
          event.propertyName === "width" &&
          !collapsed
        ) {
          setInnerWidth(null);
        }
      }}
      className={`relative flex h-full min-h-0 w-full flex-col lg:w-(--sidebar-w) ${
        // A finite cap while dragging (not none) lets it animate back in.
        dragging ? "lg:max-w-[100vw]" : "lg:max-w-[26vw] xl:max-w-[32vw]"
      } ${
        dragging
          ? "select-none"
          : `transition-[width,max-width] duration-300 motion-reduce:transition-none ${ease}`
      }`}
    >
      <div className="border-border bg-background flex min-h-0 flex-1 flex-col overflow-hidden rounded-xl border">
        <div className="flex min-h-0 w-full flex-1 flex-col lg:w-(--sidebar-inner) lg:shrink-0">
          <div className="bg-card flex shrink-0 items-center gap-2 p-2 pl-3 lg:pr-10">
            <div className={`flex min-w-0 flex-1 items-center gap-2 ${fade}`}>
              <button
                ref={watchButtonRef}
                type="button"
                aria-pressed={view === "watchlist"}
                aria-label="Watchlist"
                title="Watchlist"
                tabIndex={collapsed ? -1 : undefined}
                onClick={() =>
                  setView((current) =>
                    current === "watchlist" ? "all" : "watchlist",
                  )
                }
                className={`grid size-5 shrink-0 place-items-center transition-[color,scale] duration-150 active:scale-90 ${focusRing} ${
                  view === "watchlist"
                    ? "text-(--terminal-accent)"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                <Star
                  aria-hidden="true"
                  className="size-4"
                  fill={view === "watchlist" ? "currentColor" : "none"}
                />
              </button>
              <span
                aria-hidden="true"
                className="bg-border h-4 w-px shrink-0"
              />
              <h2 className="min-w-0 flex-1 truncate">Tokens</h2>
              <span className="text-muted-foreground text-xs tabular-nums">
                {visible.length}
              </span>
            </div>
          </div>

          <div
            className={`grid shrink-0 transition-[grid-template-rows,opacity] duration-300 motion-reduce:transition-none ${ease} ${
              collapsed
                ? "pointer-events-none grid-rows-[0fr] opacity-0"
                : "grid-rows-[1fr] opacity-100"
            }`}
          >
            <div className="min-h-0 overflow-hidden">
              <div
                role="group"
                aria-label="Token lists"
                className="flex [scrollbar-width:none] gap-2 overflow-x-auto px-3 pt-2 pb-1 whitespace-nowrap"
              >
                {CHIPS.map((chip) => {
                  const active = view === chip.id;
                  return (
                    <button
                      key={chip.id}
                      type="button"
                      aria-pressed={active}
                      tabIndex={collapsed ? -1 : undefined}
                      onClick={() => setView(chip.id)}
                      className={`border-muted inline-flex h-6 shrink-0 items-center rounded-md border px-1.5 text-xs leading-none font-bold transition-[color,background-color,scale] duration-150 active:scale-[0.97] ${focusRing} ${
                        active
                          ? "bg-muted text-foreground"
                          : "text-muted-foreground hover:bg-muted"
                      }`}
                    >
                      {chip.label}
                    </button>
                  );
                })}
              </div>
              <p className="bg-card mx-2 mt-1 flex items-center gap-2 rounded-lg p-2 text-xs">
                <Tag
                  aria-hidden="true"
                  className="size-3 shrink-0 text-(--terminal-accent)"
                />
                <span className="truncate">
                  <span className="font-bold text-(--terminal-accent)">
                    {(feeRate * 100).toFixed(2)}% fees
                  </span>{" "}
                  <span className="text-muted-foreground">on every market</span>
                </span>
              </p>
            </div>
          </div>

          <div className="relative min-h-0 flex-1 px-2 pt-1 pb-2">
            <motion.div
              ref={listRef}
              layoutScroll
              className="h-full [scrollbar-width:none] overflow-x-hidden overflow-y-auto"
            >
              {visible.length === 0 && !collapsed ? (
                <p className="text-muted-foreground px-2 py-6 text-center text-xs">
                  {view === "watchlist"
                    ? "Star a token to add it here."
                    : "No tokens in this list."}
                </p>
              ) : null}
              <ul>
                {visible.map((token) => {
                  const price = prices[token.id] ?? token.price;
                  const selected = token.id === selectedId;
                  return (
                    <li key={token.id} className="flex items-center">
                      <button
                        data-row
                        type="button"
                        aria-current={selected ? "true" : undefined}
                        aria-label={collapsed ? token.name : undefined}
                        onClick={() => onSelect(token)}
                        aria-keyshortcuts="ArrowRight"
                        onKeyDown={(event) => rowKey(token, event)}
                        onMouseEnter={(event) => {
                          if (finePointer() && !dragging)
                            openCard(token, event.currentTarget);
                        }}
                        onMouseLeave={() => {
                          if (
                            finePointer() &&
                            !cardRef.current?.contains(document.activeElement)
                          )
                            scheduleClose();
                        }}
                        onFocus={(event) => {
                          if (restoringFocus.current) return;
                          if (event.currentTarget.matches(":focus-visible"))
                            openCard(token, event.currentTarget);
                        }}
                        onBlur={(event) => {
                          // If focus moved into the card, keep it open.
                          if (cardRef.current?.contains(event.relatedTarget)) {
                            return;
                          }
                          scheduleClose();
                        }}
                        className={`relative flex w-full min-w-0 items-center gap-3 rounded-lg p-2 text-left transition-colors duration-150 ${focusRing} ${
                          collapsed
                            ? ""
                            : selected
                              ? ""
                              : "hover:bg-card active:bg-muted"
                        }`}
                      >
                        {selected ? (
                          <motion.span
                            layoutId="markets-selected"
                            aria-hidden="true"
                            transition={{
                              type: "spring",
                              bounce: 0,
                              duration: 0.3,
                            }}
                            className="absolute inset-0"
                          >
                            {/* Motion owns the outer opacity during the glide,
                                so the collapse fade lives on this child. */}
                            <span
                              className={`bg-card absolute inset-0 rounded-lg ${fade}`}
                            />
                          </motion.span>
                        ) : null}
                        <TokenAvatar
                          symbol={token.symbol}
                          hue={token.hue}
                          size={36}
                          src={token.image}
                          className={`relative transition-shadow duration-200 ${
                            selected && collapsed
                              ? "ring-2 ring-(--terminal-accent)"
                              : ""
                          }`}
                        />
                        <span
                          className={`relative flex min-w-0 flex-1 flex-col gap-1 ${fade}`}
                        >
                          <span className="truncate text-sm leading-4">
                            {token.symbol}
                          </span>
                          <span className="text-muted-foreground truncate text-xs tabular-nums">
                            {formatCompact(token.marketCap)} MC
                          </span>
                        </span>
                        <span
                          className={`relative flex shrink-0 flex-col items-end gap-1 tabular-nums ${fade}`}
                        >
                          <span className="text-sm leading-4">
                            {formatUsd(price)}
                          </span>
                          <Change
                            value={token.change24h}
                            className="text-xs leading-none [&>span:first-child]:text-[6px]"
                          />
                        </span>
                      </button>
                      {collapsed ? null : (
                        <button
                          type="button"
                          aria-label={`${token.symbol} details`}
                          aria-haspopup="dialog"
                          aria-expanded={cardToken?.id === token.id}
                          onClick={(event) => {
                            if (cardToken?.id === token.id) {
                              closeCard();
                              return;
                            }
                            clearTimers();
                            enterCard.current = true;
                            const opener = event.currentTarget;
                            showCard(token, opener, opener.parentElement!);
                          }}
                          className={`text-muted-foreground hidden size-9 shrink-0 place-items-center rounded-md pointer-coarse:grid ${focusRing}`}
                        >
                          <Info aria-hidden="true" className="size-4" />
                        </button>
                      )}
                    </li>
                  );
                })}
              </ul>
            </motion.div>
            {showCoinGeckoAttribution && tokens.length > 0 ? (
              <p className="text-muted-foreground px-2 pt-1 text-[10px]">
                Data by{" "}
                <a
                  href="https://www.coingecko.com"
                  target="_blank"
                  rel="noreferrer"
                  className="underline underline-offset-2"
                >
                  CoinGecko
                </a>
              </p>
            ) : null}
            <div
              aria-hidden="true"
              className="from-background pointer-events-none absolute inset-x-0 bottom-2 h-6 bg-linear-to-t to-transparent"
            />
          </div>
        </div>
      </div>

      <button
        type="button"
        aria-label={collapsed ? "Expand markets" : "Collapse markets"}
        aria-expanded={!collapsed}
        aria-controls="markets"
        title={collapsed ? "Expand" : "Collapse"}
        onClick={() => setCollapsedTo(!collapsed)}
        className={`text-muted-foreground hover:text-foreground absolute top-[9px] right-2 z-10 hidden rounded p-1 transition-[color,translate,scale] duration-300 active:scale-90 motion-reduce:transition-none lg:block ${ease} ${focusRing} ${
          collapsed ? "-translate-x-[14px]" : ""
        }`}
      >
        <ChevronsLeft
          aria-hidden="true"
          className={`size-4 transition-transform duration-300 motion-reduce:transition-none ${ease} ${
            collapsed ? "rotate-180" : ""
          }`}
        />
      </button>

      <div
        role="separator"
        tabIndex={collapsed ? -1 : 0}
        aria-hidden={collapsed || undefined}
        aria-label="Resize markets"
        aria-controls="markets"
        aria-orientation="vertical"
        aria-valuemin={minWidth}
        aria-valuemax={maxWidth}
        aria-valuenow={shownWidth}
        onPointerDown={startResize}
        onPointerMove={moveResize}
        onPointerUp={endResize}
        onPointerCancel={endResize}
        onLostPointerCapture={endResize}
        onKeyDown={keyResize}
        onDoubleClick={() => setWidth(DEFAULT_WIDTH)}
        className={`group absolute top-1/2 right-0 z-10 hidden h-12 w-3 translate-x-[calc(50%-0.5px)] -translate-y-1/2 cursor-ew-resize touch-none items-center justify-center rounded-full lg:flex ${focusRing} ${fade}`}
      >
        <span
          className={`h-8 w-[5px] rounded-full transition-[background-color,scale] duration-150 ${
            dragging
              ? "scale-x-125 bg-(--terminal-accent)"
              : "bg-(--terminal-accent)/40 group-hover:bg-(--terminal-accent) group-focus-visible:bg-(--terminal-accent)"
          }`}
        />
      </div>

      <AnimatePresence>
        {cardToken && card ? (
          <motion.div
            ref={cardRef}
            role="dialog"
            aria-label={cardToken.name + " details"}
            tabIndex={-1}
            onKeyDown={cardKey}
            className={`border-border bg-popover fixed top-0 z-50 w-[272px] overflow-y-auto rounded-xl border p-4 shadow-lg ${
              card.above ? "-translate-y-full" : ""
            } ${focusRing}`}
            style={{
              left: card.left,
              maxHeight: card.maxHeight,
              transformOrigin: card.origin,
            }}
            // One card for the whole list: hovering another row retargets y on
            // a critically damped spring from wherever the card is right now.
            initial={{ opacity: 0, scale: 0.97, x: -4, y: card.y }}
            animate={{ opacity: 1, scale: 1, x: 0, y: card.y }}
            exit={{
              opacity: 0,
              scale: 0.97,
              x: -4,
              transition: { duration: 0.1, ease: [0.23, 1, 0.32, 1] },
            }}
            transition={{
              duration: 0.15,
              ease: [0.23, 1, 0.32, 1],
              y: { type: "spring", bounce: 0, duration: 0.3 },
            }}
            onMouseEnter={() => {
              if (closeTimer.current) clearTimeout(closeTimer.current);
              closeTimer.current = null;
            }}
            onMouseLeave={() => {
              if (cardRef.current?.contains(document.activeElement)) return;
              scheduleClose();
            }}
            onFocus={() => {
              if (closeTimer.current) clearTimeout(closeTimer.current);
              closeTimer.current = null;
            }}
            onBlur={(event) => {
              // Focus moving within the card, or back to its row, keeps it.
              if (
                event.currentTarget.contains(event.relatedTarget) ||
                event.relatedTarget === openerRef.current
              ) {
                return;
              }
              scheduleClose();
            }}
          >
            {(() => {
              const token = cardToken;
              const price = prices[token.id] ?? token.price;
              const inWatchlist = watchlist.has(token.id);
              return (
                <>
                  <div className="flex items-center justify-between gap-2">
                    <TokenAvatar
                      symbol={token.symbol}
                      hue={token.hue}
                      size={44}
                      src={token.image}
                    />
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        disabled={!cashUnknown && cash < 100}
                        onClick={(event) => {
                          event.stopPropagation();
                          if (!(Number.isFinite(price) && price > 0)) return;
                          onQuickBuy(token);
                        }}
                        className="border-border text-muted-foreground rounded-md border px-2 py-1 text-xs disabled:cursor-not-allowed disabled:opacity-40"
                      >
                        + $100
                      </button>
                      <button
                        type="button"
                        aria-pressed={inWatchlist}
                        aria-label={
                          inWatchlist
                            ? "Remove from watchlist"
                            : "Add to watchlist"
                        }
                        onClick={(event) => {
                          event.stopPropagation();
                          toggleWatch(token.id);
                        }}
                        className="border-border text-muted-foreground hover:text-foreground grid size-7 place-items-center rounded-md border transition-colors"
                      >
                        <Star
                          aria-hidden="true"
                          className="size-4"
                          style={
                            inWatchlist
                              ? {
                                  color: "var(--terminal-accent)",
                                  fill: "var(--terminal-accent)",
                                }
                              : undefined
                          }
                        />
                      </button>
                    </div>
                  </div>

                  <div className="mt-2 flex items-center justify-between gap-2">
                    <div className="flex items-baseline gap-1.5">
                      <span className="text-sm font-semibold">
                        {token.symbol}
                      </span>
                      <span className="text-muted-foreground text-xs">
                        {token.network}
                      </span>
                    </div>
                    <span className="text-sm font-semibold">
                      {formatCompact(token.marketCap)} MC
                    </span>
                  </div>

                  <div className="mt-1 flex items-center justify-between gap-2">
                    <span className="text-muted-foreground text-sm">
                      {formatUsd(price)}
                    </span>
                    <Change value={token.change24h} />
                  </div>

                  <div className="border-border mt-3 space-y-1.5 border-t pt-3 text-sm">
                    <div className="flex items-center justify-between">
                      <span className="text-muted-foreground">Volume 24h</span>
                      <span>{formatCompact(token.volume24h)}</span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-muted-foreground flex items-center gap-1.5">
                        Holders <SampleTag />
                      </span>
                      <span>{formatCount(token.holders)}</span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-muted-foreground flex items-center gap-1.5">
                        Top 10 holding <SampleTag />
                      </span>
                      <span>{token.topTenPct.toFixed(2)}%</span>
                    </div>
                    {token.contract ? (
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-muted-foreground">Contract</span>
                        <span className="flex items-center gap-1.5">
                          <span className="tabular-nums">
                            {shortenContract(token.contract)}
                          </span>
                          <button
                            type="button"
                            onClick={(event) => {
                              event.stopPropagation();
                              void handleCopy(
                                token.id,
                                token.contract as string,
                              );
                            }}
                            className="text-muted-foreground hover:text-foreground grid size-5 place-items-center rounded"
                            aria-label="Copy contract"
                          >
                            <Copy aria-hidden="true" className="size-3.5" />
                          </button>
                        </span>
                      </div>
                    ) : null}
                    {token.contract && copyFailedId === token.id ? (
                      <p role="alert" className="text-xs">
                        Couldn&apos;t copy. Select the address to copy it:
                        <span className="mt-1 block break-all select-all">
                          {token.contract}
                        </span>
                      </p>
                    ) : null}
                  </div>
                </>
              );
            })()}
          </motion.div>
        ) : null}
      </AnimatePresence>
    </section>
  );
}
