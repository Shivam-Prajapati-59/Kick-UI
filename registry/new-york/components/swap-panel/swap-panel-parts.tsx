"use client";

import { AnimatePresence, motion } from "motion/react";
import { useState, type ReactNode } from "react";

import { cn } from "@/lib/utils";

import type { SwapToken } from "./swap-panel-utils";

export function TokenLogo({
  token,
  className,
}: {
  token: SwapToken;
  className?: string;
}) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);

  if (!token.logo || failedSrc === token.logo) {
    return (
      <span
        aria-hidden
        className={cn(
          "text-muted-foreground bg-muted grid shrink-0 place-items-center rounded-full text-[11px] font-semibold",
          className,
        )}
      >
        {token.symbol.charAt(0).toUpperCase()}
      </span>
    );
  }

  return (
    <>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={token.logo}
        alt=""
        width={24}
        height={24}
        draggable={false}
        onError={() => setFailedSrc(token.logo ?? null)}
        className={cn("bg-muted shrink-0 rounded-full object-cover", className)}
      />
    </>
  );
}

export function Skeleton({
  loading,
  className,
  children,
}: {
  loading: boolean;
  className?: string;
  children?: ReactNode;
}) {
  if (!loading) return children;
  // The hidden content sizes the placeholder, so nothing shifts when it lands.
  return (
    <span className={cn("relative inline-block align-top", className)}>
      <span className="invisible">{children}</span>
      <span
        aria-hidden
        className="bg-foreground/10 absolute inset-0 animate-pulse rounded motion-reduce:animate-none"
      />
    </span>
  );
}

export function DetailRow({
  label,
  loading = false,
  children,
}: {
  label: string;
  loading?: boolean;
  children: ReactNode;
}) {
  return (
    <div className="flex items-start justify-between gap-3 py-1 text-xs">
      <span className="text-muted-foreground shrink-0">{label}</span>
      <span className="min-w-0 text-right font-medium">
        <Skeleton loading={loading}>{children}</Skeleton>
      </span>
    </div>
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
