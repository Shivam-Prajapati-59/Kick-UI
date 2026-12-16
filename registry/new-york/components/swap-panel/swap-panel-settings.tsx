"use client";

import { Settings2 } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useRef, useState } from "react";

import { cn } from "@/lib/utils";

import {
  FOCUS,
  sanitizeNumber,
  SLIPPAGE_PRESETS,
  SPRING,
} from "./swap-panel-utils";

export function SlippageSettings({
  uid,
  slippage,
  setSlippage,
  disabled,
}: {
  uid: string;
  slippage: number;
  setSlippage: (value: number) => void;
  disabled?: boolean;
}) {
  const [slippageInput, setSlippageInput] = useState("");
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [wasDisabled, setWasDisabled] = useState(disabled);
  if (wasDisabled !== disabled) {
    setWasDisabled(disabled);
    if (disabled) setSettingsOpen(false);
  }
  const open = settingsOpen && !disabled;
  const settingsRef = useRef<HTMLDivElement>(null);
  const settingsButtonRef = useRef<HTMLButtonElement>(null);

  // Escape / outside click close the settings popover and restore its trigger.
  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: PointerEvent) => {
      if (!settingsRef.current?.contains(event.target as Node)) {
        setSettingsOpen(false);
      }
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      setSettingsOpen(false);
      settingsButtonRef.current?.focus();
    };
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);
  const applyCustomSlippage = () => {
    const value = Number.parseFloat(slippageInput);
    if (Number.isFinite(value) && value > 0 && value <= 50) {
      setSlippage(value);
    } else {
      setSlippageInput(
        (SLIPPAGE_PRESETS as readonly number[]).includes(slippage)
          ? ""
          : String(slippage),
      );
    }
  };

  return (
    <div ref={settingsRef} className="relative">
      <button
        ref={settingsButtonRef}
        type="button"
        onClick={() => setSettingsOpen((prev) => !prev)}
        disabled={disabled}
        aria-label="Swap settings"
        aria-haspopup="dialog"
        aria-expanded={open}
        className={cn(
          "text-muted-foreground hover:bg-muted hover:text-foreground grid size-9 place-items-center rounded-full transition-[transform,background-color,color] duration-100 ease-out active:scale-[0.97] disabled:pointer-events-none disabled:opacity-50",
          FOCUS,
        )}
      >
        <Settings2 className="size-4" />
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            role="dialog"
            aria-label="Swap settings"
            initial={{
              opacity: 0,
              scale: 0.92,
              y: -6,
              filter: "blur(6px)",
            }}
            animate={{
              opacity: 1,
              scale: 1,
              y: 0,
              filter: "blur(0px)",
            }}
            exit={{
              opacity: 0,
              scale: 0.92,
              y: -6,
              filter: "blur(6px)",
            }}
            transition={{
              type: "spring",
              bounce: 0,
              duration: 0.28,
            }}
            className="border-border bg-card absolute top-full right-0 z-20 mt-2 w-64 origin-top-right rounded-2xl border p-4 shadow-[0_12px_32px_-12px_rgba(0,0,0,0.25)]"
          >
            <p className="text-muted-foreground text-[11px] font-medium tracking-[0.14em] uppercase">
              Slippage
            </p>
            <div
              role="group"
              aria-label="Slippage tolerance"
              className="bg-muted relative mt-2 flex rounded-full p-1"
            >
              {SLIPPAGE_PRESETS.map((preset) => {
                const active = slippage === preset && !slippageInput.trim();
                return (
                  <button
                    key={preset}
                    type="button"
                    disabled={disabled}
                    aria-pressed={active}
                    onClick={() => {
                      setSlippage(preset);
                      setSlippageInput("");
                    }}
                    className={cn(
                      "relative flex-1 rounded-full px-2 py-1 text-xs font-medium transition-[transform,background-color,color] duration-100 ease-out active:scale-[0.97] disabled:pointer-events-none disabled:opacity-50",
                      FOCUS,
                    )}
                  >
                    {active && (
                      <motion.span
                        layoutId={`sp-slip-${uid}`}
                        transition={SPRING}
                        className="border-border/70 bg-card dark:bg-muted absolute inset-0 rounded-full border"
                      />
                    )}
                    <span
                      className={cn(
                        "relative",
                        active ? "text-foreground" : "text-muted-foreground",
                      )}
                    >
                      {preset}%
                    </span>
                  </button>
                );
              })}
            </div>
            <label className="border-border/60 bg-muted/50 mt-3 flex items-center gap-2 rounded-full border px-3 py-2">
              <span className="text-muted-foreground text-xs">Custom</span>
              <input
                value={slippageInput}
                onChange={(event) => {
                  const next = sanitizeNumber(event.target.value);
                  if (next !== null) setSlippageInput(next);
                }}
                onBlur={applyCustomSlippage}
                onKeyDown={(event) => {
                  if (event.key === "Enter") applyCustomSlippage();
                }}
                disabled={disabled}
                inputMode="decimal"
                placeholder="0.5"
                aria-label="Custom slippage percentage"
                className="placeholder:text-muted-foreground/50 min-w-0 flex-1 bg-transparent text-right text-xs font-medium tabular-nums outline-none disabled:opacity-50"
              />
              <span className="text-muted-foreground text-xs">%</span>
            </label>
            <p className="text-muted-foreground mt-2 text-[11px] leading-snug">
              Applied to the minimum you receive.
            </p>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
