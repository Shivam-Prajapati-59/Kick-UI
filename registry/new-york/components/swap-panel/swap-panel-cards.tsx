"use client";

import { ChevronDown } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import type { Ref } from "react";

import { cn } from "@/lib/utils";

import { RollingNumber, Skeleton, TokenLogo } from "./swap-panel-parts";
import {
  amountTextSize,
  CHIP,
  formatAmount,
  formatUsd,
  sanitizeNumber,
  SPRING,
  TOKEN_PILL,
  type SwapToken,
} from "./swap-panel-utils";

export function PayCard({
  flips,
  pay,
  amount,
  usdIn,
  locked,
  loading,
  disconnected,
  triggerRef,
  setPayAmount,
  fillBalance,
  onPickToken,
}: {
  flips: number;
  pay: SwapToken;
  amount: string;
  usdIn: number;
  locked: boolean;
  loading: boolean;
  disconnected: boolean;
  triggerRef: Ref<HTMLButtonElement>;
  setPayAmount: (value: string) => void;
  fillBalance: (fraction: number) => void;
  onPickToken: () => void;
}) {
  // Without a wallet, or before it loads, the row holds its place.
  const showBalance = pay.balance !== undefined || loading || disconnected;
  const noChips = locked || disconnected;

  return (
    <motion.div
      layout
      transition={SPRING}
      className="border-border/60 bg-muted/50 rounded-[22px] border p-4"
    >
      <motion.div
        key={flips}
        initial={flips === 0 ? false : { y: -10, opacity: 0.4 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ type: "spring", bounce: 0, duration: 0.4 }}
      >
        <div className="flex items-center justify-between gap-2">
          <span className="text-muted-foreground text-[11px] font-medium tracking-[0.14em] uppercase">
            You pay
          </span>
        </div>
        <div className="mt-1.5 flex h-10 items-center gap-2">
          <div className="relative flex min-w-0 flex-1">
            <input
              value={amount}
              onChange={(event) => {
                const next = sanitizeNumber(event.target.value);
                if (next !== null) setPayAmount(next);
              }}
              readOnly={locked}
              disabled={loading}
              inputMode="decimal"
              autoComplete="off"
              placeholder="0"
              aria-label={`${pay.symbol} amount to pay`}
              className={cn(
                "placeholder:text-muted-foreground/35 w-full min-w-0 bg-transparent leading-none font-semibold tracking-tight tabular-nums outline-none",
                amountTextSize(amount || "0"),
                "transition-[font-size] duration-200 ease-out",
                loading && "invisible",
              )}
            />
            {loading && (
              <span
                aria-hidden
                className="bg-foreground/10 absolute top-1/2 left-0 h-8 w-28 -translate-y-1/2 animate-pulse rounded-lg motion-reduce:animate-none"
              />
            )}
          </div>
          <motion.button
            layout
            transition={SPRING}
            ref={triggerRef}
            type="button"
            onClick={onPickToken}
            disabled={locked}
            aria-haspopup="dialog"
            aria-label={`Change pay token, currently ${pay.symbol}`}
            className={cn(
              TOKEN_PILL,
              "disabled:pointer-events-none disabled:opacity-50",
            )}
          >
            <AnimatePresence mode="popLayout" initial={false}>
              <motion.div
                key={pay.symbol}
                initial={{ opacity: 0, y: 6, filter: "blur(3px)" }}
                animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
                exit={{ opacity: 0, y: -6, filter: "blur(3px)" }}
                transition={{ type: "spring", bounce: 0, duration: 0.3 }}
                className="flex items-center gap-2 pl-1"
              >
                <TokenLogo token={pay} className="size-6" />
                <span className="text-sm font-semibold">{pay.symbol}</span>
              </motion.div>
            </AnimatePresence>
            <ChevronDown className="text-muted-foreground size-4" />
          </motion.button>
        </div>
        <div className="text-muted-foreground mt-2 flex items-center justify-between gap-2 text-xs">
          <span className="tabular-nums">
            <Skeleton loading={loading}>{formatUsd(usdIn)}</Skeleton>
          </span>
          <span
            className={cn(
              "flex items-center gap-1.5",
              !showBalance && "invisible",
            )}
          >
            <span className="tabular-nums">
              <Skeleton loading={loading}>
                Balance:{" "}
                {disconnected || pay.balance === undefined
                  ? "—"
                  : formatAmount(pay.balance, pay.decimals ?? 4)}
              </Skeleton>
            </span>
            <button
              type="button"
              onClick={() => fillBalance(0.5)}
              disabled={noChips}
              className={cn(
                CHIP,
                "disabled:pointer-events-none disabled:opacity-50",
              )}
            >
              Half
            </button>
            <button
              type="button"
              onClick={() => fillBalance(1)}
              disabled={noChips}
              className={cn(
                CHIP,
                "disabled:pointer-events-none disabled:opacity-50",
              )}
            >
              Max
            </button>
          </span>
        </div>
      </motion.div>
    </motion.div>
  );
}

