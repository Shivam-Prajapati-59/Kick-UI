"use client";

import { Search, X } from "lucide-react";
import { motion, useReducedMotion } from "motion/react";
import type { KeyboardEvent as ReactKeyboardEvent, RefObject } from "react";

import { cn } from "@/lib/utils";

import { TokenLogo } from "./snap-swap-parts";
import {
  formatAmount,
  formatUsd,
  SHEET_SPRING,
  type SnapSwapToken,
} from "./snap-swap-utils";

export function TokenPicker({
  tokens,
  current,
  disconnected,
  searchQuery,
  onSearch,
  searchRef,
  onSelect,
  onClose,
}: {
  tokens: SnapSwapToken[];
  current: SnapSwapToken;
  disconnected: boolean;
  searchQuery: string;
  onSearch: (value: string) => void;
  searchRef: RefObject<HTMLInputElement | null>;
  onSelect: (token: SnapSwapToken) => void;
  onClose: () => void;
}) {
  const reduceMotion = useReducedMotion();
  const query = searchQuery.trim().toLowerCase();
  const filtered = query
    ? tokens.filter(
        (t) =>
          t.symbol.toLowerCase().includes(query) ||
          t.name.toLowerCase().includes(query),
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
      aria-label="Select a token"
      onKeyDown={(event) => {
        if (event.key === "Escape") {
          event.stopPropagation();
          onClose();
          return;
        }
        trapPickerFocus(event);
      }}
      initial={{ y: "100%", opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      exit={{ y: "100%", opacity: 0 }}
      transition={reduceMotion ? { duration: 0 } : SHEET_SPRING}
      className="absolute inset-0 z-50 flex flex-col overflow-hidden rounded-[14px] bg-neutral-950 text-white"
    >
      <div className="flex items-center justify-between gap-2 px-4 pt-4">
        <h3 className="text-base font-semibold tracking-tight">
          Select a token
        </h3>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close token picker"
          className="grid size-8 place-items-center rounded-full text-white/70 transition-[scale,background-color,color] duration-100 ease-out outline-none hover:bg-white/10 hover:text-white focus-visible:ring-2 focus-visible:ring-white active:scale-[0.97]"
        >
          <X className="size-4" />
        </button>
      </div>

      <div className="relative mt-3 px-4">
        <Search
          aria-hidden
          className="pointer-events-none absolute top-1/2 left-7 size-4 -translate-y-1/2 text-white/50"
        />
        <input
          ref={searchRef}
          value={searchQuery}
          onChange={(e) => onSearch(e.target.value)}
          placeholder="Search name or symbol"
          aria-label="Search tokens"
          autoComplete="off"
          className="h-10 w-full rounded-full border border-white/10 bg-white/5 pr-3 pl-9 text-sm text-white outline-none placeholder:text-white/40 focus-visible:ring-2 focus-visible:ring-white"
        />
      </div>

      <div className="mt-3 min-h-0 flex-1 overflow-y-auto px-2 pb-3">
        {/* Plain buttons: Tab moves through the results. */}
        <div aria-label="Tokens" role="group">
          {filtered.map((token, index) => {
            const selected = token.symbol === current.symbol;
            const balance = disconnected ? undefined : token.balance;
            return (
              <motion.button
                key={token.symbol}
                type="button"
                aria-current={selected ? "true" : undefined}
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
                  "flex w-full items-center gap-3 rounded-2xl px-2 py-2.5 text-left transition-[scale,background-color,color] duration-100 ease-out active:scale-[0.97]",
                  selected ? "bg-white/10" : "hover:bg-white/5",
                )}
              >
                <TokenLogo token={token} className="size-8" />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-semibold">
                    {token.symbol}
                  </span>
                  <span className="block truncate text-xs text-white/60">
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
                    <span className="block text-[12px] text-white/70 tabular-nums">
                      {formatUsd(balance * token.price)}
                    </span>
                  )}
                </span>
              </motion.button>
            );
          })}
          {filtered.length === 0 && (
            <p className="px-3 py-8 text-center text-sm text-white/60">
              No tokens found
            </p>
          )}
        </div>
      </div>
    </motion.div>
  );
}
