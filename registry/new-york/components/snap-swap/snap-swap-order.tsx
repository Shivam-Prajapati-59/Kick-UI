"use client";

import { Pencil } from "lucide-react";
import { motion } from "motion/react";
import { useRef } from "react";

import { cn } from "@/lib/utils";

import { PuzzleTab } from "./snap-swap-parts";
import {
  FOCUS,
  parseDecimalInput,
  PIECE_LEFT,
  PIECE_RIGHT,
  SLIPPAGE_PRESETS,
  SPRING,
  type SnapSwapMode,
} from "./snap-swap-utils";

export function TopRow({
  uid,
  mode,
  slippage,
  slippageMode,
  customSlippage,
  locked,
  loading,
  onMode,
  onAuto,
  onPreset,
  onCustom,
  onCustomBlur,
  onCustomOpen,
}: {
  uid: string;
  mode: SnapSwapMode;
  slippage: number;
  slippageMode: "auto" | "preset" | "custom";
  customSlippage: string;
  locked: boolean;
  loading: boolean;
  onMode: (mode: SnapSwapMode) => void;
  onAuto: () => void;
  onPreset: (preset: number) => void;
  onCustom: (raw: string) => void;
  onCustomBlur: () => void;
  onCustomOpen: () => void;
}) {
  const slippageInputRef = useRef<HTMLInputElement>(null);

  return (
    <div className="relative z-40 grid grid-cols-2 gap-0.5">
      {/* Order */}
      <motion.div
        variants={PIECE_LEFT}
        className="relative z-[1] rounded-[14px] rounded-br-none p-3 pr-5 text-neutral-950 dark:brightness-[0.88]"
        style={{ backgroundColor: "var(--ss-order)" }}
      >
        <p id={`${uid}-order`} className="text-[13px] font-medium opacity-85">
          Order
        </p>
        <div
          role="radiogroup"
          aria-labelledby={`${uid}-order`}
          onKeyDown={(event) => {
            const keys = ["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"];
            if (!keys.includes(event.key)) return;
            event.preventDefault();
            const next = mode === "market" ? "limit" : "market";
            onMode(next);
            event.currentTarget
              .querySelector<HTMLButtonElement>(`[data-mode="${next}"]`)
              ?.focus();
          }}
          className="relative mt-2 flex items-center gap-0.5 rounded-full bg-neutral-950/10 p-1"
        >
          {(["market", "limit"] as const).map((item) => (
            <button
              key={item}
              type="button"
              role="radio"
              data-mode={item}
              aria-checked={mode === item}
              tabIndex={mode === item ? 0 : -1}
              aria-label={item === "market" ? "Market order" : "Limit order"}
              disabled={locked}
              onClick={() => onMode(item)}
              className={cn(
                "relative flex-1 rounded-full px-3 py-1 text-[13px] font-medium transition-[scale,background-color,color] duration-100 ease-out active:scale-[0.97] disabled:pointer-events-none disabled:opacity-50",
                FOCUS,
              )}
            >
              {mode === item && (
                <motion.span
                  layoutId={`ss-tab-${uid}`}
                  transition={SPRING}
                  className="absolute inset-0 rounded-full bg-neutral-950"
                />
              )}
              <span
                className={cn(
                  "relative",
                  mode === item ? "text-white" : "text-neutral-950/75",
                )}
              >
                {item === "market" ? "Market" : "Limit"}
              </span>
            </button>
          ))}
        </div>
        <PuzzleTab color="var(--ss-order)" at="38%" size={70} />
      </motion.div>

      {/* Slippage */}
      <motion.div
        variants={PIECE_RIGHT}
        className="relative z-[2] rounded-[14px] rounded-bl-none p-3 text-neutral-950 dark:brightness-[0.88]"
        style={{ backgroundColor: "var(--ss-slippage)" }}
      >
        <div className="flex items-center justify-between gap-2">
          <p className="text-[13px] font-medium opacity-85">Slippage</p>
          <span className="text-[13px] font-semibold whitespace-nowrap tabular-nums">
            {slippage}%
          </span>
        </div>
        <div className="mt-2 flex items-center gap-0.5">
          <button
            type="button"
            aria-pressed={slippageMode === "auto"}
            disabled={locked}
            onClick={onAuto}
            className={cn(
              "relative rounded-full px-1.5 py-0.5 text-[13px] font-medium transition-[scale,background-color,color] duration-100 ease-out active:scale-[0.97] disabled:pointer-events-none disabled:opacity-50",
              FOCUS,
              slippageMode === "auto" ? "text-white" : "text-neutral-950/85",
            )}
          >
            {slippageMode === "auto" && (
              <motion.span
                layoutId={`ss-slip-${uid}`}
                transition={SPRING}
                className="absolute inset-0 rounded-full bg-neutral-950"
              />
            )}
            <span className="relative">Auto</span>
          </button>
          {SLIPPAGE_PRESETS.map((preset) => {
            const active = slippageMode === "preset" && slippage === preset;
            return (
              <button
                key={preset}
                type="button"
                aria-pressed={active}
                disabled={locked}
                onClick={() => onPreset(preset)}
                className={cn(
                  "relative rounded-full px-1.5 py-0.5 text-[13px] font-medium transition-[scale,background-color,color] duration-100 ease-out active:scale-[0.97] disabled:pointer-events-none disabled:opacity-50",
                  FOCUS,
                  active ? "text-white" : "text-neutral-950/85",
                )}
              >
                {active && (
                  <motion.span
                    layoutId={`ss-slip-${uid}`}
                    transition={SPRING}
                    className="absolute inset-0 rounded-full bg-neutral-950"
                  />
                )}
                <span className="relative">{preset}</span>
              </button>
            );
          })}
          {slippageMode === "custom" ? (
            <span className="relative inline-flex items-center rounded-full px-1.5 py-0.5 text-[13px] font-medium">
              <motion.span
                layoutId={`ss-slip-${uid}`}
                transition={SPRING}
                className="absolute inset-0 rounded-full bg-neutral-950"
              />
              <input
                ref={slippageInputRef}
                readOnly={locked}
                disabled={loading}
                value={customSlippage}
                onChange={(e) => {
                  const raw = parseDecimalInput(e.target.value);
                  if (raw === null) return;
                  onCustom(raw);
                }}
                onBlur={onCustomBlur}
                inputMode="decimal"
                aria-label="Custom slippage percent"
                className={cn(
                  "relative w-10 bg-transparent text-center text-white tabular-nums outline-none",
                  FOCUS,
                )}
              />
            </span>
          ) : (
            <button
              type="button"
              aria-pressed={false}
              disabled={locked}
              aria-label="Custom slippage"
              title="Custom slippage"
              onClick={() => {
                onCustomOpen();
                requestAnimationFrame(() => {
                  slippageInputRef.current?.focus();
                  slippageInputRef.current?.select();
                });
              }}
              className={cn(
                "relative grid size-6 place-items-center rounded-full text-neutral-950/85 transition-[scale,background-color,color] duration-100 ease-out hover:bg-neutral-950/10 active:scale-[0.97]",
                FOCUS,
              )}
            >
              <Pencil className="size-3.5" aria-hidden="true" />
            </button>
          )}
        </div>
        <PuzzleTab color="var(--ss-slippage)" side="left" at="22px" size={20} />
      </motion.div>
    </div>
  );
}
