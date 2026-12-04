"use client";

import { useEffect, useRef, useState } from "react";
import type { CSSProperties } from "react";
import { Pause, Play } from "lucide-react";
import { useReducedMotion } from "motion/react";
import type { Token } from "../data";
import type { FeedStatus } from "../market";
import { Change, formatUsd } from "../primitives";

const SPEED = 48;

function TickerCell({ token, price }: { token: Token; price: number }) {
  return (
    <li className="border-border/60 flex h-full shrink-0 items-center gap-1.5 border-r px-3 text-[11px]">
      <span className="text-muted-foreground">${token.symbol}</span>
      <span className="tabular-nums">{formatUsd(price)}</span>
      <Change value={token.change24h} className="text-[10px]" />
    </li>
  );
}

function TickerRow({
  tokens,
  prices,
  copy,
  rowRef,
}: {
  tokens: Token[];
  prices: Record<string, number>;
  copy?: boolean;
  rowRef?: React.Ref<HTMLUListElement>;
}) {
  return (
    <ul
      ref={rowRef}
      aria-hidden={copy ? "true" : undefined}
      aria-label={copy ? undefined : "Market prices"}
      className="flex h-full shrink-0"
    >
      {tokens.map((token) => (
        <TickerCell
          key={`${copy ? "copy-" : ""}${token.id}`}
          token={token}
          price={prices[token.id] ?? token.price}
        />
      ))}
    </ul>
  );
}

function TickerTrack({
  tokens,
  prices,
}: {
  tokens: Token[];
  prices: Record<string, number>;
}) {
  const [hovered, setHovered] = useState(false);
  const [userPaused, setUserPaused] = useState(false);
  const rowRef = useRef<HTMLUListElement>(null);
  const viewportRef = useRef<HTMLDivElement>(null);
  const [duration, setDuration] = useState(0);
  const [repeatCount, setRepeatCount] = useState(2);
  const [rowWidth, setRowWidth] = useState(0);
  const paused = hovered || userPaused;

  useEffect(() => {
    const element = rowRef.current;
    const viewport = viewportRef.current;
    if (!element || !viewport) return;
    const measure = () => {
      const width = element.offsetWidth;
      setDuration(width > 0 ? width / SPEED : 0);
      setRowWidth(width);
      setRepeatCount(
        width > 0
          ? Math.max(2, Math.ceil((viewport.offsetWidth + width) / width))
          : 2,
      );
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    observer.observe(viewport);
    return () => observer.disconnect();
  }, []);

  return (
    <div
      role="region"
      aria-label="Market prices"
      className="flex h-full min-w-0 flex-1 items-stretch"
      onPointerEnter={(event) => {
        if (event.pointerType === "mouse") setHovered(true);
      }}
      onPointerLeave={(event) => {
        if (event.pointerType === "mouse") setHovered(false);
      }}
    >
      <div ref={viewportRef} className="min-w-0 flex-1 overflow-hidden">
        <div
          className="flex h-full w-max"
          style={
            {
              animationName: duration ? "trading-terminal-marquee" : undefined,
              animationDuration: duration ? `${duration}s` : undefined,
              animationTimingFunction: duration ? "linear" : undefined,
              animationIterationCount: duration ? "infinite" : undefined,
              animationPlayState: paused ? "paused" : "running",
              "--ticker-shift": `-${rowWidth}px`,
            } as CSSProperties
          }
        >
          <TickerRow tokens={tokens} prices={prices} rowRef={rowRef} />
          {Array.from({ length: repeatCount - 1 }, (_, index) => (
            <TickerRow key={index} tokens={tokens} prices={prices} copy />
          ))}
        </div>
      </div>
      <button
        type="button"
        onClick={() => setUserPaused((value) => !value)}
        aria-label={userPaused ? "Play market ticker" : "Pause market ticker"}
        className="border-border text-muted-foreground hover:text-foreground grid w-8 shrink-0 place-items-center border-l transition-[scale,color,background-color,border-color] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] outline-none focus-visible:outline-2 focus-visible:outline-(--terminal-accent) focus-visible:outline-solid active:scale-[0.97]"
      >
        {userPaused ? (
          <Play aria-hidden="true" className="size-3" />
        ) : (
          <Pause aria-hidden="true" className="size-3" />
        )}
      </button>
    </div>
  );
}

export function StatusBar({
  tokens,
  prices,
  status = "live",
}: {
  tokens: Token[];
  prices: Record<string, number>;
  status?: FeedStatus;
}) {
  const reduced = useReducedMotion();
  const live = status === "live";
  const statusLabel =
    status === "connecting"
      ? "Reconnecting"
      : status === "simulated"
        ? "Simulated"
        : "Stable";

  return (
    <footer className="border-border bg-muted/30 flex h-8 shrink-0 items-stretch border-t text-[11px]">
      <style>{`@keyframes trading-terminal-marquee { from { transform: translateX(0); } to { transform: translateX(var(--ticker-shift)); } }`}</style>
      {reduced ? (
        <div className="min-w-0 flex-1 overflow-x-auto">
          <TickerRow tokens={tokens} prices={prices} />
        </div>
      ) : (
        <TickerTrack tokens={tokens} prices={prices} />
      )}

      <div className="border-border bg-background flex shrink-0 items-center gap-3 border-l px-3">
        <span className="text-muted-foreground flex items-center gap-1.5">
          <span
            aria-hidden="true"
            className={`size-1.5 rounded-full ${
              live ? "bg-(--terminal-long)" : "bg-(--terminal-subtle)"
            }`}
          />
          {statusLabel}
        </span>
        <span
          aria-hidden="true"
          className="bg-border hidden h-3 w-px sm:block"
        />
        {/* Placeholders: make these links once your pages exist. */}
        <div className="text-muted-foreground hidden items-center gap-2.5 sm:flex">
          {["Privacy", "Terms", "Help"].map((label) => (
            <span key={label}>{label}</span>
          ))}
        </div>
      </div>
    </footer>
  );
}
