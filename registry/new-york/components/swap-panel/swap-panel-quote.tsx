"use client";

import { ArrowRight, ChevronDown } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useState } from "react";

import { cn } from "@/lib/utils";

import { DetailRow, RollingNumber, Skeleton } from "./swap-panel-parts";
import {
  FOCUS,
  formatMinimumAmount,
  formatRate,
  impactTone,
  RING_LENGTH,
  RING_RADIUS,
  SPRING,
  type SwapToken,
} from "./swap-panel-utils";

export function QuoteSummary({
  detailsId,
  pay,
  receive,
  rate,
  hasAmount,
  interval,
  onRefreshQuote,
  priceImpact,
  minReceived,
  outDecimals,
  networkFee,
  route,
  loading,
}: {
  detailsId: string;
  pay: SwapToken;
  receive: SwapToken;
  rate: number;
  hasAmount: boolean;
  interval: number;
  onRefreshQuote?: () => void;
  priceImpact: number;
  minReceived: number;
  outDecimals: number;
  networkFee: string;
  route: string[];
  loading: boolean;
}) {
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [invertRate, setInvertRate] = useState(false);
  const [quoteTick, setQuoteTick] = useState(0);

  const refreshQuote = () => {
    setQuoteTick((tick) => tick + 1);
    onRefreshQuote?.();
  };

  const rateLabel = invertRate ? receive.symbol : pay.symbol;
  const rateValue = invertRate ? (rate > 0 ? 1 / rate : 0) : rate;

  return (
    <>
      <div className="mt-3 flex items-center justify-between gap-2 text-xs">
        <button
          type="button"
          onClick={() => setInvertRate((inverted) => !inverted)}
          disabled={loading}
          aria-label="Invert exchange rate"
          className={cn(
            "text-muted-foreground hover:text-foreground flex min-w-0 items-center gap-1.5 rounded-full transition-[transform,background-color,color] duration-100 ease-out active:scale-[0.97]",
            FOCUS,
          )}
        >
          <span aria-live="polite" className="truncate tabular-nums">
            <Skeleton loading={loading}>
              1 {rateLabel} ≈{" "}
              <span className="text-foreground font-medium">
                <RollingNumber value={formatRate(rateValue)} />
              </span>{" "}
              {invertRate ? pay.symbol : receive.symbol}
            </Skeleton>
          </span>
        </button>

        {onRefreshQuote && (
          <span className="text-muted-foreground flex shrink-0 items-center gap-1.5">
            <span className="sr-only">Quote refreshes automatically</span>
            <svg viewBox="0 0 20 20" aria-hidden className="size-4 -rotate-90">
              <circle
                cx="10"
                cy="10"
                r={RING_RADIUS}
                fill="none"
                stroke="currentColor"
                strokeOpacity="0.2"
                strokeWidth="2"
              />
              {hasAmount && !loading && (
                <motion.circle
                  key={quoteTick}
                  cx="10"
                  cy="10"
                  r={RING_RADIUS}
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeDasharray={RING_LENGTH}
                  initial={{ strokeDashoffset: RING_LENGTH }}
                  animate={{ strokeDashoffset: 0 }}
                  transition={{ duration: interval, ease: "linear" }}
                  onAnimationComplete={refreshQuote}
                />
              )}
            </svg>
          </span>
        )}
      </div>

      <div className="mt-2">
        <button
          type="button"
          onClick={() => setDetailsOpen((open) => !open)}
          aria-expanded={detailsOpen}
          aria-controls={detailsId}
          className={cn(
            "text-muted-foreground hover:text-foreground flex w-full items-center justify-between rounded-lg py-1 text-xs font-medium transition-[transform,background-color,color] duration-100 ease-out active:scale-[0.97]",
            FOCUS,
          )}
        >
          <span>Details</span>
          <motion.span
            animate={{ rotate: detailsOpen ? 180 : 0 }}
            transition={SPRING}
            className="inline-flex"
          >
            <ChevronDown className="size-4" />
          </motion.span>
        </button>
        <AnimatePresence initial={false}>
          {detailsOpen && (
            <motion.div
              id={detailsId}
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: "auto", opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={SPRING}
              className="overflow-hidden"
            >
              <div className="border-border/60 mt-1 border-t pt-1.5">
                <DetailRow label="Price impact" loading={loading}>
                  <span
                    className={cn(
                      impactTone(priceImpact),
                      "transition-colors duration-200",
                    )}
                  >
                    {priceImpact > 0 && priceImpact < 0.01
                      ? "<0.01%"
                      : `${priceImpact.toFixed(2)}%`}
                  </span>
                </DetailRow>
                <DetailRow label="Minimum received" loading={loading}>
                  <span className="tabular-nums">
                    {formatMinimumAmount(minReceived, outDecimals)}{" "}
                    {receive.symbol}
                  </span>
                </DetailRow>
                <DetailRow label="Network fee" loading={loading}>
                  {networkFee}
                </DetailRow>
                <DetailRow label="Route" loading={loading}>
                  <span className="flex flex-wrap items-center justify-end gap-1.5">
                    <span className="bg-muted rounded-full px-2 py-0.5 text-[11px] font-medium">
                      {pay.symbol}
                    </span>
                    <ArrowRight
                      aria-hidden
                      className="text-muted-foreground size-3"
                    />
                    <span className="bg-muted rounded-full px-2 py-0.5 text-[11px] font-medium">
                      {receive.symbol}
                    </span>
                    <span className="text-muted-foreground text-[11px]">
                      via {route.join(" · ")}
                    </span>
                  </span>
                </DetailRow>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </>
  );
}
