"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { useReducedMotion } from "motion/react";
import { Check, Copy, Globe, Link, Search, Star } from "lucide-react";
import { snapshotYear, type Token } from "../data";
import {
  Change,
  TokenAvatar,
  XLogo,
  formatCompact,
  formatCount,
  formatUsd,
  SampleTag,
} from "../primitives";

const FLASH: Record<"up" | "down", string> = {
  up: "text-[var(--terminal-long)]",
  down: "text-[var(--terminal-short)]",
};

const ICON_BUTTON =
  "grid size-6 place-items-center rounded-md text-(--terminal-subtle) transition-colors hover:text-muted-foreground hover:bg-muted focus-visible:outline-2 focus-visible:outline-(--terminal-accent)";

const DIVIDER = "bg-border w-px shrink-0";

function Stat({
  label,
  sample,
  children,
}: {
  label: string;
  sample?: boolean;
  children: ReactNode;
}) {
  return (
    <div className="border-border bg-muted/30 min-w-[86px] shrink-0 rounded-md border px-2.5 py-1.5">
      <p className="text-muted-foreground flex items-center gap-1 text-[10px] tracking-[0.12em] whitespace-nowrap uppercase">
        {label}
        {sample ? <SampleTag /> : null}
      </p>
      <p className="mt-0.5 text-[11px] font-medium tabular-nums">{children}</p>
    </div>
  );
}

