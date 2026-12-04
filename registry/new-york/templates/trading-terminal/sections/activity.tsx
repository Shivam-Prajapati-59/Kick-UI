"use client";

import { Fragment, useId, useState } from "react";
import { onTablistKeyDown, SampleTag } from "../primitives";
import { Clock, Heart, Square, SquareCheck } from "lucide-react";
import type { Token, TokenDetail } from "../data";
import {
  Empty,
  TokenAvatar,
  formatAmount,
  formatCompact,
  formatCount,
  formatUsd,
  personAvatar,
} from "../primitives";

interface ActivityProps {
  token: Token;
  price: number;
  detail: TokenDetail;
}

type ActivityTab = "holders" | "swaps" | "thesis";

const focusRing =
  "focus-visible:outline-2 focus-visible:outline-(--terminal-accent)";

// Rows carry the column template through container-query variants: a compact
// single-line layout under 400px, the full grid from 400px, and a sticky
// trader column from 900px.
const rowShell =
  "group grid min-w-full grid-cols-[1fr_auto] items-center gap-x-6 gap-y-2 py-2 transition-colors duration-150 hover:bg-card @[400px]:w-max @[900px]:w-auto";

const holdersGrid =
  "@[400px]:grid-cols-[12rem_7.5rem_6.25rem_5.5rem_20rem] @[900px]:grid-cols-[minmax(0,220px)_7.5rem_6.25rem_5.5rem_minmax(0,1fr)]";

const swapsGrid =
  "@[400px]:grid-cols-[12rem_5rem_8rem_7rem_4rem] @[900px]:grid-cols-[minmax(0,220px)_5rem_8rem_7rem_minmax(0,1fr)]";

const headerShell =
  "text-(--terminal-subtle) bg-background sticky top-0 z-[5] hidden min-w-full items-center gap-6 border-b border-border/60 py-1.5 text-xs select-none @[400px]:grid @[400px]:w-max @[900px]:w-auto";

const traderCell =
  "sticky left-0 z-[1] -my-2 flex items-center gap-3 overflow-hidden bg-background py-2 pl-3 pr-4 transition-colors duration-150 group-hover:bg-card @[900px]:static";

