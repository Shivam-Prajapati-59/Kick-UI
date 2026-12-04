"use client";

import {
  useState,
  type HTMLAttributes,
  type KeyboardEvent,
  type ReactNode,
} from "react";
import { cn } from "@/lib/utils";

/* ------------------------------------------------------------------ */
/*  Formatting                                                        */
/* ------------------------------------------------------------------ */

const numberFormats = new Map<string, Intl.NumberFormat>();

/**
 * `n.toLocaleString("en-US", options)` with the formatter built once per
 * option set: live prices re-format many cells a second.
 */
export function formatNumber(
  n: number,
  options: Intl.NumberFormatOptions = {},
): string {
  const key = JSON.stringify(options);
  let format = numberFormats.get(key);
  if (!format) {
    format = new Intl.NumberFormat("en-US", options);
    numberFormats.set(key, format);
  }
  return format.format(n);
}

/** `1.5K`, `2.0M`: rounds before picking the unit, so 999,999 is `1.0M`. */
function abbreviate(n: number): string {
  return formatNumber(n, {
    notation: "compact",
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  });
}

export function formatAmount(n: number): string {
  const abs = Math.abs(n);
  const sign = n < 0 ? "-" : "";
  if (abs >= 1000) return `${sign}${abbreviate(abs)}`;
  if (abs >= 1) {
    return `${sign}${formatNumber(abs, {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })}`;
  }
  const digits = abs >= 0.001 ? 4 : abs >= 0.0001 ? 6 : 8;
  return `${sign}${formatNumber(abs, {
    maximumFractionDigits: digits,
  })}`;
}

export function formatUsd(n: number): string {
  const abs = Math.abs(n);
  const sign = n < 0 ? "-" : "";
  if (abs >= 1) {
    return `${sign}$${formatNumber(abs, {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })}`;
  }
  return `${sign}$${formatNumber(abs, {
    maximumSignificantDigits: 4,
  })}`;
}

export function formatCount(n: number): string {
  const abs = Math.abs(n);
  return abs >= 1000 ? abbreviate(abs) : formatNumber(abs);
}

export function formatCompact(n: number): string {
  const abs = Math.abs(n);
  if (abs >= 1000) return `${n < 0 ? "-" : ""}$${abbreviate(abs)}`;
  return formatUsd(n);
}

export function formatPct(n: number): string {
  return `${n > 0 ? "+" : ""}${n.toFixed(2)}%`;
}

/**
 * Marks demo content (holders, swaps, theses, liquidity, buy/sell counts)
 * that is generated locally rather than read from a live source.
 */
export function SampleTag({ className }: { className?: string }) {
  return (
    <span
      title="Sample data for the demo, not live on-chain data"
      className={cn(
        "border-border text-muted-foreground inline-flex h-4 shrink-0 cursor-help items-center rounded border px-1 align-middle text-[9px] leading-none font-semibold tracking-[0.08em] normal-case",
        className,
      )}
    >
      Sample
    </span>
  );
}

const LONG_TEXT = "text-[var(--terminal-long)]";
const SHORT_TEXT = "text-[var(--terminal-short)]";

export function Change({
  value,
  className,
}: {
  value: number;
  className?: string;
}) {
  const up = value >= 0;
  return (
    <span
      className={cn(
        "inline-flex items-center gap-0.5 tabular-nums",
        up ? LONG_TEXT : SHORT_TEXT,
        className,
      )}
    >
      <span aria-hidden="true">{up ? "▲" : "▼"}</span>
      {formatPct(value)}
    </span>
  );
}

/* ------------------------------------------------------------------ */
/*  Surfaces                                                          */
/* ------------------------------------------------------------------ */

