"use client";

import { ArrowDownUp, ChevronDown, Wallet } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import type { Ref } from "react";

import { cn } from "@/lib/utils";

import {
  PuzzleTab,
  RollingNumber,
  Skeleton,
  TokenLogo,
} from "./snap-swap-parts";
import {
  amountTextSize,
  EXPIRIES,
  FLIP_PIECE,
  FLIP_SPRING,
  FOCUS,
  formatAmount,
  formatUsd,
  parseDecimalInput,
  PIECE,
  plainNumber,
  SPRING,
  type SnapSwapMode,
  type SnapSwapToken,
} from "./snap-swap-utils";

export function PayBlock({
  pay,
  amount,
  usdIn,
  flips,
  locked,
  loading,
  disconnected,
  insufficient,
  triggerRef,
  onAmount,
  onFill,
  onPick,
  onFlip,
}: {
  pay: SnapSwapToken;
  amount: string;
  usdIn: number;
  flips: number;
  locked: boolean;
  loading: boolean;
  disconnected: boolean;
  insufficient: boolean;
  triggerRef: Ref<HTMLButtonElement>;
  onAmount: (value: string) => void;
  onFill: (fraction: number) => void;
  onPick: () => void;
  onFlip: () => void;
}) {
  const showBalance = pay.balance !== undefined || loading || disconnected;
  const noChips = locked || disconnected;

  return (
    <motion.div
      variants={PIECE}
      className="relative z-30 rounded-[14px] p-3.5 pt-4 text-neutral-950 dark:brightness-[0.88]"
      style={{ backgroundColor: "var(--ss-pay)" }}
    >
      {/* Balance and Half/Max sit up top, clear of the flip button. */}
      <div className="flex items-center justify-between gap-2">
        <p className="text-[13px] font-medium opacity-85">You pay</p>
        {showBalance && (
          <div className="flex shrink-0 items-center gap-1.5 text-[14px] text-neutral-950/80">
            <span className="flex items-center gap-1 whitespace-nowrap tabular-nums">
              <Wallet className="size-3.5" aria-hidden="true" />
              <span className="sr-only">Balance</span>
              <Skeleton loading={loading}>
                {disconnected || pay.balance === undefined
                  ? "—"
                  : formatAmount(pay.balance, pay.decimals ?? 4)}
              </Skeleton>
            </span>
            <button
              type="button"
              onClick={() => onFill(0.5)}
              disabled={noChips}
              className={cn(
                "rounded-full bg-neutral-950/10 px-2 py-0.5 text-[13px] font-medium transition-[scale,background-color,color] duration-100 ease-out hover:bg-neutral-950/15 active:scale-[0.97] disabled:pointer-events-none disabled:opacity-50",
                FOCUS,
              )}
            >
              Half
            </button>
            <button
              type="button"
              onClick={() => onFill(1)}
              disabled={noChips}
              className={cn(
                "rounded-full bg-neutral-950/10 px-2 py-0.5 text-[13px] font-medium transition-[scale,background-color,color] duration-100 ease-out hover:bg-neutral-950/15 active:scale-[0.97] disabled:pointer-events-none disabled:opacity-50",
                FOCUS,
              )}
            >
              Max
            </button>
          </div>
        )}
      </div>
      <div className="mt-2 flex items-center gap-3">
        <div className="relative min-w-0 flex-1">
          <input
            value={amount}
            onChange={(e) => {
              const next = parseDecimalInput(e.target.value);
              if (next !== null) onAmount(next);
            }}
            readOnly={locked}
            disabled={loading}
            inputMode="decimal"
            autoComplete="off"
            placeholder="0"
            aria-label={`${pay.symbol} amount to pay`}
            className={cn(
              "block w-full min-w-0 bg-transparent text-left leading-none font-semibold tracking-tighter tabular-nums outline-none placeholder:opacity-40",
              amountTextSize(amount || "0"),
              "transition-[font-size] duration-200 ease-out",
              insufficient && "text-red-700",
              loading && "invisible",
            )}
          />
          {loading && (
            <span
              aria-hidden
              className="absolute top-1/2 left-0 h-9 w-28 -translate-y-1/2 animate-pulse rounded-lg bg-neutral-950/10 motion-reduce:animate-none"
            />
          )}
        </div>
        <button
          ref={triggerRef}
          type="button"
          onClick={onPick}
          disabled={locked}
          aria-haspopup="dialog"
          aria-label={`Change pay token, currently ${pay.symbol}`}
          className={cn(
            "flex h-8 shrink-0 items-center gap-1.5 rounded-full bg-neutral-950/10 px-2.5 text-sm font-semibold transition-[scale,background-color,color] duration-100 ease-out active:scale-[0.97] disabled:pointer-events-none disabled:opacity-50",
            FOCUS,
          )}
        >
          <TokenLogo token={pay} className="size-5" />
          <span>{pay.symbol}</span>
          <ChevronDown className="size-3.5 opacity-60" />
        </button>
      </div>
      <div className="mt-1.5 flex justify-end text-[14px] text-neutral-950/80">
        <div className="truncate tabular-nums">
          <Skeleton loading={loading}>{formatUsd(usdIn)}</Skeleton>
        </div>
      </div>
      {/* Flip button, centred on the seam below the Pay block */}
      <motion.button
        type="button"
        onClick={onFlip}
        disabled={locked}
        variants={FLIP_PIECE}
        whileTap={locked ? undefined : { scale: 0.97 }}
        aria-label="Switch pay and receive tokens"
        className={cn(
          "absolute bottom-0 left-1/2 z-40 mb-[-1px] grid size-11 -translate-x-1/2 translate-y-1/2 place-items-center rounded-[12px] bg-neutral-950 text-white ring-2 ring-[var(--ss-frame)] transition-colors duration-100 ease-out hover:bg-neutral-800 disabled:pointer-events-none disabled:opacity-50",
          FOCUS,
        )}
      >
        <motion.span
          animate={{ rotate: flips * 180 }}
          transition={FLIP_SPRING}
          className="grid place-items-center"
        >
          <ArrowDownUp className="size-5" />
        </motion.span>
      </motion.button>
    </motion.div>
  );
}