export function Activity({ token, price, detail }: ActivityProps) {
  const [tab, setTab] = useState<ActivityTab>("holders");
  const [thesisOnly, setThesisOnly] = useState(false);
  const [liked, setLiked] = useState<Record<string, boolean>>({});
  const id = useId();
  const panelId = `${id}-panel`;

  const holders = thesisOnly
    ? detail.holders.filter((holder) => holder.thesis)
    : detail.holders;

  const tabs: { id: ActivityTab; label: string; count?: string }[] = [
    { id: "holders", label: "Holders", count: formatCount(token.holders) },
    { id: "swaps", label: "Swaps" },
    { id: "thesis", label: "Thesis", count: String(detail.theses.length) },
  ];

  return (
    <section
      aria-label="Activity"
      className="border-border bg-background flex min-h-0 flex-col overflow-hidden rounded-lg border lg:flex-1"
    >
      <div className="bg-card flex h-10 shrink-0 items-center justify-between rounded-t-lg px-2 pl-3">
        <div
          role="tablist"
          aria-label="Activity"
          className="flex min-w-0 [scrollbar-width:none] items-center gap-3 overflow-x-auto text-sm"
          onKeyDown={onTablistKeyDown}
        >
          {tabs.map(({ id: tabId, label, count }, index) => {
            const active = tab === tabId;
            return (
              <Fragment key={tabId}>
                {index > 0 ? (
                  <span
                    aria-hidden="true"
                    className="bg-border h-4 w-px shrink-0"
                  />
                ) : null}
                <button
                  type="button"
                  role="tab"
                  id={`${id}-${tabId}`}
                  aria-controls={panelId}
                  aria-selected={active}
                  tabIndex={active ? 0 : -1}
                  onClick={() => setTab(tabId)}
                  className={`hover:text-muted-foreground whitespace-nowrap transition-colors duration-150 ${focusRing} ${
                    active ? "text-foreground" : "text-(--terminal-subtle)"
                  }`}
                >
                  {label}
                  {count ? <span> ({count})</span> : null}
                </button>
              </Fragment>
            );
          })}
        </div>
        <SampleTag className="mr-auto ml-2" />
        {tab === "holders" ? (
          <button
            type="button"
            role="checkbox"
            aria-checked={thesisOnly}
            onClick={() => setThesisOnly((current) => !current)}
            className={`flex shrink-0 items-center gap-1 rounded-md p-1 hover:opacity-80 ${focusRing}`}
          >
            {thesisOnly ? (
              <SquareCheck
                aria-hidden="true"
                className="size-4 shrink-0 text-(--terminal-accent)"
              />
            ) : (
              <Square
                aria-hidden="true"
                className="size-4 shrink-0 text-(--terminal-subtle)"
              />
            )}
            <span className="text-muted-foreground text-xs whitespace-nowrap">
              Thesis only
            </span>
          </button>
        ) : null}
      </div>

      <div className="@container relative flex min-h-0 flex-1 flex-col">
        {/* Columns scroll sideways below 900px; the fade hints at more. */}
        <div
          aria-hidden="true"
          className="from-background/80 pointer-events-none absolute inset-y-0 right-0 z-10 hidden w-4 bg-linear-to-l to-transparent @[400px]:block @[900px]:hidden"
        />
        <div
          role="tabpanel"
          id={panelId}
          aria-labelledby={`${id}-${tab}`}
          tabIndex={0}
          className="min-h-0 flex-1 [scrollbar-width:none] overflow-auto overscroll-x-none focus-visible:outline-2 focus-visible:outline-(--terminal-accent) focus-visible:outline-solid"
        >
          {tab === "holders" ? (
            holders.length === 0 ? (
              <div className="p-2">
                <Empty>No holders match this filter</Empty>
              </div>
            ) : (
              <div role="list" aria-label="Holders" className="min-w-full">
                <div
                  aria-hidden="true"
                  className={`${headerShell} ${holdersGrid}`}
                >
                  <span className="bg-background sticky left-0 z-[1] pr-4 pl-3 @[900px]:static">
                    Trader
                  </span>
                  <span>Position</span>
                  <span>PnL</span>
                  <span>Avg. entry</span>
                  <span className="pr-3">Thesis</span>
                </div>
                {holders.map((holder) => {
                  const valueUsd = holder.amount * price;
                  const pnlUsd = (price - holder.avgEntry) * holder.amount;
                  const pnlPct =
                    holder.avgEntry > 0
                      ? (pnlUsd / (holder.avgEntry * holder.amount)) * 100
                      : 0;
                  const pnlCls =
                    pnlUsd >= 0
                      ? "text-(--terminal-long)"
                      : "text-(--terminal-short)";
                  const isLiked = liked[holder.id] ?? false;
                  const thesis = holder.thesis;
                  const likes = thesis ? thesis.likes + (isLiked ? 1 : 0) : 0;
                  return (
                    <div
                      key={holder.id}
                      role="listitem"
                      className={`${rowShell} ${holdersGrid}`}
                    >
                      <div className={traderCell}>
                        <TokenAvatar
                          symbol={holder.name}
                          hue={holder.hue}
                          size={32}
                          src={personAvatar(holder.name)}
                        />
                        <div className="flex min-w-0 flex-col items-start gap-0.5">
                          <span className="truncate text-sm leading-5">
                            {holder.name}
                          </span>
                          <span className="flex items-center gap-1">
                            <Clock
                              aria-hidden="true"
                              className="size-3 text-(--terminal-subtle)"
                            />
                            <span className="text-muted-foreground text-xs leading-4 font-normal">
                              {holder.holdTime}
                            </span>
                          </span>
                        </div>
                      </div>
                      <div className="hidden min-w-0 flex-col items-start gap-0.5 tabular-nums @[400px]:flex">
                        <span className="text-sm leading-5">
                          {formatUsd(valueUsd)}
                        </span>
                        <span className="text-muted-foreground truncate text-xs leading-4 font-normal">
                          {formatAmount(holder.amount)} {token.symbol}
                        </span>
                      </div>
                      <div
                        className={`hidden flex-col items-start justify-center gap-0.5 tabular-nums @[400px]:flex ${pnlCls}`}
                      >
                        <span className="flex items-center gap-0.5 text-sm leading-5 font-medium">
                          {pnlUsd >= 0 ? "+" : "-"}
                          {formatUsd(Math.abs(pnlUsd))}
                        </span>
                        <span className="flex items-center gap-[3px] text-xs leading-4 font-medium">
                          <span
                            aria-hidden="true"
                            className="text-[6px] font-normal"
                          >
                            {pnlUsd >= 0 ? "▲" : "▼"}
                          </span>
                          <span className="text-muted-foreground">
                            {Math.abs(pnlPct).toFixed(2)}%
                          </span>
                        </span>
                      </div>
                      <div className="flex flex-col items-end gap-px pr-3 tabular-nums @[400px]:hidden">
                        <span className="text-sm leading-5">
                          {formatUsd(valueUsd)}
                        </span>
                        <span
                          className={`flex items-center gap-[3px] text-xs ${pnlCls}`}
                        >
                          <span
                            aria-hidden="true"
                            className="text-[6px] font-normal"
                          >
                            {pnlUsd >= 0 ? "▲" : "▼"}
                          </span>
                          <span className="sr-only">
                            {pnlUsd >= 0 ? "Gain" : "Loss"}
                          </span>
                          {Math.abs(pnlPct).toFixed(2)}%
                        </span>
                      </div>
                      <div className="hidden flex-col items-start gap-0.5 @[400px]:flex">
                        <span className="text-sm leading-5 tabular-nums">
                          {formatUsd(holder.avgEntry)}
                        </span>
                        <span className="text-muted-foreground text-xs leading-4 font-normal">
                          {formatCompact(holder.entryMarketCap)}{" "}
                          <span className="text-(--terminal-subtle)">MC</span>
                        </span>
                      </div>
                      <div className="hidden items-center gap-4 pr-3 @[400px]:flex">
                        {thesis ? (
                          <>
                            <button
                              type="button"
                              aria-pressed={isLiked}
                              aria-label={`Like thesis by ${holder.name}`}
                              onClick={() =>
                                setLiked((current) => ({
                                  ...current,
                                  [holder.id]: !isLiked,
                                }))
                              }
                              className={`hover:text-foreground flex w-13 shrink-0 items-center gap-1 text-xs text-(--terminal-subtle) tabular-nums transition-colors duration-150 ${focusRing}`}
                            >
                              <Heart
                                aria-hidden="true"
                                className={`size-3.5 ${isLiked ? "fill-current text-(--terminal-short)" : ""}`}
                              />
                              {likes}
                            </button>
                            <p className="text-foreground min-w-0 flex-1 text-sm leading-normal font-normal">
                              {thesis.text}
                            </p>
                          </>
                        ) : (
                          <span className="text-(--terminal-subtle)">—</span>
                        )}
                      </div>
                      {thesis ? (
                        <details className="col-span-full px-3 text-xs @[400px]:hidden">
                          <summary
                            className={`text-muted-foreground w-fit cursor-pointer ${focusRing}`}
                          >
                            Thesis
                            <span className="sr-only"> by {holder.name}</span>
                          </summary>
                          <div className="mt-1 flex items-start gap-3">
                            <button
                              type="button"
                              aria-pressed={isLiked}
                              aria-label={`Like thesis by ${holder.name}`}
                              onClick={() =>
                                setLiked((current) => ({
                                  ...current,
                                  [holder.id]: !isLiked,
                                }))
                              }
                              className={`hover:text-foreground flex w-13 shrink-0 items-center gap-1 text-xs text-(--terminal-subtle) tabular-nums transition-colors duration-150 ${focusRing}`}
                            >
                              <Heart
                                aria-hidden="true"
                                className={`size-3.5 ${isLiked ? "fill-current text-(--terminal-short)" : ""}`}
                              />
                              {likes}
                            </button>
                            <p className="text-foreground min-w-0 flex-1 text-sm leading-normal font-normal">
                              {thesis.text}
                            </p>
                          </div>
                        </details>
                      ) : null}
                    </div>
                  );
                })}
              </div>
            )
          ) : null}

          {tab === "swaps" ? (
            detail.swaps.length === 0 ? (
              <div className="p-2">
                <Empty>No swaps yet</Empty>
              </div>
            ) : (
              <div role="list" aria-label="Swaps" className="min-w-full">
                <div
                  aria-hidden="true"
                  className={`${headerShell} ${swapsGrid}`}
                >
                  <span className="bg-background sticky left-0 z-[1] pr-4 pl-3 @[900px]:static">
                    Trader
                  </span>
                  <span>Action</span>
                  <span>Amount</span>
                  <span>Price</span>
                  <span className="pr-3">Time</span>
                </div>
                {detail.swaps.map((swap) => {
                  const actionCls =
                    swap.side === "buy"
                      ? "text-(--terminal-long) bg-[color-mix(in_oklch,var(--terminal-long)_14%,transparent)]"
                      : "text-(--terminal-short) bg-[color-mix(in_oklch,var(--terminal-short)_14%,transparent)]";
                  const sideCls =
                    swap.side === "buy"
                      ? "text-(--terminal-long)"
                      : "text-(--terminal-short)";
                  return (
                    <div
                      key={swap.id}
                      role="listitem"
                      className={`${rowShell} ${swapsGrid}`}
                    >
                      <div className={traderCell}>
                        <TokenAvatar
                          symbol={swap.trader}
                          hue={swap.hue}
                          size={32}
                          src={personAvatar(swap.trader)}
                        />
                        <div className="flex min-w-0 flex-col">
                          <span className="truncate text-sm leading-5">
                            {swap.trader}
                          </span>
                          <span className="text-muted-foreground text-xs leading-4 font-normal tabular-nums @[400px]:hidden">
                            {formatAmount(swap.amount)} {token.symbol} ·{" "}
                            {swap.ago}
                          </span>
                        </div>
                      </div>
                      <div className="hidden @[400px]:block">
                        <span
                          className={`inline-flex rounded-md px-2 py-0.5 text-xs font-medium uppercase ${actionCls}`}
                        >
                          {swap.side}
                        </span>
                      </div>
                      <span className="hidden text-sm tabular-nums @[400px]:block">
                        {formatAmount(swap.amount)} {token.symbol}
                      </span>
                      <span className="hidden text-sm tabular-nums @[400px]:block">
                        {formatUsd(swap.price)}
                      </span>
                      <span className="text-muted-foreground hidden pr-3 text-xs tabular-nums @[400px]:block">
                        {swap.ago}
                      </span>
                      <div className="flex flex-col items-end gap-0.5 pr-3 tabular-nums @[400px]:hidden">
                        <span className="text-sm leading-5">
                          {formatUsd(swap.price)}
                        </span>
                        <span
                          className={`text-xs font-medium uppercase ${sideCls}`}
                        >
                          {swap.side}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )
          ) : null}

          {tab === "thesis" ? (
            detail.theses.length === 0 ? (
              <div className="p-2">
                <Empty>No thesis posts yet</Empty>
              </div>
            ) : (
              <div>
                {detail.theses.map((post) => {
                  const isLiked = liked[post.id] ?? false;
                  const likes = post.likes + (isLiked ? 1 : 0);
                  const sideCls =
                    post.side === "bull"
                      ? "text-(--terminal-long)"
                      : "text-(--terminal-short)";
                  return (
                    <article
                      key={post.id}
                      className="hover:bg-card flex items-start gap-3 px-3 py-3 transition-colors duration-150"
                    >
                      <TokenAvatar
                        symbol={post.author}
                        hue={post.hue}
                        size={32}
                        src={personAvatar(post.author)}
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-sm leading-5">
                            {post.author}
                          </span>
                          <span
                            className={`text-[11px] font-medium uppercase ${sideCls}`}
                          >
                            {post.side}
                          </span>
                          <span className="text-xs text-(--terminal-subtle)">
                            {post.ago}
                          </span>
                        </div>
                        <p className="text-foreground mt-1 text-sm leading-normal font-normal">
                          {post.text}
                        </p>
                        <button
                          type="button"
                          aria-pressed={isLiked}
                          aria-label={`Like ${post.author}'s thesis`}
                          onClick={() =>
                            setLiked((current) => ({
                              ...current,
                              [post.id]: !isLiked,
                            }))
                          }
                          className="hover:text-foreground mt-2 inline-flex items-center gap-1.5 text-xs text-(--terminal-subtle) transition-[scale,color,background-color,border-color] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] focus-visible:outline-2 focus-visible:outline-(--terminal-accent) active:scale-[0.97]"
                        >
                          <Heart
                            aria-hidden="true"
                            className={`size-3.5 ${isLiked ? "fill-current text-(--terminal-short)" : ""}`}
                          />
                          {likes}
                        </button>
                      </div>
                    </article>
                  );
                })}
              </div>
            )
          ) : null}
        </div>
      </div>
    </section>
  );
}
