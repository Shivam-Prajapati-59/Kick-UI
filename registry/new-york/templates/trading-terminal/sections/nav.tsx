"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import { Activity, Plus, Search } from "lucide-react";
import { brand, type Token } from "../data";
import { TokenAvatar, formatPct, formatUsd } from "../primitives";

const MAX_RESULTS = 8;

interface RankedToken {
  token: Token;
  score: number;
}

/** Lower score wins; `null` means the token does not match the needle. */
function scoreToken(token: Token, needle: string): number | null {
  const symbol = token.symbol.toLowerCase();
  const name = token.name.toLowerCase();
  if (symbol === needle) return 0;
  if (symbol.startsWith(needle)) return 1;
  if (name.startsWith(needle)) return 2;
  if (name.split(/\s+/).some((word) => word.startsWith(needle))) return 3;
  if (symbol.includes(needle) || name.includes(needle)) return 4;
  if (needle.length >= 4 && token.contract?.toLowerCase().includes(needle)) {
    return 5;
  }
  return null;
}

function rankTokens(tokens: Token[], query: string): RankedToken[] {
  const needle = query.trim().toLowerCase();
  if (!needle) {
    return [...tokens]
      .sort((a, b) => b.marketCap - a.marketCap)
      .slice(0, MAX_RESULTS)
      .map((token) => ({ token, score: 6 }));
  }
  const ranked: RankedToken[] = [];
  for (const token of tokens) {
    const score = scoreToken(token, needle);
    if (score !== null) ranked.push({ token, score });
  }
  return ranked
    .sort((a, b) => a.score - b.score || b.token.marketCap - a.token.marketCap)
    .slice(0, MAX_RESULTS);
}

function shortContract(contract: string): string {
  return `${contract.slice(0, 6)}...${contract.slice(-4)}`;
}

