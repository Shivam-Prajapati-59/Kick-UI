"use client";

import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Popover } from "radix-ui";
import { ColorPicker } from "@/components/custom/ColorPicker";
import { CopyIcon } from "@/components/custom/CopyIcon";

const EASE_OUT = [0.23, 1, 0.32, 1] as const;
const PILL =
  "text-muted-foreground flex h-9 items-center gap-2 rounded-full px-3 text-[13px] font-medium transition-[color,background-color,scale] duration-150 motion-reduce:transition-none";

/** Colour dot that opens our color picker. */
function ColorDot({
  label,
  value,
  onOpen,
  onChange,
}: {
  label: string;
  value: string;
  onOpen: () => void;
  onChange: (value: string) => void;
}) {
  const [open, setOpen] = useState(false);
  return (
    <Popover.Root
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (next) onOpen();
      }}
    >
      <Popover.Trigger
        aria-label={label}
        title={label}
        className="focus-visible:outline-ring relative h-6 w-6 cursor-pointer rounded-full inset-ring inset-ring-black/15 transition-[scale] duration-150 outline-none before:absolute before:-inset-1 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-solid active:scale-[0.97] motion-reduce:transition-none"
        style={{ backgroundColor: value }}
      />
      <AnimatePresence>
        {open ? (
          <Popover.Portal forceMount>
            <Popover.Content
              asChild
              forceMount
              side="bottom"
              align="end"
              sideOffset={10}
              collisionPadding={8}
              aria-label={label}
              className="z-50 origin-(--radix-popover-content-transform-origin) outline-none"
            >
              <motion.div
                initial={{ opacity: 0, scale: 0.97 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{
                  opacity: 0,
                  scale: 0.97,
                  transition: { duration: 0.15, ease: EASE_OUT },
                }}
                transition={{ duration: 0.2, ease: EASE_OUT }}
              >
                <ColorPicker value={value} onValueChange={onChange} />
              </motion.div>
            </Popover.Content>
          </Popover.Portal>
        ) : null}
      </AnimatePresence>
    </Popover.Root>
  );
}

const SLOT =
  "focus-visible:outline-ring flex h-7 w-14 sm:w-[72px] cursor-pointer items-center justify-center gap-1.5 rounded-full outline-none transition-[color,background-color,scale] duration-150 focus-visible:outline-2 focus-visible:outline-solid active:scale-[0.97] motion-reduce:transition-none";

/** Copies the custom colours as props, ready to paste on the chart. */
function CopyColors({ up, down }: { up: string; down: string }) {
  const code = `upColor="${up}" downColor="${down}"`;
  const [copiedCode, setCopiedCode] = useState("");
  // A new colour brings "Copy" back at once.
  const copied = copiedCode === code;

  useEffect(() => {
    if (!copiedCode) return;
    const timer = setTimeout(() => setCopiedCode(""), 2000);
    return () => clearTimeout(timer);
  }, [copiedCode]);

  return (
    <button
      type="button"
      title={code}
      aria-label={copied ? "Copied" : "Copy the custom colours as props"}
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(code);
          setCopiedCode(code);
        } catch {
          // Clipboard unavailable; the colours stay readable in the picker.
        }
      }}
      className={`${SLOT} bg-foreground text-background`}
    >
      <CopyIcon copied={copied} className="size-3.5 max-sm:hidden" />
      {copied ? "Copied" : "Copy"}
    </button>
  );
}

/** Palette and custom colour row shared by the chart demos. */
export function ChartPaletteBar<T extends string>({
  palettes,
  prefix,
  value,
  onValueChange,
  custom,
  onCustomChange,
}: {
  palettes: Record<T, string>;
  /** Prefix of the chart's colour variables: "cc" for --cc-up. */
  prefix: string;
  value: T | "custom";
  onValueChange: (value: T | "custom") => void;
  custom: { up: string; down: string };
  onCustomChange: (custom: { up: string; down: string }) => void;
}) {
  const changeCustom = (next: Partial<typeof custom>) => {
    onCustomChange({ ...custom, ...next });
    onValueChange("custom");
  };
  return (
    <div
      role="group"
      aria-label="Chart colours"
      className="flex flex-wrap items-center justify-center gap-1 max-sm:w-full"
    >
      <div className="flex min-w-[196px] max-sm:flex-1">
        {(Object.keys(palettes) as T[]).map((name) => (
          <button
            key={name}
            type="button"
            aria-label={name}
            title={name}
            aria-pressed={value === name}
            onClick={() => onValueChange(name)}
            className={`${palettes[name]} hover:bg-muted/60 aria-pressed:bg-muted focus-visible:outline-ring flex h-9 w-[30px] cursor-pointer items-center justify-center gap-0.5 rounded-full transition-[background-color,scale] duration-150 outline-none focus-visible:outline-2 focus-visible:outline-solid active:scale-[0.97] motion-reduce:transition-none max-sm:w-auto max-sm:flex-1`}
          >
            <span
              className="h-4 w-1.5 rounded-full"
              style={{
                backgroundColor: `var(--${prefix}-line, var(--${prefix}-up))`,
              }}
            />
            <span
              className="h-4 w-1.5 rounded-full"
              style={{ backgroundColor: `var(--${prefix}-down)` }}
            />
          </button>
        ))}
      </div>
      <div
        className={`${PILL} pr-1 pl-2 max-sm:gap-1.5 ${value === "custom" ? "bg-muted text-foreground" : ""}`}
      >
        <ColorDot
          label="Up colour"
          value={custom.up}
          onOpen={() => onValueChange("custom")}
          onChange={(up) => changeCustom({ up })}
        />
        <ColorDot
          label="Down colour"
          value={custom.down}
          onOpen={() => onValueChange("custom")}
          onChange={(down) => changeCustom({ down })}
        />
        {value === "custom" ? (
          <CopyColors up={custom.up} down={custom.down} />
        ) : (
          <button
            type="button"
            onClick={() => onValueChange("custom")}
            className={`${SLOT} hover:text-foreground`}
          >
            Custom
          </button>
        )}
      </div>
    </div>
  );
}
