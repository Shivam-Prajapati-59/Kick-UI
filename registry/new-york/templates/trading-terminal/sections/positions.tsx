"use client";

import { useId, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import type { ClosedPosition, Position } from "../data";
import { formatAmount, formatUsd, onTablistKeyDown } from "../primitives";

interface PositionsProps {
  positions: Position[];
  closed: ClosedPosition[];
  prices: Record<string, number>;
  onClose: (id: string) => void;
  /** Position ids with a close request in flight. */
  pendingCloseIds?: ReadonlySet<string>;
  /** Simulated account only: clears cash, positions and history. */
  onReset?: () => void;
}

function Pnl({ value, pct }: { value: number; pct: number }) {
  const up = value >= 0;
  const cls = up ? "text-(--terminal-long)" : "text-(--terminal-short)";
  return (
    <div className="tabular-nums">
      <div className={`text-sm font-medium ${cls}`}>
        {up ? "+" : "-"}
        {formatUsd(Math.abs(value))}
      </div>
      <div className="text-muted-foreground flex items-center gap-[3px] text-xs font-medium">
        <span aria-hidden="true" className={`text-[6px] font-normal ${cls}`}>
          {up ? "▲" : "▼"}
        </span>
        {Math.abs(pct).toFixed(2)}%
      </div>
    </div>
  );
}

export function Positions({
  positions,
  closed,
  prices,
  onClose,
  pendingCloseIds,
  onReset,
}: PositionsProps) {
  const [tab, setTab] = useState<"open" | "closed">("open");
  const id = useId();
  const openTabId = `${id}-tab-open`;
  const closedTabId = `${id}-tab-closed`;
  const openPanelId = `${id}-panel-open`;
  const closedPanelId = `${id}-panel-closed`;

  return (
    <section aria-label="Your positions" className="flex flex-col">
      <div className="mb-2 flex shrink-0 flex-wrap items-center justify-between gap-2 px-2">
        <h2 className="text-foreground text-base">Your positions</h2>
        {onReset ? (
          <button
            type="button"
            onClick={onReset}
            title="Reset the demo account to its starting cash, with no positions"
            className="hover:text-muted-foreground text-xs text-(--terminal-subtle) transition-colors focus-visible:outline-2 focus-visible:outline-(--terminal-accent)"
          >
            Reset demo
          </button>
        ) : null}
        <div
          role="tablist"
          aria-label="Position status"
          onKeyDown={onTablistKeyDown}
          className="bg-background border-border ml-auto flex shrink-0 rounded-lg border p-0.5 select-none"
        >
          <button
            type="button"
            role="tab"
            id={openTabId}
            aria-controls={openPanelId}
            aria-selected={tab === "open"}
            tabIndex={tab === "open" ? 0 : -1}
            onClick={() => setTab("open")}
            className={`flex items-center justify-center gap-1 rounded-md px-1.5 py-0.5 text-xs font-bold transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-(--terminal-accent) ${
              tab === "open"
                ? "bg-[color-mix(in_oklch,var(--terminal-accent)_16%,transparent)] text-(--terminal-accent)"
                : "hover:text-muted-foreground text-(--terminal-subtle)"
            }`}
          >
            Open
            <span
              aria-hidden="true"
              className="relative flex size-1.5 items-center justify-center"
            >
              {positions.length > 0 ? (
                <span className="absolute size-[18px] animate-ping rounded-full bg-(--terminal-accent) opacity-40 motion-reduce:hidden" />
              ) : null}
              <span className="relative z-10 size-1.5 rounded-full bg-(--terminal-accent)" />
            </span>
          </button>
          <button
            type="button"
            role="tab"
            id={closedTabId}
            aria-controls={closedPanelId}
            aria-selected={tab === "closed"}
            tabIndex={tab === "closed" ? 0 : -1}
            onClick={() => setTab("closed")}
            className={`flex items-center justify-center gap-1 rounded-md px-1.5 py-0.5 text-xs font-bold transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-(--terminal-accent) ${
              tab === "closed"
                ? "bg-[color-mix(in_oklch,var(--terminal-accent)_16%,transparent)] text-(--terminal-accent)"
                : "hover:text-muted-foreground text-(--terminal-subtle)"
            }`}
          >
            Closed
          </button>
        </div>
      </div>

      <div
        role="tabpanel"
        id={openPanelId}
        aria-labelledby={openTabId}
        tabIndex={0}
        hidden={tab !== "open"}
        className="focus-visible:outline-2 focus-visible:outline-(--terminal-accent) focus-visible:outline-solid"
      >
        {tab === "open" ? (
          <div className="contents">
            {positions.length === 0 ? (
              <div className="flex min-h-15 items-center justify-center text-center text-sm text-(--terminal-subtle)">
                No open positions
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="min-w-full text-left text-sm">
                  <thead className="text-xs text-(--terminal-subtle)">
                    <tr className="border-border/60 border-b">
                      <th className="px-2 py-1.5 font-medium">Token</th>
                      <th className="px-2 py-1.5 font-medium">Side</th>
                      <th className="px-2 py-1.5 font-medium">Size</th>
                      <th className="px-2 py-1.5 font-medium">Entry</th>
                      <th className="px-2 py-1.5 font-medium">Mark</th>
                      <th className="px-2 py-1.5 font-medium">PnL</th>
                      <th className="px-2 py-1.5 font-medium">Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    <AnimatePresence>
                      {positions.map((position) => {
                        const mark = prices[position.tokenId] ?? position.entry;
                        const delta =
                          position.side === "buy"
                            ? mark - position.entry
                            : position.entry - mark;
                        const pnl = delta * position.amount;
                        const basis = position.entry * position.amount;
                        const pct = basis > 0 ? (pnl / basis) * 100 : 0;
                        const sideCls =
                          position.side === "buy"
                            ? "text-(--terminal-long)"
                            : "text-(--terminal-short)";
                        const closing =
                          pendingCloseIds?.has(position.id) ?? false;
                        return (
                          <motion.tr
                            key={position.id}
                            initial={{ opacity: 0, y: 8 }}
                            animate={{ opacity: 1, y: 0 }}
                            exit={{ opacity: 0, pointerEvents: "none" }}
                            transition={{
                              duration: 0.2,
                              ease: [0.23, 1, 0.32, 1],
                            }}
                            className="hover:bg-card transition-colors duration-150"
                          >
                            <td className="text-foreground px-2 py-2 font-medium">
                              {position.symbol}
                            </td>
                            <td
                              className={`px-2 py-2 text-xs font-medium uppercase ${sideCls}`}
                            >
                              {position.side}
                            </td>
                            <td className="text-foreground px-2 py-2 tabular-nums">
                              {formatAmount(position.amount)}
                            </td>
                            <td className="text-foreground px-2 py-2 tabular-nums">
                              {formatUsd(position.entry)}
                            </td>
                            <td className="text-foreground px-2 py-2 tabular-nums">
                              {formatUsd(mark)}
                            </td>
                            <td className="px-2 py-2">
                              <Pnl value={pnl} pct={pct} />
                            </td>
                            <td className="px-2 py-2">
                              <button
                                type="button"
                                disabled={closing}
                                aria-label={`${closing ? "Closing" : "Close"} ${position.symbol} ${position.side} position`}
                                onClick={() => onClose(position.id)}
                                className="border-muted text-muted-foreground hover:bg-muted hover:text-foreground h-6 rounded-md border px-1.5 text-xs font-bold transition-[color,background-color,scale] duration-150 focus-visible:outline-2 focus-visible:outline-(--terminal-accent) active:scale-[0.97] disabled:cursor-not-allowed disabled:opacity-60"
                              >
                                {closing ? "Closing..." : "Close"}
                              </button>
                            </td>
                          </motion.tr>
                        );
                      })}
                    </AnimatePresence>
                  </tbody>
                </table>
              </div>
            )}
          </div>
        ) : null}
      </div>
      <div
        role="tabpanel"
        id={closedPanelId}
        aria-labelledby={closedTabId}
        tabIndex={0}
        hidden={tab !== "closed"}
        className="focus-visible:outline-2 focus-visible:outline-(--terminal-accent) focus-visible:outline-solid"
      >
        {tab === "closed" ? (
          <div className="contents">
            {closed.length === 0 ? (
              <div className="flex min-h-15 items-center justify-center text-center text-sm text-(--terminal-subtle)">
                No closed positions
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="min-w-full text-left text-sm">
                  <thead className="text-xs text-(--terminal-subtle)">
                    <tr className="border-border/60 border-b">
                      <th className="px-2 py-1.5 font-medium">Token</th>
                      <th className="px-2 py-1.5 font-medium">Side</th>
                      <th className="px-2 py-1.5 font-medium">Entry</th>
                      <th className="px-2 py-1.5 font-medium">Exit</th>
                      <th className="px-2 py-1.5 font-medium">Realised PnL</th>
                    </tr>
                  </thead>
                  <tbody>
                    {closed.map((position) => {
                      const sideCls =
                        position.side === "buy"
                          ? "text-(--terminal-long)"
                          : "text-(--terminal-short)";
                      const pnlCls =
                        position.realisedPnl >= 0
                          ? "text-(--terminal-long)"
                          : "text-(--terminal-short)";
                      return (
                        <tr
                          key={position.id}
                          className="hover:bg-card transition-colors duration-150"
                        >
                          <td className="text-foreground px-2 py-2 font-medium">
                            {position.symbol}
                          </td>
                          <td
                            className={`px-2 py-2 text-xs font-medium uppercase ${sideCls}`}
                          >
                            {position.side}
                          </td>
                          <td className="text-foreground px-2 py-2 tabular-nums">
                            {formatUsd(position.entry)}
                          </td>
                          <td className="text-foreground px-2 py-2 tabular-nums">
                            {formatUsd(position.exit)}
                          </td>
                          <td className={`px-2 py-2 tabular-nums ${pnlCls}`}>
                            {formatUsd(position.realisedPnl)}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        ) : null}
      </div>
    </section>
  );
}
