"use client";

import {
  Component,
  useId,
  useState,
  type HTMLAttributes,
  type ReactNode,
} from "react";
import { cn } from "@/lib/utils";
import { hash } from "./data";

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

let probeCtx: CanvasRenderingContext2D | null | undefined;

/**
 * Any CSS color (oklch, lab, color-mix, …) as `#rrggbb` (or `rgba()` when
 * translucent), which canvas chart libraries can parse and the charts can
 * fade. Paints one pixel and reads it back: reading `fillStyle` returns
 * modern colors unchanged.
 */
export function concreteColor(raw: string, fallback: string): string {
  if (!raw) return fallback;
  if (probeCtx === undefined)
    probeCtx = document
      .createElement("canvas")
      .getContext("2d", { willReadFrequently: true });
  if (!probeCtx) return fallback;
  probeCtx.clearRect(0, 0, 1, 1);
  probeCtx.fillStyle = fallback;
  probeCtx.fillStyle = raw;
  probeCtx.fillRect(0, 0, 1, 1);
  const [r, g, b, a] = probeCtx.getImageData(0, 0, 1, 1).data;
  if (a === 255)
    return `#${[r, g, b].map((c) => c.toString(16).padStart(2, "0")).join("")}`;
  return `rgba(${r}, ${g}, ${b}, ${+(a / 255).toFixed(3)})`;
}

const COMPACT_UNITS: [number, string][] = [
  [1e12, "T"],
  [1e9, "B"],
  [1e6, "M"],
  [1e3, "K"],
];

export function formatAmount(n: number): string {
  const abs = Math.abs(n);
  const sign = n < 0 ? "-" : "";
  for (const [unit, suffix] of COMPACT_UNITS) {
    if (abs >= unit) {
      return `${sign}${(abs / unit).toFixed(1)}${suffix}`;
    }
  }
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

export function formatCompact(n: number): string {
  const abs = Math.abs(n);
  for (const [unit, suffix] of COMPACT_UNITS) {
    if (abs >= unit) {
      return `${n < 0 ? "-" : ""}$${(abs / unit).toFixed(1)}${suffix}`;
    }
  }
  return formatUsd(n);
}

export function formatPct(n: number): string {
  return `${n > 0 ? "+" : ""}${n.toFixed(2)}%`;
}

/** Price precision follows the size of the number, not the tick size. */
export function formatPrice(n: number): string {
  if (!Number.isFinite(n)) return "—";
  const abs = Math.abs(n);
  if (abs >= 1000) {
    return formatNumber(n, {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });
  }
  if (abs >= 1) {
    return formatNumber(n, {
      minimumFractionDigits: 2,
      maximumFractionDigits: 4,
    });
  }
  return formatNumber(n, {
    maximumSignificantDigits: abs >= 0.01 ? 5 : 4,
  });
}

/**
 * A book price at the ladder's own tick precision: levels keep every digit
 * that separates them, while the mid and spread — which sit between levels —
 * round away float noise.
 */
export function formatBookPrice(n: number, tickDecimals: number): string {
  if (!Number.isFinite(n)) return "—";
  return formatNumber(n, {
    minimumFractionDigits: tickDecimals,
    maximumFractionDigits: tickDecimals + 2,
  });
}

/** Coin size at the market's own `szDecimals`. */
export function formatSize(n: number, szDecimals: number): string {
  const digits = Math.min(Math.max(szDecimals, 0), 6);
  return formatNumber(n, {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
}

/** Hourly funding rate (a fraction) as a percentage. */
export function formatFunding(rate: number): string {
  const pct = rate * 100;
  if (Math.abs(pct) < 0.00005) return "0.0000%";
  return `${pct > 0 ? "+" : ""}${pct.toFixed(4)}%`;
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

/** Long/short coloured text for a plain number. */
export function Signed({
  value,
  children,
  className,
}: {
  value: number;
  children: ReactNode;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "tabular-nums",
        value >= 0 ? LONG_TEXT : SHORT_TEXT,
        className,
      )}
    >
      {children}
    </span>
  );
}

/* ------------------------------------------------------------------ */
/*  Surfaces                                                          */
/* ------------------------------------------------------------------ */

export function CoinIcon({
  coin,
  size = 20,
  className,
}: {
  coin: string;
  size?: number;
  className?: string;
}) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  // Hyperliquid lists kPEPE but serves the PEPE mark under the bare ticker.
  const iconCoin = coin.replace(/^k(?=[A-Z])/, "");
  const hue = hash(coin) % 360;
  const src = `https://app.hyperliquid.xyz/coins/${encodeURIComponent(iconCoin)}.svg`;
  const failed = failedSrc === src;

  return (
    <span
      aria-hidden="true"
      style={{
        width: size,
        height: size,
        backgroundColor: failed ? `oklch(0.52 0.16 ${hue})` : "transparent",
        color: `oklch(0.98 0.02 ${hue})`,
      }}
      className={cn(
        "grid shrink-0 place-items-center rounded-full font-semibold",
        className,
      )}
    >
      {failed ? (
        <span style={{ fontSize: Math.max(9, Math.round(size * 0.42)) }}>
          {iconCoin.charAt(0).toUpperCase()}
        </span>
      ) : (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={src}
          alt=""
          width={size}
          height={size}
          loading="lazy"
          decoding="async"
          onError={() => setFailedSrc(src)}
          className="h-full w-full rounded-full object-cover"
        />
      )}
    </span>
  );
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

/**
 * Keeps one panel's crash (a malformed feed message, say) from blanking the
 * whole terminal: the panel shows a retry instead.
 */
export class PanelBoundary extends Component<
  { label: string; children: ReactNode },
  { failed: boolean }
> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <section
        role="alert"
        className="border-border text-muted-foreground flex h-full min-h-[160px] flex-col items-center justify-center gap-2 rounded-xl border p-4 text-sm"
      >
        <p>{this.props.label} could not be shown.</p>
        <button
          type="button"
          onClick={() => this.setState({ failed: false })}
          className="border-border bg-muted hover:bg-muted/80 text-foreground rounded-md border px-2.5 py-1 text-xs font-medium transition-colors outline-none focus-visible:outline-2 focus-visible:outline-(--terminal-accent) focus-visible:outline-solid"
        >
          Try again
        </button>
      </section>
    );
  }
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
  const name = useId();
  return (
    <div
      role="group"
      aria-label={label}
      className={cn(
        "bg-muted/60 border-border inline-flex items-center gap-0.5 rounded-lg border p-0.5",
        className,
      )}
    >
      {options.map((option) => {
        const checked = value === option.id;
        return (
          <label
            key={option.id}
            className={cn(
              "relative flex-1 cursor-default rounded-md px-2 py-1 text-center text-xs font-medium whitespace-nowrap transition-colors select-none has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-1 has-[:focus-visible]:outline-(--terminal-accent)",
              checked
                ? "bg-card text-foreground shadow-sm"
                : "text-muted-foreground hover:text-foreground",
            )}
          >
            <input
              type="radio"
              name={name}
              value={option.id}
              checked={checked}
              onChange={() => onChange(option.id)}
              className="sr-only"
            />
            {option.label}
          </label>
        );
      })}
    </div>
  );
}