export function TokenAvatar({
  symbol,
  hue,
  size = 28,
  src,
  className,
}: {
  symbol: string;
  hue: number;
  size?: number;
  /** Logo or portrait URL. Falls back to the letter tile on error. */
  src?: string;
  className?: string;
}) {
  // Failure belongs to one URL, so a new token's logo still gets its chance.
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const failed = failedSrc !== null && failedSrc === src;
  const showImage = Boolean(src) && !failed;
  return (
    <span
      aria-hidden="true"
      style={{
        width: size,
        height: size,
        backgroundColor: showImage ? "transparent" : `oklch(0.52 0.16 ${hue})`,
        color: `oklch(0.98 0.02 ${hue})`,
      }}
      className={cn(
        "grid shrink-0 place-items-center rounded-full font-semibold ring-1 ring-[color-mix(in_oklch,var(--foreground)_14%,transparent)]",
        className,
      )}
    >
      {src && !failed ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={src}
          alt=""
          width={size}
          height={size}
          loading="lazy"
          decoding="async"
          onError={() => setFailedSrc(src ?? null)}
          className="h-full w-full rounded-full object-cover"
        />
      ) : (
        <span style={{ fontSize: Math.max(10, Math.round(size * 0.42)) }}>
          {symbol.charAt(0).toUpperCase()}
        </span>
      )}
    </span>
  );
}

/**
 * Arrow-key navigation for a `role="tablist"`: Left/Right (and Home/End) move
 * focus to the neighbouring tab and select it. Pair it with `tabIndex` 0 on the
 * selected tab and -1 on the others (roving tab index).
 */
export function onTablistKeyDown(event: KeyboardEvent<HTMLElement>) {
  const keys = ["ArrowLeft", "ArrowRight", "Home", "End"];
  if (!keys.includes(event.key)) return;
  const tabs = [
    ...event.currentTarget.querySelectorAll<HTMLElement>('[role="tab"]'),
  ];
  const current = tabs.indexOf(document.activeElement as HTMLElement);
  if (current === -1) return;
  event.preventDefault();
  const last = tabs.length - 1;
  const next =
    event.key === "Home"
      ? 0
      : event.key === "End"
        ? last
        : event.key === "ArrowRight"
          ? (current + 1) % tabs.length
          : (current - 1 + tabs.length) % tabs.length;
  tabs[next].focus();
  tabs[next].click();
}

/** Deterministic DiceBear portrait for demo people (holders, traders, authors). */
export function personAvatar(name: string): string {
  return `https://api.dicebear.com/9.x/notionists/svg?seed=${encodeURIComponent(name)}`;
}

export function Panel({
  className,
  children,
  ...props
}: { className?: string; children: ReactNode } & HTMLAttributes<HTMLElement>) {
  return (
    <section
      className={cn(
        "border-border bg-card text-card-foreground rounded-xl border",
        className,
      )}
      {...props}
    >
      {children}
    </section>
  );
}

export function Empty({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "border-border text-muted-foreground rounded-lg border border-dashed px-4 py-8 text-center text-sm",
        className,
      )}
    >
      {children}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Icons                                                             */
/* ------------------------------------------------------------------ */

export function XLogo({
  className = "size-4 fill-current",
}: {
  className?: string;
}) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className={className}>
      <path d="M18.9 2h3.68l-8.04 9.19L24 22h-7.4l-5.8-7.58L4.16 22H.48l8.6-9.83L0 2h7.59l5.24 6.93L18.9 2Zm-1.29 17.8h2.04L6.49 4.09H4.3l13.31 15.71Z" />
    </svg>
  );
}

/* ------------------------------------------------------------------ */
/*  Controls                                                          */
/* ------------------------------------------------------------------ */

export function Segmented<T extends string>({
  options,
  value,
  onChange,
  label,
  className,
}: {
  options: { id: T; label: string }[];
  value: T;
  onChange: (id: T) => void;
  label: string;
  className?: string;
}) {
  return (
    <div
      role="tablist"
      aria-label={label}
      onKeyDown={onTablistKeyDown}
      className={cn(
        "bg-muted/60 border-border inline-flex items-center gap-0.5 rounded-lg border p-0.5",
        className,
      )}
    >
      {options.map((option) => (
        <button
          key={option.id}
          type="button"
          role="tab"
          aria-selected={value === option.id}
          tabIndex={value === option.id ? 0 : -1}
          onClick={() => onChange(option.id)}
          className={cn(
            "flex-1 rounded-md px-2 py-1 text-xs font-medium whitespace-nowrap transition-colors outline-none focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-(--terminal-accent) focus-visible:outline-solid",
            value === option.id
              ? "bg-card text-foreground shadow-sm"
              : "text-muted-foreground hover:text-foreground",
          )}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}
