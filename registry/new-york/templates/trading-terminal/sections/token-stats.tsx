"use client";

import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { CircleCheck, Copy, Globe } from "lucide-react";
import {
  snapshotYear,
  type Token,
  type TokenDetail,
  type TimeframeStat,
} from "../data";
import {
  SampleTag,
  XLogo,
  formatCompact,
  formatCount,
  formatNumber,
  onTablistKeyDown,
} from "../primitives";

interface TokenStatsProps {
  token: Token;
  detail: TokenDetail;
}

function SplitRow({
  left,
  right,
  leftLabel,
  rightLabel,
}: {
  left: number;
  right: number;
  leftLabel: ReactNode;
  rightLabel: ReactNode;
}) {
  const total = left + right;
  const leftPct = total > 0 ? (left / total) * 100 : 50;
  return (
    <div className="flex flex-col gap-1">
      <div className="flex items-center justify-between text-sm tabular-nums">
        <span>{leftLabel}</span>
        <span>{rightLabel}</span>
      </div>
      <div className="flex h-1.5 gap-1">
        <div
          className="rounded-[1.5px] bg-(--terminal-long) transition-[width] duration-150 ease-out"
          style={{ width: `${leftPct}%` }}
        />
        <div className="flex-1 rounded-[1.5px] bg-(--terminal-short)" />
      </div>
    </div>
  );
}

function CountLabel({ count, word }: { count: string; word: string }) {
  return (
    <>
      <span className="text-foreground font-medium">{count}</span>{" "}
      <span className="text-muted-foreground">{word}</span>
    </>
  );
}