export function ReceiveCard({
  flips,
  receive,
  amountOut,
  outDecimals,
  locked,
  loading,
  disconnected,
  triggerRef,
  onPickToken,
}: {
  flips: number;
  receive: SwapToken;
  amountOut: number;
  outDecimals: number;
  locked: boolean;
  loading: boolean;
  disconnected: boolean;
  triggerRef: Ref<HTMLButtonElement>;
  onPickToken: () => void;
}) {
  const receiveAmountText = formatAmount(amountOut, outDecimals);

  return (
    <motion.div
      layout
      transition={SPRING}
      className="border-border/60 bg-muted/50 rounded-[22px] border p-4"
    >
      <motion.div
        key={flips}
        initial={flips === 0 ? false : { y: 10, opacity: 0.4 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ type: "spring", bounce: 0, duration: 0.4 }}
      >
        <div className="flex items-center justify-between gap-2">
          <span className="text-muted-foreground text-[11px] font-medium tracking-[0.14em] uppercase">
            You receive
          </span>
        </div>
        <div className="mt-1.5 flex h-10 items-center gap-2">
          <p
            className={cn(
              "min-w-0 flex-1 truncate leading-none font-semibold tracking-tight tabular-nums",
              amountTextSize(receiveAmountText),
              "transition-[font-size] duration-200 ease-out",
            )}
          >
            <Skeleton loading={loading} className="min-w-28">
              <RollingNumber value={receiveAmountText} />
            </Skeleton>
          </p>
          <motion.button
            layout
            transition={SPRING}
            ref={triggerRef}
            type="button"
            onClick={onPickToken}
            disabled={locked}
            aria-haspopup="dialog"
            aria-label={`Change receive token, currently ${receive.symbol}`}
            className={cn(
              TOKEN_PILL,
              "disabled:pointer-events-none disabled:opacity-50",
            )}
          >
            <AnimatePresence mode="popLayout" initial={false}>
              <motion.div
                key={receive.symbol}
                initial={{ opacity: 0, y: 6, filter: "blur(3px)" }}
                animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
                exit={{ opacity: 0, y: -6, filter: "blur(3px)" }}
                transition={{ type: "spring", bounce: 0, duration: 0.3 }}
                className="flex items-center gap-2 pl-1"
              >
                <TokenLogo token={receive} className="size-6" />
                <span className="text-sm font-semibold">{receive.symbol}</span>
              </motion.div>
            </AnimatePresence>
            <ChevronDown className="text-muted-foreground size-4" />
          </motion.button>
        </div>
        <div className="text-muted-foreground mt-2 flex items-center justify-between gap-2 text-xs">
          <span className="tabular-nums">
            <Skeleton loading={loading}>
              <RollingNumber value={formatUsd(amountOut * receive.price)} />
            </Skeleton>
          </span>
          {(receive.balance !== undefined || loading || disconnected) && (
            <span className="tabular-nums">
              <Skeleton loading={loading}>
                Balance:{" "}
                {disconnected || receive.balance === undefined
                  ? "—"
                  : formatAmount(receive.balance, receive.decimals ?? 4)}
              </Skeleton>
            </span>
          )}
        </div>
        <span className="sr-only" aria-live="polite">
          {!loading && amountOut > 0
            ? `You receive about ${formatAmount(amountOut, outDecimals)} ${receive.symbol}`
            : ""}
        </span>
      </motion.div>
    </motion.div>
  );
}
