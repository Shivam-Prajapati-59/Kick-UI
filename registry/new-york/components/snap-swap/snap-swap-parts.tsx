"use client";

import { AnimatePresence, motion } from "motion/react";
import { useState, type ReactNode } from "react";

import { cn } from "@/lib/utils";

import type { SnapSwapToken } from "./snap-swap-utils";

export function TokenLogo({
  token,
  className,
}: {
  token: SnapSwapToken;
  className?: string;
}) {
  const [failedSrc, setFailedSrc] = useState<string>();

  if (!token.logo || failedSrc === token.logo) {
    return (
      <span
        aria-hidden
        className={cn(
          "grid shrink-0 place-items-center rounded-full bg-neutral-950/10 text-[11px] font-semibold text-neutral-950",
          className,
        )}
      >
        {token.symbol.charAt(0).toUpperCase()}
      </span>
    );
  }

  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={token.logo}
      alt=""
      width={24}
      height={24}
      draggable={false}
      onError={() => setFailedSrc(token.logo)}
      className={cn("shrink-0 rounded-full object-cover", className)}
    />
  );
}

export function RollingNumber({
  value,
  className,
}: {
  value: string;
  className?: string;
}) {
  const chars = value.split("");
  return (
    <span className={cn("inline-flex tabular-nums", className)}>
      <span className="sr-only">{value}</span>
      <span aria-hidden className="inline-flex">
        <AnimatePresence mode="popLayout" initial={false}>
          {chars.map((char, i) => {
            const isDigit = /\d/.test(char);
            if (!isDigit) {
              return (
                <motion.span
                  key={chars.length - i}
                  layout
                  initial={{ opacity: 0, y: "0.35em", filter: "blur(4px)" }}
                  animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
                  exit={{ opacity: 0, y: "-0.35em", filter: "blur(4px)" }}
                  transition={{ type: "spring", bounce: 0, duration: 0.4 }}
                  className="inline-block h-[1.15em] leading-[1.15em]"
                >
                  {char}
                </motion.span>
              );
            }
            const digit = Number(char);
            return (
              <motion.span
                key={chars.length - i}
                layout
                initial={{ opacity: 0, y: "0.35em", filter: "blur(4px)" }}
                animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
                exit={{ opacity: 0, y: "-0.35em", filter: "blur(4px)" }}
                transition={{ type: "spring", bounce: 0, duration: 0.4 }}
                className="relative inline-block h-[1.15em] overflow-hidden"
                style={{
                  maskImage:
                    "linear-gradient(to bottom, transparent, black 12%, black 88%, transparent)",
                  WebkitMaskImage:
                    "linear-gradient(to bottom, transparent, black 12%, black 88%, transparent)",
                }}
              >
                <span className="invisible block h-[1.15em] leading-[1.15em]">
                  {char}
                </span>
                <motion.span
                  aria-hidden
                  initial={false}
                  animate={{ y: `${-digit * 1.15}em` }}
                  transition={{ type: "spring", bounce: 0, duration: 0.55 }}
                  className="absolute inset-x-0 top-0"
                >
                  {Array.from({ length: 10 }, (_, d) => (
                    <span
                      key={d}
                      className="block h-[1.15em] text-center leading-[1.15em]"
                    >
                      {d}
                    </span>
                  ))}
                </motion.span>
              </motion.span>
            );
          })}
        </AnimatePresence>
      </span>
    </span>
  );
}

/** Puzzle tab: the parent block grows a tab across one edge into its
 *  neighbour, which gets a matching notch outlined in the frame colour.
 *  One SVG per tab so curves share centres and have no seams. Parent must be
 *  `relative` and stacked above the neighbour. `size` is in px. */
export function PuzzleTab({
  color,
  side = "bottom",
  at,
  size,
  depth = 10,
  gap = 2,
  radius = 5,
}: {
  color: string;
  side?: "bottom" | "right" | "left";
  at: string;
  size: number;
  depth?: number;
  gap?: number;
  radius?: number;
}) {
  const r = radius;
  const g = gap;
  const inner = r - g;
  const outer = r + g;
  const pad = r + 1;
  const length = size + pad * 2;
  const across = g * 2 + depth + 1;
  const a0 = pad;
  const a1 = pad + size;
  const tip = g + depth;

  // (along, across-from-parent-edge) -> svg coordinates
  const pt = (a: number, c: number) => {
    const y = c + 1;
    if (side === "bottom") return `${a} ${y}`;
    if (side === "right") return `${y} ${a}`;
    return `${across - y} ${a}`;
  };
  // "right" mirrors the axes, which flips arc direction
  const arc = (rad: number, sweep: 0 | 1, a: number, c: number) =>
    `A ${rad} ${rad} 0 0 ${side === "right" ? 1 - sweep : sweep} ${pt(a, c)}`;

  const notch = [
    `M ${pt(a0 - r, -1)}`,
    `L ${pt(a0 - r, g)}`,
    arc(inner, 1, a0 - g, r),
    `L ${pt(a0 - g, tip - r)}`,
    arc(outer, 0, a0 + r, tip + g),
    `L ${pt(a1 - r, tip + g)}`,
    arc(outer, 0, a1 + g, tip - r),
    `L ${pt(a1 + g, r)}`,
    arc(inner, 1, a1 + r, g),
    `L ${pt(a1 + r, -1)}`,
    "Z",
  ].join(" ");

  const tab = [
    `M ${pt(a0 - r, -1)}`,
    `L ${pt(a0 - r, 0)}`,
    arc(r, 1, a0, r),
    `L ${pt(a0, tip - r)}`,
    arc(r, 0, a0 + r, tip),
    `L ${pt(a1 - r, tip)}`,
    arc(r, 0, a1, tip - r),
    `L ${pt(a1, r)}`,
    arc(r, 1, a1 + r, 0),
    `L ${pt(a1 + r, -1)}`,
    "Z",
  ].join(" ");

  const bottom = side === "bottom";
  const svgStyle: React.CSSProperties = bottom
    ? { top: -1, left: `calc(${at} - ${pad}px)` }
    : side === "right"
      ? { left: -1, top: `calc(${at} - ${pad}px)` }
      : { right: -1, top: `calc(${at} - ${pad}px)` };

  return (
    <span
      aria-hidden="true"
      className={cn(
        "pointer-events-none absolute",
        bottom
          ? "inset-x-0 top-full h-0"
          : side === "right"
            ? "inset-y-0 left-full w-0"
            : "inset-y-0 right-full w-0",
      )}
    >
      <svg
        className="absolute overflow-visible"
        style={svgStyle}
        width={bottom ? length : across}
        height={bottom ? across : length}
        viewBox={`0 0 ${bottom ? length : across} ${bottom ? across : length}`}
      >
        <path d={notch} fill="var(--ss-frame)" />
        <path d={tab} fill={color} />
      </svg>
    </span>
  );
}

/** Pulses over hidden children so the placeholder takes their exact size. */
export function Skeleton({
  loading,
  block = false,
  className,
  children,
}: {
  loading: boolean;
  block?: boolean;
  className?: string;
  children?: ReactNode;
}) {
  if (!loading) return <>{children}</>;
  const Box = block ? "div" : "span";
  return (
    <Box
      className={cn(
        "relative",
        block ? "block" : "inline-block align-top",
        className,
      )}
    >
      <Box className="invisible">{children}</Box>
      <span
        aria-hidden
        className="absolute inset-0 animate-pulse rounded bg-neutral-950/10 motion-reduce:animate-none"
      />
    </Box>
  );
}
