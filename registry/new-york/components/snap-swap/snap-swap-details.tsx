"use client";

import { AnimatePresence, motion } from "motion/react";
import { Fragment } from "react";

import { PuzzleTab, Skeleton, TokenLogo } from "./snap-swap-parts";
import {
  compactNumber,
  formatAmount,
  PIECE,
  SPRING,
  type SnapSwapHop,
  type SnapSwapToken,
} from "./snap-swap-utils";

type RouteGroup = { from: string; to: string; hops: SnapSwapHop[] };

export function DetailsBlock({
  tokens,
  pay,
  receive,
  hops,
  routeGroups,
  sequential,
  split,
  rate,
  minReceived,
  outDecimals,
  priceImpact,
  hasAmount,
  quoteFresh,
  quoteLoading,
  awaitingLive,
  hasQuote,
  quoteSource,
  loading,
}: {
  tokens: SnapSwapToken[];
  pay: SnapSwapToken;
  receive: SnapSwapToken;
  hops: SnapSwapHop[];
  routeGroups: RouteGroup[];
  sequential: boolean;
  split: boolean;
  rate: number;
  minReceived: number;
  outDecimals: number;
  priceImpact: number;
  hasAmount: boolean;
  quoteFresh: boolean;
  quoteLoading: boolean;
  awaitingLive: boolean;
  hasQuote: boolean;
  quoteSource?: string;
  loading: boolean;
}) {
  const renderLogo = (symbol: string) => {
    const t = tokens.find((x) => x.symbol === symbol);
    if (t) {
      return (
        <TokenLogo
          token={t}
          className="size-5 shrink-0 ring-2 ring-[var(--ss-details)]"
        />
      );
    }
    return (
      <span className="grid size-5 shrink-0 place-items-center rounded-full bg-neutral-950/10 text-[9px] font-semibold text-neutral-950">
        {symbol.slice(0, 4)}
      </span>
    );
  };

  const renderPill = (g: RouteGroup) => {
    const text = g.hops
      .map((h) => (h.share === 100 ? h.venue : `${h.venue} ${h.share}%`))
      .join(" · ");
    return (
      <span
        title={text}
        className="max-w-[104px] truncate rounded-full bg-neutral-950/10 px-2 py-0.5 text-[12px] font-medium"
      >
        {text}
      </span>
    );
  };

  const connector = <span className="h-px min-w-1 flex-1 bg-neutral-950/25" />;

  const routeRow = (() => {
    // Parallel branches: one row per leg, each with its own ends.
    if (!sequential) {
      const shown = routeGroups.slice(0, 3);
      return (
        <>
          {shown.map((g, i) => (
            <div key={i} className="flex min-w-0 items-center gap-1">
              {renderLogo(g.from)}
              {connector}
              {renderPill(g)}
              {connector}
              {renderLogo(g.to)}
            </div>
          ))}
          {routeGroups.length > shown.length && (
            <p className="text-[12px] font-medium opacity-80">
              +{routeGroups.length - shown.length} more legs
            </p>
          )}
        </>
      );
    }

    const elements: React.ReactNode[] = [];
    if (routeGroups.length === 0) {
      elements.push(renderLogo(pay.symbol));
      elements.push(connector);
      elements.push(renderLogo(receive.symbol));
    } else if (routeGroups.length > 3) {
      const first = routeGroups[0];
      const last = routeGroups[routeGroups.length - 1];
      elements.push(renderLogo(first.from), connector);
      elements.push(renderPill(first), connector);
      elements.push(renderLogo(first.to), connector);
      elements.push(
        <span className="rounded-full bg-neutral-950/10 px-2 py-0.5 text-[12px] font-medium">
          +{routeGroups.length - 2}
        </span>,
        connector,
      );
      elements.push(renderPill(last), connector);
      elements.push(renderLogo(last.to));
    } else {
      elements.push(renderLogo(routeGroups[0].from));
      routeGroups.forEach((g) => {
        elements.push(connector, renderPill(g), connector);
        elements.push(renderLogo(g.to));
      });
    }
    return (
      <div className="flex min-w-0 items-center gap-1">
        {elements.map((el, i) => (
          <Fragment key={i}>{el}</Fragment>
        ))}
      </div>
    );
  })();

  return (
    <motion.div
      variants={PIECE}
      className="relative z-10 rounded-[14px] p-4 pt-5 text-neutral-950 dark:brightness-[0.88]"
      style={{ backgroundColor: "var(--ss-details)" }}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="text-[13px] font-medium opacity-85">
          Route &amp; details
        </span>
        <Skeleton loading={loading}>
          {quoteFresh ? (
            <span className="flex items-center gap-1 rounded-full bg-neutral-950 px-2 py-0.5 text-[11px] font-medium text-white">
              <span className="size-1.5 rounded-full bg-emerald-400 motion-safe:animate-pulse" />
              {quoteSource ? `Live · ${quoteSource}` : "Live"}
            </span>
          ) : hasQuote && (quoteLoading || awaitingLive) ? (
            <span className="rounded-full bg-neutral-950/10 px-2 py-0.5 text-[11px] font-medium">
              Updating…
            </span>
          ) : (
            <span
              title="Local estimate, not a live quote"
              className="rounded-full bg-neutral-950/10 px-2 py-0.5 text-[11px] font-medium"
            >
              Estimate
            </span>
          )}
        </Skeleton>
      </div>
      <Skeleton loading={loading} block>
        <AnimatePresence mode="popLayout" initial={false}>
          <motion.div
            key={hops.map((h) => `${h.from}-${h.to}-${h.venue}`).join(",")}
            initial={{ opacity: 0, y: 4, filter: "blur(2px)" }}
            animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
            exit={{ opacity: 0, y: -4, filter: "blur(2px)" }}
            transition={SPRING}
            className="mt-3 flex min-w-0 flex-col gap-1.5"
          >
            {routeRow}
            <span className="sr-only">
              {hops.length === 0
                ? quoteFresh
                  ? "Route details unavailable"
                  : "Loading route"
                : `${quoteFresh ? "Live route" : "Estimated route"}: ${hops
                    .map((h) =>
                      h.share === 100
                        ? `${h.from} to ${h.to} through ${h.venue}`
                        : `${h.from} to ${h.to} through ${h.venue} ${h.share}%`,
                    )
                    .join(", ")}`}
            </span>
          </motion.div>
        </AnimatePresence>
      </Skeleton>
      <p className="mt-2 text-[13px] font-medium tabular-nums opacity-85">
        <Skeleton loading={loading}>
          1 {pay.symbol} = {compactNumber(rate) ?? formatAmount(rate, 6)}{" "}
          {receive.symbol}
        </Skeleton>
      </p>
      {/* Stats only mean something once there is an amount. */}
      <AnimatePresence initial={false}>
        {hasAmount && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={SPRING}
            className="overflow-hidden"
          >
            <div className="grid grid-cols-3 gap-2 pt-3">
              <div className="min-w-0">
                <p className="text-[12px] opacity-80">Price impact</p>
                <p className="truncate text-[22px] leading-none font-semibold tabular-nums">
                  <Skeleton loading={loading}>
                    {priceImpact > 0 && priceImpact < 0.01
                      ? "<0.01%"
                      : `${priceImpact.toFixed(2)}%`}
                  </Skeleton>
                </p>
              </div>
              <div className="min-w-0">
                <p className="text-[12px] opacity-80">
                  {split ? "Route" : "Hops"}
                </p>
                <p className="truncate text-[22px] leading-none font-semibold tabular-nums">
                  <Skeleton loading={loading}>
                    {routeGroups.length === 0
                      ? "–"
                      : split
                        ? "Split"
                        : routeGroups.length === 1
                          ? "Direct"
                          : `${routeGroups.length} hops`}
                  </Skeleton>
                </p>
              </div>
              <div className="min-w-0">
                <p className="text-[12px] opacity-80">Min received</p>
                <p className="truncate text-[22px] leading-none font-semibold tabular-nums">
                  <Skeleton loading={loading}>
                    {compactNumber(minReceived, true) ??
                      formatAmount(minReceived, outDecimals, true)}
                  </Skeleton>
                </p>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
      <PuzzleTab color="var(--ss-details)" at="38%" size={70} />
    </motion.div>
  );
}