export function ReceiveBlock({
  uid,
  paySymbol,
  receive,
  receiveAmountText,
  amountOut,
  locked,
  loading,
  hasAmount,
  quoteLoading,
  mode,
  marketRate,
  limitInput,
  vsMarket,
  expiry,
  triggerRef,
  onLimitInput,
  onExpiry,
  onPick,
}: {
  uid: string;
  paySymbol: string;
  receive: SnapSwapToken;
  receiveAmountText: string;
  amountOut: number;
  locked: boolean;
  loading: boolean;
  hasAmount: boolean;
  quoteLoading: boolean;
  mode: SnapSwapMode;
  marketRate: number;
  limitInput: string | null;
  vsMarket: number;
  expiry: "1h" | "1d" | "7d";
  triggerRef: Ref<HTMLButtonElement>;
  onLimitInput: (raw: string) => void;
  onExpiry: (expiry: "1h" | "1d" | "7d") => void;
  onPick: () => void;
}) {
  return (
    <motion.div
      variants={PIECE}
      className="relative z-20 rounded-[14px] p-3.5 text-neutral-950 dark:brightness-[0.88]"
      style={{ backgroundColor: "var(--ss-receive)" }}
    >
      <p className="text-[13px] font-medium opacity-85">You receive</p>

      <div className="mt-2 flex items-center gap-3">
        <p
          className={cn(
            "min-w-0 flex-1 text-left leading-none font-semibold tracking-tighter tabular-nums transition-opacity duration-150",
            amountTextSize(receiveAmountText),
            "transition-[font-size] duration-200 ease-out",
            quoteLoading
              ? "opacity-60"
              : !hasAmount || amountOut === 0
                ? "opacity-40"
                : "",
          )}
        >
          <Skeleton loading={loading}>
            <RollingNumber value={receiveAmountText} />
          </Skeleton>
        </p>
        <button
          ref={triggerRef}
          type="button"
          onClick={onPick}
          disabled={locked}
          aria-haspopup="dialog"
          aria-label={`Change receive token, currently ${receive.symbol}`}
          className={cn(
            "flex h-8 shrink-0 items-center gap-1.5 rounded-full bg-neutral-950/10 px-2.5 text-sm font-semibold transition-[scale,background-color,color] duration-100 ease-out active:scale-[0.97] disabled:pointer-events-none disabled:opacity-50",
            FOCUS,
          )}
        >
          <TokenLogo token={receive} className="size-5" />
          <span>{receive.symbol}</span>
          <ChevronDown className="size-3.5 opacity-60" />
        </button>
      </div>
      <div className="mt-1.5 flex items-center justify-between gap-3 text-[14px] text-neutral-950/80">
        <span />
        <div className="truncate tabular-nums">
          <Skeleton loading={loading}>
            <RollingNumber value={formatUsd(amountOut * receive.price)} />
          </Skeleton>
        </div>
      </div>

      <AnimatePresence>
        {mode === "limit" && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={SPRING}
            className="mt-2 overflow-hidden"
          >
            <div className="flex items-center gap-2 rounded-full bg-neutral-950/10 px-3 py-1.5 text-[13px]">
              <span className="opacity-80">At price</span>
              <input
                value={limitInput ?? plainNumber(marketRate)}
                onChange={(e) => {
                  const next = parseDecimalInput(e.target.value);
                  if (next !== null) onLimitInput(next);
                }}
                readOnly={locked}
                disabled={loading}
                inputMode="decimal"
                aria-label={`Limit price in ${receive.symbol} per ${paySymbol}`}
                className="min-w-0 flex-1 bg-transparent text-right font-semibold tabular-nums outline-none"
              />
              <span className="opacity-80">{receive.symbol}</span>
              <span
                className={cn(
                  "font-medium tabular-nums",
                  vsMarket > 0
                    ? "text-emerald-900"
                    : vsMarket < 0
                      ? "text-red-900"
                      : "opacity-70",
                )}
              >
                {vsMarket >= 0 ? "+" : ""}
                {vsMarket.toFixed(2)}%
              </span>
            </div>
            <div className="mt-2 flex items-center justify-between gap-2 text-[13px]">
              <span className="opacity-80">Expires</span>
              <div className="flex gap-1">
                {EXPIRIES.map((option) => {
                  const active = expiry === option;
                  return (
                    <button
                      key={option}
                      type="button"
                      aria-pressed={active}
                      disabled={locked}
                      onClick={() => onExpiry(option)}
                      className={cn(
                        "relative rounded-full px-2 py-0.5 text-[13px] font-medium transition-[scale,background-color,color] duration-100 ease-out active:scale-[0.97] disabled:pointer-events-none disabled:opacity-50",
                        FOCUS,
                        active ? "text-white" : "text-neutral-950/85",
                      )}
                    >
                      {active && (
                        <motion.span
                          layoutId={`ss-expiry-${uid}`}
                          transition={SPRING}
                          className="absolute inset-0 rounded-full bg-neutral-950"
                        />
                      )}
                      <span className="relative">{option}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
      <PuzzleTab color="var(--ss-receive)" at="58%" size={70} />
    </motion.div>
  );
}