function DetailRow({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) {
  return (
    <div className="flex items-center gap-2 py-1">
      <dt className="text-muted-foreground after:border-border flex min-w-0 flex-1 items-center gap-2 text-xs whitespace-nowrap after:min-w-4 after:flex-1 after:-translate-y-px after:border-b after:border-dashed">
        {label}
      </dt>
      <dd className="text-foreground flex shrink-0 items-center gap-1 text-xs whitespace-nowrap">
        {children}
      </dd>
    </div>
  );
}

export function TokenStats({ token, detail }: TokenStatsProps) {
  const [tfLabel, setTfLabel] = useState<TimeframeStat["label"]>("1D");
  const [aboutExpanded, setAboutExpanded] = useState(false);
  const [detailsOpen, setDetailsOpen] = useState(false);
  // What was copied, so a late clipboard write can't confirm another token.
  const [copy, setCopy] = useState<{ id: string; address: string } | null>(
    null,
  );
  const copied = copy?.id === token.id && copy.address === token.contract;
  const [copyFailed, setCopyFailed] = useState<{
    id: string;
    address: string;
  } | null>(null);
  const copyFailedActive =
    copyFailed?.id === token.id && copyFailed.address === token.contract;
  const [prevTokenId, setPrevTokenId] = useState(token.id);
  const copyTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const copyAttempt = useRef(0);
  const currentToken = useRef({ id: token.id, address: token.contract });
  useEffect(() => {
    currentToken.current = { id: token.id, address: token.contract };
  }, [token.id, token.contract]);
  const detailsId = useId();
  const timeframeId = useId();
  const metricsId = `${timeframeId}-metrics`;
  const tf =
    detail.stats.find((stat) => stat.label === tfLabel) ?? detail.stats[3];

  if (prevTokenId !== token.id) {
    setPrevTokenId(token.id);
    setAboutExpanded(false);
    setDetailsOpen(false);
  }

  useEffect(
    () => () => {
      if (copyTimer.current) clearTimeout(copyTimer.current);
    },
    [],
  );

  const copyContract = async () => {
    const { id, contract: address } = token;
    if (!address) return;
    const attempt = ++copyAttempt.current;
    try {
      await navigator.clipboard.writeText(address);
    } catch {
      if (
        copyAttempt.current === attempt &&
        currentToken.current.id === id &&
        currentToken.current.address === address
      )
        setCopyFailed({ id, address });
      return;
    }
    if (
      copyAttempt.current !== attempt ||
      currentToken.current.id !== id ||
      currentToken.current.address !== address
    )
      return;
    setCopyFailed(null);
    setCopy({ id, address });
    if (copyTimer.current) clearTimeout(copyTimer.current);
    copyTimer.current = setTimeout(() => setCopy(null), 1500);
  };

  const years = snapshotYear - token.launched;
  const created =
    years <= 0 ? "This year" : `${years} year${years === 1 ? "" : "s"} ago`;

  return (
    <section
      aria-label={`About ${token.symbol}`}
      className="border-border relative mb-4 rounded-xl border p-2 pb-4"
    >
      <div className="flex flex-col gap-3">
        <div className="flex flex-col gap-1 px-1">
          <h2 className="text-foreground truncate">About {token.symbol}</h2>
          <div className="flex items-baseline gap-0">
            <p
              className={`text-muted-foreground min-w-0 text-xs leading-tight ${
                aboutExpanded ? "" : "truncate"
              }`}
            >
              {token.about}
            </p>
            <button
              type="button"
              aria-expanded={aboutExpanded}
              onClick={() => setAboutExpanded((value) => !value)}
              className="hover:text-muted-foreground ml-1 shrink-0 text-xs leading-tight font-bold text-(--terminal-subtle) transition-colors focus-visible:outline-2 focus-visible:outline-(--terminal-accent)"
            >
              {aboutExpanded ? "Read less" : "Read more"}
            </button>
          </div>
        </div>

        <p className="text-muted-foreground flex items-center justify-between px-1 text-xs">
          Buy and sell activity
          <SampleTag />
        </p>
        <div
          className="flex gap-1.5"
          role="tablist"
          aria-label="Timeframe"
          onKeyDown={onTablistKeyDown}
        >
          {detail.stats.map((stat) => {
            const up = stat.change >= 0;
            const active = stat.label === tfLabel;
            const change = Math.abs(stat.change).toFixed(2);
            return (
              <button
                key={stat.label}
                type="button"
                role="tab"
                id={`${timeframeId}-${stat.label}`}
                aria-controls={metricsId}
                aria-selected={active}
                tabIndex={active ? 0 : -1}
                onClick={() => setTfLabel(stat.label)}
                className={[
                  "flex flex-1 flex-col items-center rounded-md border py-1.5 transition-colors focus-visible:outline-2 focus-visible:outline-(--terminal-accent)",
                  active
                    ? "bg-border border-transparent"
                    : "border-muted hover:bg-border",
                ].join(" ")}
              >
                <span className="text-muted-foreground text-xs">
                  {stat.label}
                </span>
                <span
                  className={`flex items-center gap-[3px] leading-4 tabular-nums ${
                    up ? "text-(--terminal-long)" : "text-(--terminal-short)"
                  }`}
                >
                  <span className="sr-only">{up ? "up" : "down"} </span>
                  <span aria-hidden="true" className="text-[6px] font-normal">
                    {up ? "▲" : "▼"}
                  </span>
                  <span className="text-xs font-medium">{change}%</span>
                </span>
              </button>
            );
          })}
        </div>

        <div
          role="tabpanel"
          id={metricsId}
          aria-labelledby={`${timeframeId}-${tf.label}`}
          tabIndex={0}
          className="flex flex-col gap-3 px-2 focus-visible:outline-2 focus-visible:outline-(--terminal-accent) focus-visible:outline-solid"
        >
          <SplitRow
            left={tf.buys}
            right={tf.sells}
            leftLabel={<CountLabel count={formatNumber(tf.buys)} word="buys" />}
            rightLabel={
              <CountLabel count={formatNumber(tf.sells)} word="sells" />
            }
          />
          <SplitRow
            left={tf.buyVolume}
            right={tf.sellVolume}
            leftLabel={
              <CountLabel count={formatCompact(tf.buyVolume)} word="vol." />
            }
            rightLabel={
              <CountLabel count={formatCompact(tf.sellVolume)} word="vol." />
            }
          />
          <SplitRow
            left={tf.buyers}
            right={tf.sellers}
            leftLabel={
              <CountLabel count={formatNumber(tf.buyers)} word="buyers" />
            }
            rightLabel={
              <CountLabel count={formatNumber(tf.sellers)} word="sellers" />
            }
          />
        </div>

        <div className="flex flex-wrap gap-2 px-2">
          <a
            href={token.website}
            target="_blank"
            rel="noreferrer"
            className="bg-card flex items-center gap-1 rounded-lg p-1.5 text-xs transition-opacity hover:opacity-80 focus-visible:outline-2 focus-visible:outline-(--terminal-accent)"
          >
            <Globe className="size-4" aria-hidden="true" />
            Website
          </a>
          <a
            href={`https://x.com/${token.twitter}`}
            target="_blank"
            rel="noreferrer"
            className="bg-card flex items-center gap-1 rounded-lg p-1.5 text-xs transition-opacity hover:opacity-80 focus-visible:outline-2 focus-visible:outline-(--terminal-accent)"
          >
            <XLogo />
            X/Twitter
          </a>
          <a
            href={`https://x.com/search?q=%24${token.symbol}`}
            target="_blank"
            rel="noreferrer"
            aria-label="Search on X"
            className="bg-card flex items-center gap-1 rounded-lg p-1.5 text-xs transition-opacity hover:opacity-80 focus-visible:outline-2 focus-visible:outline-(--terminal-accent)"
          >
            Search on
            <XLogo className="size-3 fill-current" />
          </a>
        </div>

        <button
          type="button"
          aria-expanded={detailsOpen}
          aria-controls={detailsId}
          onClick={() => setDetailsOpen((value) => !value)}
          className="bg-muted text-muted-foreground hover:text-foreground absolute bottom-0 left-1/2 z-10 flex -translate-x-1/2 translate-y-1/2 items-center gap-1 rounded-md px-2 py-1 text-xs font-bold transition-colors focus-visible:outline-2 focus-visible:outline-(--terminal-accent)"
        >
          {detailsOpen ? "View less" : "View more"}
        </button>

        <div
          id={detailsId}
          className="grid px-2 transition-[grid-template-rows] duration-200 ease-out motion-reduce:transition-none"
          style={{ gridTemplateRows: detailsOpen ? "1fr" : "0fr" }}
        >
          <div className="overflow-hidden" inert={!detailsOpen}>
            <dl className="flex flex-col gap-1 pt-1">
              <DetailRow label="Supply">{formatCount(token.supply)}</DetailRow>
              <DetailRow label="Network">{token.network}</DetailRow>
              <DetailRow label="Created">{created}</DetailRow>
              {token.contract && (
                <DetailRow label="Contract address">
                  <button
                    type="button"
                    onClick={copyContract}
                    aria-label="Copy contract address"
                    className="flex shrink-0 items-center gap-1 transition-opacity hover:opacity-80 focus-visible:outline-2 focus-visible:outline-(--terminal-accent)"
                  >
                    {`${token.contract.slice(0, 6)}...${token.contract.slice(
                      -6,
                    )}`}
                    <span
                      className="relative flex size-4 shrink-0 items-center justify-center"
                      aria-hidden="true"
                    >
                      <Copy
                        className={`absolute size-full text-(--terminal-subtle) transition-all duration-200 motion-reduce:transition-none ${
                          copied
                            ? "scale-0 rotate-90 opacity-0"
                            : "scale-100 rotate-0 opacity-100"
                        }`}
                      />
                      <CircleCheck
                        className={`absolute size-full text-(--terminal-long) transition-all duration-200 motion-reduce:transition-none ${
                          copied
                            ? "scale-100 rotate-0 opacity-100"
                            : "scale-0 -rotate-90 opacity-0"
                        }`}
                      />
                    </span>
                  </button>
                </DetailRow>
              )}
            </dl>
            {copyFailedActive && token.contract ? (
              <p role="alert" className="text-muted-foreground pt-1 text-xs">
                Couldn&apos;t copy. Select the address to copy it:{" "}
                <span className="text-foreground break-all select-all">
                  {token.contract}
                </span>
              </p>
            ) : null}
          </div>
        </div>
      </div>
    </section>
  );
}