export function TokenHeader({
  token,
  price,
  watched,
  onToggleWatch,
}: {
  token: Token;
  price: number;
  watched?: boolean;
  onToggleWatch?: () => void;
}) {
  const [flash, setFlash] = useState<"up" | "down" | null>(null);
  const flashTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const prevPrice = useRef(price);
  const prevTokenId = useRef(token.id);
  const reduced = useReducedMotion();

  const [copiedLinkTokenId, setCopiedLinkTokenId] = useState<string | null>(
    null,
  );
  const linkCopied = copiedLinkTokenId === token.id;
  const [linkCopyFailure, setLinkCopyFailure] = useState<{
    id: string;
    url: string;
  } | null>(null);
  const linkCopyFailedUrl =
    linkCopyFailure?.id === token.id ? linkCopyFailure.url : null;
  const linkTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  // Held per token, so the check never carries over to another contract.
  const [copiedTokenId, setCopiedTokenId] = useState<string | null>(null);
  const contractCopied = copiedTokenId === token.id;
  const [copyFailedTokenId, setCopyFailedTokenId] = useState<string | null>(
    null,
  );
  const contractCopyFailed = copyFailedTokenId === token.id;
  const contractTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const linkAttempt = useRef(0);
  const contractAttempt = useRef(0);
  const currentToken = useRef({ id: token.id, contract: token.contract });
  useEffect(() => {
    currentToken.current = { id: token.id, contract: token.contract };
  }, [token.id, token.contract]);

  useEffect(() => {
    if (token.id !== prevTokenId.current) {
      prevTokenId.current = token.id;
      prevPrice.current = price;
      if (flashTimer.current) clearTimeout(flashTimer.current);
      setFlash(null);
      return;
    }
    if (reduced) {
      prevPrice.current = price;
      if (flashTimer.current) clearTimeout(flashTimer.current);
      // eslint-disable-next-line react-hooks/set-state-in-effect -- clear stale flash when motion is reduced
      setFlash((current) => (current ? null : current));
      return;
    }
    if (price === prevPrice.current) return;
    const direction = price > prevPrice.current ? "up" : "down";
    prevPrice.current = price;
    setFlash(direction);
    if (flashTimer.current) clearTimeout(flashTimer.current);
    flashTimer.current = setTimeout(() => setFlash(null), 400);
    return () => {
      if (flashTimer.current) clearTimeout(flashTimer.current);
    };
  }, [price, reduced, token.id]);

  useEffect(
    () => () => {
      if (flashTimer.current) clearTimeout(flashTimer.current);
      if (linkTimer.current) clearTimeout(linkTimer.current);
      if (contractTimer.current) clearTimeout(contractTimer.current);
    },
    [],
  );

  const copyLink = async () => {
    const id = token.id;
    const attempt = ++linkAttempt.current;
    const url = new URL(window.location.href);
    url.searchParams.set("token", id);
    const href = url.toString();
    try {
      await navigator.clipboard.writeText(href);
    } catch {
      if (linkAttempt.current === attempt && currentToken.current.id === id)
        setLinkCopyFailure({ id, url: href });
      return;
    }
    // The market changed while the write was pending.
    if (linkAttempt.current !== attempt || currentToken.current.id !== id)
      return;
    setLinkCopyFailure(null);
    setCopiedLinkTokenId(id);
    if (linkTimer.current) clearTimeout(linkTimer.current);
    linkTimer.current = setTimeout(() => setCopiedLinkTokenId(null), 1500);
  };

  const copyContract = async () => {
    if (!token.contract) return;
    const id = token.id;
    const address = token.contract;
    const attempt = ++contractAttempt.current;
    try {
      await navigator.clipboard.writeText(address);
    } catch {
      if (
        contractAttempt.current === attempt &&
        currentToken.current.id === id &&
        currentToken.current.contract === address
      )
        setCopyFailedTokenId(id);
      return;
    }
    if (
      contractAttempt.current !== attempt ||
      currentToken.current.id !== id ||
      currentToken.current.contract !== address
    )
      return;
    setCopyFailedTokenId(null);
    setCopiedTokenId(id);
    if (contractTimer.current) clearTimeout(contractTimer.current);
    contractTimer.current = setTimeout(() => setCopiedTokenId(null), 1500);
  };

  const years = snapshotYear - token.launched;

  return (
    <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between lg:gap-4">
      <div className="flex min-w-0 shrink-0 items-center gap-3">
        <div className="relative shrink-0">
          <TokenAvatar
            symbol={token.symbol}
            hue={token.hue}
            size={40}
            src={token.image}
          />
          <span
            role="img"
            aria-label="Verified"
            title="Verified"
            className="ring-background absolute -right-0.5 -bottom-0.5 grid size-4 place-items-center rounded-full bg-(--terminal-accent) ring-2"
          >
            <Check
              strokeWidth={3}
              className="size-2.5 text-white"
              aria-hidden="true"
            />
          </span>
        </div>

        <div className="flex min-w-0 flex-col gap-0.5">
          <div className="flex min-w-0 items-center gap-1.5">
            <h1 className="text-foreground truncate text-base leading-5 font-bold">
              {token.symbol}
            </h1>

            <span aria-hidden="true" className={`${DIVIDER} mx-0.5 h-4`} />

            <div className="flex items-center gap-0.5">
              <a
                href={token.website}
                target="_blank"
                rel="noreferrer"
                aria-label="Website"
                className={ICON_BUTTON}
              >
                <Globe className="size-4" aria-hidden="true" />
              </a>
              <a
                href={`https://x.com/${token.twitter}`}
                target="_blank"
                rel="noreferrer"
                aria-label="X profile"
                className={ICON_BUTTON}
              >
                <XLogo className="size-3.5 fill-current" />
              </a>
              <a
                href={`https://x.com/search?q=%24${token.symbol}`}
                target="_blank"
                rel="noreferrer"
                aria-label="Search on X"
                className={ICON_BUTTON}
              >
                <Search className="size-4" aria-hidden="true" />
              </a>
              {onToggleWatch && (
                <button
                  type="button"
                  aria-pressed={!!watched}
                  aria-label={
                    watched ? "Remove from watchlist" : "Add to watchlist"
                  }
                  onClick={onToggleWatch}
                  className={`${ICON_BUTTON} ${
                    watched ? "text-(--terminal-accent)" : ""
                  }`}
                >
                  <Star
                    className="size-4"
                    fill={watched ? "currentColor" : "none"}
                    aria-hidden="true"
                  />
                </button>
              )}
              <button
                type="button"
                aria-label="Copy link"
                onClick={copyLink}
                className={ICON_BUTTON}
              >
                {linkCopied ? (
                  <Check
                    className="size-4 text-(--terminal-long)"
                    aria-hidden="true"
                  />
                ) : (
                  <Link className="size-4" aria-hidden="true" />
                )}
              </button>
            </div>
          </div>

          <div className="text-muted-foreground flex min-w-0 items-center gap-1.5 text-xs leading-4">
            <span className="truncate">{token.name}</span>
            <span aria-hidden="true" className={`${DIVIDER} h-3`} />
            <span title={`Launched ${token.launched}`}>
              {years < 1 ? "New" : `${years}y`}
            </span>
            {token.contract && (
              <>
                <span aria-hidden="true" className={`${DIVIDER} h-3`} />
                <button
                  type="button"
                  aria-label="Copy contract address"
                  onClick={copyContract}
                  className="text-muted-foreground hover:text-foreground flex items-center gap-1 tabular-nums transition-colors focus-visible:outline-2 focus-visible:outline-(--terminal-accent)"
                >
                  {`${token.contract.slice(0, 6)}...${token.contract.slice(-6)}`}
                  {contractCopied ? (
                    <Check
                      className="size-3 text-(--terminal-long)"
                      aria-hidden="true"
                    />
                  ) : (
                    <Copy className="size-3" aria-hidden="true" />
                  )}
                </button>
              </>
            )}
            {!token.contract && (
              <>
                <span aria-hidden="true" className={`${DIVIDER} h-3`} />
                {/* Layer-1 coins have no token contract to show. */}
                <span title={`${token.network} native coin`}>
                  Native on {token.network}
                </span>
              </>
            )}
          </div>
          {contractCopyFailed && token.contract ? (
            <p role="alert" className="text-muted-foreground text-xs">
              Couldn&apos;t copy. Select the address to copy it:{" "}
              <span className="text-foreground break-all select-all">
                {token.contract}
              </span>
            </p>
          ) : null}
          {linkCopyFailedUrl ? (
            <p role="alert" className="text-muted-foreground text-xs">
              Couldn&apos;t copy link. Select the URL to copy it:{" "}
              <span className="text-foreground break-all select-all">
                {linkCopyFailedUrl}
              </span>
            </p>
          ) : null}
        </div>
      </div>

      <div className="flex min-w-0 [scrollbar-width:none] items-end gap-2 overflow-x-auto pb-0.5">
        <div className="min-w-[96px] shrink-0 px-1">
          <p className="text-muted-foreground text-[10px] tracking-[0.12em] uppercase">
            Price
          </p>
          <p
            className={`mt-0.5 text-xl font-semibold tabular-nums transition-colors duration-150 ${
              flash ? FLASH[flash] : "text-foreground"
            }`}
          >
            {formatUsd(price)}
          </p>
        </div>
        <Stat label="Market cap">{formatCompact(token.marketCap)}</Stat>
        <Stat label="24h change">
          <Change value={token.change24h} />
        </Stat>
        <Stat label="24h vol.">{formatCompact(token.volume24h)}</Stat>
        <Stat label="Liquidity" sample>
          {formatCompact(token.liquidity)}
        </Stat>
        <Stat label="Holders" sample>
          {formatCount(token.holders)}
        </Stat>
      </div>
    </div>
  );
}
