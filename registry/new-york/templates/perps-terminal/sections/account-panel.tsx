"use client";

import type { ReactNode } from "react";
import type { Summary } from "../engine";
import { formatUsd, Signed } from "../primitives";

export function MarginGauge({
  ratio,
  label,
}: {
  ratio: number;
  label: string;
}) {
  const pct = Math.max(0, ratio * 100);
  const tone =
    ratio < 0.5
      ? "var(--terminal-accent)"
      : ratio < 0.8
        ? "color-mix(in oklch, var(--terminal-short) 60%, var(--terminal-accent))"
        : "var(--terminal-short)";
  return (
    <div className="flex flex-col gap-1.5">
      <div className="bg-muted h-1.5 overflow-hidden rounded-full">
        <div
          className="h-1.5 rounded-full transition-[width] duration-200 motion-reduce:transition-none"
          style={{ width: `${Math.min(100, pct)}%`, backgroundColor: tone }}
        />
      </div>
      <div className="flex items-center justify-between text-xs">
        <span className="text-muted-foreground">{label}</span>
        <span className="tabular-nums">{pct.toFixed(1)}%</span>
      </div>
    </div>
  );
}

function Stat({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="text-muted-foreground truncate text-[11px] leading-4">
        {label}
      </dt>
      <dd className="truncate text-xs leading-4 tabular-nums">{children}</dd>
    </div>
  );
}

export function AccountPanel({
  summary,
  balance,
  onDeposit,
  onReset,
}: {
  summary: Summary;
  balance: number;
  onDeposit?: () => void;
  /** Simulated accounts only: back to an empty $10,000 account. */
  onReset?: () => void;
}) {
  return (
    <section
      id="account"
      aria-label="Account"
      className="border-border flex flex-col gap-2.5 rounded-xl border p-3"
    >
      <div className="flex items-end justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-muted-foreground text-xs">Account equity</h2>
          <p className="truncate text-lg leading-6 tabular-nums">
            {formatUsd(summary.equity)}
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-1.5">
          {onReset ? (
            <button
              type="button"
              onClick={onReset}
              title="Clear positions, orders and history"
              className="text-muted-foreground hover:text-foreground hover:bg-muted h-7 rounded-lg px-2 text-xs transition-[scale,background-color,color] duration-150 focus-visible:outline-2 focus-visible:outline-(--terminal-accent) active:scale-[0.97] motion-reduce:transition-none"
            >
              Reset
            </button>
          ) : null}
          {onDeposit ? (
            <button
              type="button"
              onClick={onDeposit}
              className="bg-card hover:bg-muted h-7 rounded-lg px-3 text-xs font-bold transition-[scale,background-color] duration-150 focus-visible:outline-2 focus-visible:outline-(--terminal-accent) active:scale-[0.97] motion-reduce:transition-none"
            >
              Deposit
            </button>
          ) : null}
        </div>
      </div>

      <dl className="grid grid-cols-2 gap-x-4 gap-y-1.5">
        <Stat label="Balance">{formatUsd(balance)}</Stat>
        <Stat label="Unrealized PnL">
          <Signed value={summary.unrealizedPnl}>
            {formatUsd(summary.unrealizedPnl)}
          </Signed>
        </Stat>
        <Stat label="Margin used">{formatUsd(summary.marginUsed)}</Stat>
        <Stat label="Maintenance">{formatUsd(summary.maintenance)}</Stat>
        <Stat label="Available">{formatUsd(summary.available)}</Stat>
        <Stat label="Account leverage">
          {summary.accountLeverage.toFixed(2)}×
        </Stat>
      </dl>

      <MarginGauge ratio={summary.marginRatio} label="Margin ratio" />
    </section>
  );
}
