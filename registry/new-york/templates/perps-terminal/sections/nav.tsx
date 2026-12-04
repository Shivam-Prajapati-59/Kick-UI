"use client";

import { Activity, Plus } from "lucide-react";
import { brand } from "../data";
import { formatUsd } from "../primitives";

export function Nav({
  equity,
  demo,
  onDeposit,
}: {
  equity: number;
  demo?: boolean;
  onDeposit?: () => void;
}) {
  return (
    <header className="border-border bg-background relative z-30 flex h-14 shrink-0 items-center gap-2 border-b px-3 sm:gap-4 sm:px-4">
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

      <nav aria-label="Primary" className="flex min-w-0 items-center gap-1">
        <a
          href="#top"
          aria-current="page"
          className="bg-muted text-foreground rounded-md px-2.5 py-1 text-sm transition-colors outline-none focus-visible:outline-2 focus-visible:outline-(--terminal-accent) focus-visible:outline-solid"
        >
          Trade
        </a>
        <a
          href="#account"
          className="text-muted-foreground hover:text-foreground rounded-md px-2.5 py-1 text-sm transition-colors outline-none focus-visible:outline-2 focus-visible:outline-(--terminal-accent) focus-visible:outline-solid"
        >
          Portfolio
        </a>
      </nav>

      <div className="ml-auto flex shrink-0 items-center gap-2">
        <div className="text-right">
          <p
            title={demo ? "Simulated account: trades are not real" : undefined}
            className="text-muted-foreground text-[10px] tracking-[0.12em] uppercase"
          >
            {demo ? (
              <span className="text-(--terminal-accent)">Demo </span>
            ) : null}
            Equity
          </p>
          <p className="text-xs font-semibold tabular-nums">
            {formatUsd(equity)}
          </p>
        </div>
        {onDeposit ? (
          <button
            type="button"
            onClick={onDeposit}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-[color-mix(in_oklch,var(--terminal-accent)_90%,black)] px-3 text-[13px] font-semibold text-white shadow-[inset_0_1px_0_rgb(255_255_255/0.18),0_1px_2px_rgb(0_0_0/0.25)] transition-[scale,background-color] duration-150 ease-out outline-none hover:bg-[color-mix(in_oklch,var(--terminal-accent)_80%,black)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--terminal-accent) focus-visible:outline-solid active:scale-[0.97] motion-reduce:transition-none"
          >
            <Plus aria-hidden="true" strokeWidth={2.5} className="size-3.5" />
            Deposit
          </button>
        ) : null}
      </div>
    </header>
  );
}