export function Nav({
  cash,
  cashUnknown,
  demo,
  tokens,
  prices,
  selectedId,
  onSelect,
  onDeposit,
}: {
  cash: number;
  /** No balance reader: hides the balance. */
  cashUnknown?: boolean;
  /** Simulated account: labels the balance as demo cash. */
  demo?: boolean;
  tokens: Token[];
  prices: Record<string, number>;
  selectedId: string;
  onSelect: (t: Token) => void;
  onDeposit: () => void;
}) {
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  // Tracked by id: live ranking changes must not move the highlight to
  // another token.
  const [activeId, setActiveId] = useState<string | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const optionRefs = useRef<(HTMLLIElement | null)[]>([]);
  const keyboardNav = useRef(false);
  const listId = useId();
  const statusId = useId();

  const needle = query.trim().toLowerCase();
  const results = useMemo(() => rankTokens(tokens, query), [tokens, query]);
  // -1 once the highlighted token drops out of the results.
  const active = results.findIndex(({ token }) => token.id === activeId);
  const expanded = open && results.length > 0;

  const search = (value: string) => {
    setQuery(value);
    setActiveId(rankTokens(tokens, value)[0]?.token.id ?? null);
    setOpen(true);
  };

  const optionId = (index: number) => `${listId}-${index}`;

  useEffect(() => {
    if (!keyboardNav.current) return;
    keyboardNav.current = false;
    optionRefs.current[active]?.scrollIntoView({ block: "nearest" });
  }, [active]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "/" || event.metaKey || event.ctrlKey || event.altKey) {
        return;
      }
      const target = event.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.isContentEditable)
      ) {
        return;
      }
      event.preventDefault();
      inputRef.current?.focus();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const select = (token: Token) => {
    onSelect(token);
    setQuery("");
    setActiveId(null);
    setOpen(false);
  };

  return (
    <header className="border-border bg-background relative z-30 flex h-14 shrink-0 items-center gap-2 border-b px-3 sm:gap-3 sm:px-4">
      <a
        href="#top"
        aria-label={brand.name}
        className="flex shrink-0 items-center gap-2 rounded-md outline-none focus-visible:outline-2 focus-visible:outline-(--terminal-accent) focus-visible:outline-solid"
      >
        <span className="text-primary-foreground grid size-7 place-items-center rounded-md bg-[var(--terminal-accent)]">
          <Activity aria-hidden="true" className="size-4" />
        </span>
        <span className="hidden text-sm font-semibold tracking-tight sm:block">
          {brand.name}
        </span>
      </a>

      <div
        ref={containerRef}
        className="relative mx-auto min-w-0 flex-1 sm:max-w-lg"
        onBlur={(event) => {
          if (!event.currentTarget.contains(event.relatedTarget as Node | null))
            setOpen(false);
        }}
      >
        <div className="border-border bg-muted/40 flex h-8 items-center gap-2 rounded-lg border px-2.5 transition-colors focus-within:border-(--terminal-accent)">
          <Search
            aria-hidden="true"
            className="text-muted-foreground size-3.5 shrink-0"
          />
          <input
            ref={inputRef}
            type="text"
            role="combobox"
            value={query}
            aria-label="Search tokens"
            aria-expanded={expanded}
            aria-controls={expanded ? listId : undefined}
            aria-autocomplete="list"
            aria-activedescendant={
              expanded && active >= 0 ? optionId(active) : undefined
            }
            placeholder="Search tokens…"
            autoComplete="off"
            spellCheck={false}
            onChange={(event) => search(event.target.value)}
            onFocus={() => search(query)}
            onKeyDown={(event) => {
              if (event.key === "ArrowDown" || event.key === "ArrowUp") {
                event.preventDefault();
                const step = event.key === "ArrowDown" ? 1 : -1;
                keyboardNav.current = true;
                const count = results.length;
                const next =
                  !open || active < 0
                    ? step === 1
                      ? 0
                      : count - 1
                    : (active + step + count) % count;
                setActiveId(results[next]?.token.id ?? null);
                setOpen(true);
              } else if (event.key === "Enter") {
                if (expanded && results[active]) {
                  event.preventDefault();
                  select(results[active].token);
                }
              } else if (event.key === "Escape") {
                setOpen(false);
              } else if (event.key === "Tab") {
                setOpen(false);
              }
            }}
            className="placeholder:text-muted-foreground/70 min-w-0 flex-1 bg-transparent text-[13px] outline-none"
          />
          <kbd className="border-border text-muted-foreground hidden shrink-0 rounded border px-1 font-mono text-[10px] leading-4 sm:block">
            /
          </kbd>
        </div>

        <span id={statusId} aria-live="polite" className="sr-only">
          {open
            ? results.length > 0
              ? `${results.length} result${results.length === 1 ? "" : "s"}`
              : "No tokens match"
            : ""}
        </span>

        {open ? (
          <div className="border-border bg-popover text-popover-foreground absolute top-full right-0 left-0 z-50 mt-1 overflow-hidden rounded-lg border shadow-lg">
            {results.length > 0 ? (
              <>
                {needle ? null : (
                  <p className="text-muted-foreground px-2.5 pt-2 pb-1 text-[11px]">
                    Top markets
                  </p>
                )}
                <ul
                  role="listbox"
                  id={listId}
                  aria-label="Tokens"
                  className="max-h-72 overflow-y-auto py-1"
                >
                  {results.map(({ token, score }, index) => {
                    const change = token.change24h;
                    return (
                      <li
                        key={token.id}
                        ref={(node) => {
                          optionRefs.current[index] = node;
                        }}
                        role="option"
                        id={optionId(index)}
                        aria-selected={index === active}
                        onMouseDown={(event) => event.preventDefault()}
                        onMouseEnter={() => setActiveId(token.id)}
                        onClick={() => select(token)}
                        className={`mx-1 flex cursor-pointer items-center gap-2.5 rounded-md px-2 py-1.5 transition-[scale,color,background-color,border-color] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] active:scale-[0.97] ${
                          index === active ? "bg-muted" : ""
                        }`}
                      >
                        <TokenAvatar
                          symbol={token.symbol}
                          hue={token.hue}
                          size={22}
                          src={token.image}
                        />
                        <span className="min-w-0 flex-1">
                          <span className="flex items-center gap-1.5 text-[13px]">
                            <span className="font-semibold">
                              {token.symbol}
                            </span>
                            {token.id === selectedId ? (
                              <span className="text-muted-foreground text-[10px] font-normal">
                                Viewing
                              </span>
                            ) : null}
                          </span>
                          <span className="text-muted-foreground block truncate text-[11px]">
                            {score === 5 && token.contract
                              ? shortContract(token.contract)
                              : token.name}
                          </span>
                        </span>
                        <span className="shrink-0 text-right">
                          <span className="block text-[11px] tabular-nums">
                            {formatUsd(prices[token.id] ?? token.price)}
                          </span>
                          <span
                            className={`block text-[11px] tabular-nums ${
                              change >= 0
                                ? "text-(--terminal-long)"
                                : "text-(--terminal-short)"
                            }`}
                          >
                            {formatPct(change)}
                          </span>
                        </span>
                      </li>
                    );
                  })}
                </ul>
              </>
            ) : needle ? (
              <p className="text-muted-foreground px-3 py-4 text-center text-xs">
                No tokens match “{query.trim()}”.
              </p>
            ) : null}
          </div>
        ) : null}
      </div>

      <div className="flex shrink-0 items-center gap-2">
        {cashUnknown ? null : (
          <div className="hidden text-right sm:block">
            <p
              title={
                demo
                  ? "Simulated account: prices are live, trades are not real"
                  : undefined
              }
              className="text-muted-foreground text-[10px] tracking-[0.12em] uppercase"
            >
              {demo ? (
                <span className="text-(--terminal-accent)">Demo </span>
              ) : null}
              Cash
            </p>
            <p className="text-xs font-semibold tabular-nums">
              {formatUsd(cash)}
            </p>
          </div>
        )}
        <button
          type="button"
          onClick={onDeposit}
          className="text-primary-foreground inline-flex h-7 items-center gap-1 rounded-full bg-[color-mix(in_oklch,var(--terminal-accent)_90%,black)] px-2.5 text-xs font-medium transition-[scale,background-color] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] outline-none hover:bg-[color-mix(in_oklch,var(--terminal-accent)_80%,black)] focus-visible:outline-2 focus-visible:outline-(--terminal-accent) focus-visible:outline-solid active:scale-[0.97]"
        >
          <Plus aria-hidden="true" className="size-3.5" />
          Deposit
        </button>
      </div>
    </header>
  );
}
