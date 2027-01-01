"use client";
import { useEffect, useState, type CSSProperties } from "react";
import { ChevronDown } from "lucide-react";
import {
  animate,
  motion,
  motionValue,
  useReducedMotion,
  useTransform,
} from "motion/react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { TimeframeTabs } from "@/components/ui/timeframe-tabs";
import { cn } from "@/lib/utils";
import { formatPrice } from "./candlestick-chart-utils";

const DIGITS = ["0", "1", "2", "3", "4", "5", "6", "7", "8", "9"];

function DigitColumn({ digit }: { digit: number }) {
  const reduced = useReducedMotion() ?? false;
  const [progress] = useState(() => motionValue(digit));
  const y = useTransform(progress, (value) => `${-value * 10}%`);
  useEffect(() => {
    if (reduced) {
      progress.set(digit);
      return;
    }
    const control = animate(progress, digit, {
      type: "spring",
      visualDuration: 0.25,
      bounce: 0,
    });
    return () => control.stop();
  }, [digit, reduced, progress]);
  return (
    <span className="relative inline-block h-[1em] leading-none tabular-nums">
      <span className="invisible block">0</span>
      <span className="absolute top-0 left-0 h-[1em] w-full overflow-hidden">
        <motion.span
          className="absolute top-0 left-0 flex w-full flex-col items-center"
          style={{ y }}
        >
          {DIGITS.map((digitValue) => (
            <span
              key={digitValue}
              className="block h-[1em] w-full text-center leading-none"
            >
              {digitValue}
            </span>
          ))}
        </motion.span>
      </span>
    </span>
  );
}

/** Rolling digit price; screen readers get the plain formatted number once. */
export function RollingDigits({
  value,
  formatter = formatPrice,
  className,
}: {
  /** Number to display. */
  value: number;
  /** Price string formatter. */
  formatter?: (value: number) => string;
  /** Extra class name merged onto the root. */
  className?: string;
}) {
  const text = formatter(value);
  return (
    <span
      className={cn(
        "inline-flex items-baseline leading-none tabular-nums",
        className,
      )}
    >
      <span className="sr-only">{text}</span>
      <span aria-hidden="true" className="inline-flex items-baseline">
        {Array.from(text).map((character, index) => {
          const digit =
            character >= "0" && character <= "9" ? Number(character) : null;
          return digit === null ? (
            <span key={index} className="inline-block leading-none">
              {character}
            </span>
          ) : (
            <DigitColumn key={index} digit={digit} />
          );
        })}
      </span>
    </span>
  );
}

/** Tinted pill with the percent change and its direction. */
export function ChangeBadge({
  pct,
}: {
  /** Percent difference (signed). */
  pct: number;
}) {
  const isUp = pct >= 0;
  return (
    <span
      data-slot="change-badge"
      className="inline-flex h-6 items-center gap-1 rounded-full bg-[color-mix(in_oklab,var(--tone)_14%,transparent)] px-2 text-xs font-medium whitespace-nowrap text-[color-mix(in_oklab,var(--tone)_65%,var(--color-foreground))] tabular-nums"
      style={
        { "--tone": isUp ? "var(--cc-up)" : "var(--cc-down)" } as CSSProperties
      }
    >
      <svg
        aria-hidden="true"
        viewBox="0 0 8 6"
        className={cn("h-1.5 w-2 fill-(--tone)", !isUp && "rotate-180")}
      >
        <path d="M4 0 8 6H0Z" />
      </svg>
      <span className="sr-only">{isUp ? "Up" : "Down"}</span>
      {Math.abs(pct).toFixed(2)}%
    </span>
  );
}

/** Pill tabs where there is room, one dropdown where there is not. */
export function TimeframePicker({
  items,
  value,
  onValueChange,
}: {
  /** Timeframes in order. */
  items: string[];
  /** Selected timeframe. */
  value: string;
  /** Called with the picked timeframe. */
  onValueChange: (value: string) => void;
}) {
  return (
    <>
      <TimeframeTabs
        items={items}
        value={value}
        onValueChange={onValueChange}
        label="Chart timeframe"
        className="[&_[aria-selected=false]>span]:text-muted-foreground [&_[aria-selected=true]>span]:text-background [&_[role=tab]]:bg-muted [&_[role=tab]>div]:bg-foreground hidden rounded-none border-0 p-0 @xl:inline-flex [&_[aria-selected=true]]:z-[1] [&_[role=tab]]:rounded-full [&_[role=tab]]:px-3 [&_[role=tab]]:py-1.5 [&_[role=tab]]:text-xs [&_[role=tab]>div]:rounded-full [&_[role=tablist]]:gap-1.5"
      />
      <DropdownMenu>
        <DropdownMenuTrigger
          aria-label={`Chart timeframe, ${value}`}
          className="group bg-muted text-foreground focus-visible:outline-ring flex h-9 cursor-pointer items-center gap-1.5 rounded-full pr-3 pl-3.5 text-sm font-medium transition-[scale] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-solid active:scale-[0.97] motion-reduce:transition-none @xl:hidden"
        >
          {value}
          <ChevronDown className="text-muted-foreground h-4 w-4 transition-transform duration-200 group-aria-expanded:rotate-180 motion-reduce:transition-none" />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="min-w-28">
          <DropdownMenuRadioGroup value={value} onValueChange={onValueChange}>
            {items.map((item) => (
              <DropdownMenuRadioItem
                key={item}
                value={item}
                className="aria-checked:bg-accent min-h-9 cursor-pointer aria-checked:font-medium"
              >
                {item}
              </DropdownMenuRadioItem>
            ))}
          </DropdownMenuRadioGroup>
        </DropdownMenuContent>
      </DropdownMenu>
    </>
  );
}

/** Live dot or reconnecting indicator beside the symbol. */
export function LiveDot({
  live,
  status,
}: {
  /** Whether the feed is live. */
  live: boolean;
  /** Current chart status. */
  status: "ready" | "loading" | "reconnecting" | "failed";
}) {
  if (status === "reconnecting") {
    return (
      <span className="text-muted-foreground inline-flex items-center gap-1.5 text-xs whitespace-nowrap">
        <span
          aria-hidden="true"
          className="bg-muted-foreground h-2 w-2 rounded-full"
        />
        Reconnecting
      </span>
    );
  }
  if (!live || status !== "ready") return null;
  return (
    <span className="inline-flex items-center">
      <span className="relative flex h-2 w-2" aria-hidden="true">
        <span
          className="absolute inline-flex h-full w-full animate-ping rounded-full opacity-60 motion-reduce:animate-none"
          style={{ backgroundColor: "var(--cc-up)" }}
        />
        <span
          className="relative inline-flex h-2 w-2 rounded-full"
          style={{ backgroundColor: "var(--cc-up)" }}
        />
      </span>
      <span className="sr-only">Live</span>
    </span>
  );
}
