"use client";

import { Search, X } from "lucide-react";
import { motion, useIsPresent } from "motion/react";
import type { KeyboardEvent as ReactKeyboardEvent, Ref } from "react";

import { cn } from "@/lib/utils";

import { TokenLogo } from "./swap-panel-parts";
import {
  FOCUS,
  formatAmount,
  formatUsd,
  SHEET_SPRING,
  type Side,
  type SwapToken,
} from "./swap-panel-utils";

export function TokenPicker({
  titleId,
  side,
  tokens,
  current,
  disconnected,
  searchQuery,
  setSearchQuery,
  searchRef,
  onSelect,
  onClose,
}: {
  titleId: string;
  side: Side;
  tokens: SwapToken[];
  current: SwapToken;
  disconnected: boolean;
  searchQuery: string;
  setSearchQuery: (value: string) => void;
  searchRef: Ref<HTMLInputElement>;
  onSelect: (token: SwapToken) => void;
  onClose: () => void;
}) {
  const isPresent = useIsPresent();
  const query = searchQuery.trim().toLowerCase();
  const filtered = query
    ? tokens.filter(
        (token) =>
          token.symbol.toLowerCase().includes(query) ||
          token.name.toLowerCase().includes(query),
      )
    : tokens;

  const trapPickerFocus = (event: ReactKeyboardEvent<HTMLDivElement>) => {
    if (event.key !== "Tab") return;
    const focusables = Array.from(
      event.currentTarget.querySelectorAll<HTMLElement>(
        "button:not([disabled]), input:not([disabled])",
      ),
    );
    if (!focusables.length) return;
    const first = focusables[0];
    const last = focusables[focusables.length - 1];
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  };

  return (
    <motion.div
      key="token-picker"
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      inert={!isPresent || undefined}
      onKeyDown={(event) => {
        if (event.key === "Escape") {
          event.stopPropagation();
          onClose();
          return;
        }
        trapPickerFocus(event);
      }}
      initial={{ y: 24, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      exit={{ y: 24, opacity: 0 }}
      transition={SHEET_SPRING}
      className="bg-card absolute inset-0 z-30 flex flex-col overflow-hidden rounded-[27px] max-[400px]:rounded-[23px]"
    >
      <div className="flex items-center justify-between gap-2 px-4 pt-4">
        <h3 id={titleId} className="text-base font-semibold tracking-tight">
          Select a token
        </h3>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close token picker"
          className={cn(
            "text-muted-foreground hover:bg-muted hover:text-foreground grid size-8 place-items-center rounded-full transition-[transform,background-color,color] duration-100 ease-out active:scale-[0.97]",
            FOCUS,
          )}
        >
          <X className="size-4" />
        </button>
      </div>

      <div className="relative mt-3 px-4">
        <Search
          aria-hidden
          className="text-muted-foreground pointer-events-none absolute top-1/2 left-7 size-4 -translate-y-1/2"
        />
        <input
          ref={searchRef}
          value={searchQuery}
          onChange={(event) => setSearchQuery(event.target.value)}
          placeholder="Search name or symbol"
          aria-label="Search tokens"
          autoComplete="off"
          className="border-border/60 bg-muted/50 placeholder:text-muted-foreground/60 focus-visible:ring-ring h-10 w-full rounded-full border pr-3 pl-9 text-sm outline-none focus-visible:ring-2"
        />
      </div>

      <div className="mt-3 px-4">
        <p className="text-muted-foreground text-[11px] font-medium tracking-[0.14em] uppercase">
          Popular
        </p>
        <div className="mt-1.5 flex flex-wrap gap-1.5">
          {tokens.slice(0, 4).map((token) => (
            <button
              key={token.symbol}
              type="button"
              onClick={() => onSelect(token)}
              className="bg-muted hover:bg-muted/70 focus-visible:ring-ring flex items-center gap-1.5 rounded-full py-1 pr-2.5 pl-1 text-xs font-medium transition-[transform,background-color,color] duration-100 ease-out focus-visible:ring-2 focus-visible:outline-none active:scale-[0.97]"
            >
              <TokenLogo token={token} className="size-4" />
              {token.symbol}
            </button>
          ))}
        </div>
      </div>

      <div className="mt-3 min-h-0 flex-1 overflow-y-auto px-2 pb-3">
        <div key={side} role="list" aria-label="Tokens">
          {filtered.map((token, index) => {
            const selected = token.symbol === current.symbol;
            const balance = disconnected ? undefined : token.balance;
            return (
              <div role="listitem" className="contents" key={token.symbol}>
                <motion.button
                  type="button"
                  aria-current={selected || undefined}
                  onClick={() => onSelect(token)}
                  initial={searchQuery.trim() ? false : { opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{
                    type: "spring",
                    bounce: 0,
                    duration: 0.3,
                    delay: Math.min(index, 8) * 0.025,
                  }}
                  className={cn(
                    "hover:bg-muted/60 focus-visible:ring-ring flex w-full items-center gap-3 rounded-2xl px-2 py-2.5 text-left transition-[transform,background-color,color] duration-100 ease-out focus-visible:ring-2 focus-visible:outline-none active:scale-[0.97]",
                    selected && "bg-muted/40",
                  )}
                >
                  <TokenLogo token={token} className="size-8" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-semibold">
                      {token.symbol}
                    </span>
                    <span className="text-muted-foreground block truncate text-xs">
                      {token.name}
                    </span>
                  </span>
                  <span className="shrink-0 text-right">
                    <span className="block text-sm font-medium tabular-nums">
                      {balance !== undefined
                        ? formatAmount(balance, token.decimals ?? 4)
                        : "—"}
                    </span>
                    {balance !== undefined && (
                      <span className="text-muted-foreground block text-[11px] tabular-nums">
                        {formatUsd(balance * token.price)}
                      </span>
                    )}
                  </span>
                </motion.button>
              </div>
            );
          })}
          {filtered.length === 0 && (
            <p className="text-muted-foreground px-3 py-8 text-center text-sm">
              No tokens found
            </p>
          )}
        </div>
      </div>
    </motion.div>
  );
}
