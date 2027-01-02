"use client";
import {
  useEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type PointerEvent,
} from "react";
import { AnimatePresence, motion } from "motion/react";
import { cn } from "@/lib/utils";
import {
  BOTTOM_SPACE,
  springTo,
  TAG_GAP,
  TAG_HEIGHT,
  type PricePoint,
} from "./price-chart-utils";

const FADE = { duration: 0.15, ease: [0.23, 1, 0.32, 1] } as const;

/** Mouse, touch and keyboard selection of one point. */
export function usePricePointer({
  data,
  enabled,
  left,
  plotWidth,
  onPointChange,
}: {
  data: PricePoint[];
  enabled: boolean;
  /** Width of the price axis before the plot. */
  left: number;
  plotWidth: number;
  onPointChange?: (point: PricePoint | null) => void;
}) {
  const [time, setTime] = useState<number | null>(null);
  const [keyboard, setKeyboard] = useState(false);
  const dragging = useRef(false);
  const activeIndex =
    enabled && time !== null
      ? data.findIndex((point) => point.time === time)
      : -1;

  // The chosen point can go away with new data. Forget it, so it is not
  // selected again if it comes back later.
  const [losses, setLosses] = useState(0);
  const reported = useRef(0);
  if (time !== null && activeIndex < 0) {
    setTime(null);
    setLosses(losses + 1);
  }
  useEffect(() => {
    if (reported.current === losses) return;
    reported.current = losses;
    onPointChange?.(null);
  }, [losses, onPointChange]);

  const select = (index: number) => {
    const point = data[index] ?? null;
    if ((point?.time ?? null) === time) return;
    setTime(point?.time ?? null);
    onPointChange?.(point);
  };
  const clear = () => {
    dragging.current = false;
    select(-1);
  };
  const moveTo = (event: PointerEvent<HTMLDivElement>) => {
    if (plotWidth <= 0 || data.length === 0) return;
    const rect = event.currentTarget.getBoundingClientRect();
    const x = Math.min(
      Math.max(event.clientX - rect.left - left, 0),
      plotWidth,
    );
    setKeyboard(false);
    select(Math.round((x / plotWidth) * (data.length - 1)));
  };

  const handlers = {
    onPointerDown: (event: PointerEvent<HTMLDivElement>) => {
      if (!enabled) return;
      try {
        event.currentTarget.setPointerCapture(event.pointerId);
      } catch {
        // Capture can fail for a pointer that already ended.
      }
      dragging.current = true;
      moveTo(event);
    },
    onPointerMove: (event: PointerEvent<HTMLDivElement>) => {
      if (enabled && (event.pointerType === "mouse" || dragging.current))
        moveTo(event);
    },
    onPointerUp: (event: PointerEvent<HTMLDivElement>) => {
      dragging.current = false;
      if (event.pointerType !== "mouse") clear();
    },
    onPointerCancel: clear,
    onPointerLeave: (event: PointerEvent<HTMLDivElement>) => {
      if (event.pointerType === "mouse" && !dragging.current) clear();
    },
    onBlur: () => {
      if (!dragging.current) clear();
    },
    onKeyDown: (event: KeyboardEvent<HTMLDivElement>) => {
      const last = data.length - 1;
      if (!enabled || last < 0) return;
      const current = activeIndex < 0 ? last : activeIndex;
      const next = {
        ArrowLeft: Math.max(0, current - 1),
        ArrowRight: Math.min(last, current + 1),
        Home: 0,
        End: last,
      }[event.key];
      if (next !== undefined) {
        event.preventDefault();
        setKeyboard(true);
        select(next);
      } else if (event.key === "Escape" && activeIndex >= 0) {
        event.preventDefault();
        clear();
      }
    },
  };
  return { activeIndex, keyboard, handlers };
}

/** Dashed price line, dot and price tag; adds the date while pointing. */
export function PriceMarker({
  x,
  y,
  left,
  width,
  tone,
  tagTone,
  tag,
  tagWidth,
  tagY,
  date,
  duration,
}: {
  x: number;
  y: number;
  left: number;
  width: number;
  /** Colour of the line and the dot. */
  tone: string;
  /** Colour of the tag: up or down. */
  tagTone: string;
  tag: string;
  tagWidth: number;
  /** Where the tag rests; it moves to the top while pointing. */
  tagY: number;
  /** Date of the chosen point, or null at rest. */
  date: string | null;
  /** Seconds to reach the next point; 0 snaps. */
  duration: number;
}) {
  const move = springTo(duration);
  // Centred on the last point, so it reaches a little past the plot.
  const tagX = Math.max(
    Math.min(x - tagWidth / 2, width + 14 - tagWidth),
    left,
  );
  const attached =
    date === null && Math.abs(y - TAG_GAP - TAG_HEIGHT - tagY) < 1;
  const dateWidth = (date?.length ?? 0) * 6.4;
  return (
    <div
      aria-hidden="true"
      data-slot="price-marker"
      className="pointer-events-none absolute inset-0 text-[11px] tabular-nums"
      style={{ color: tone }}
    >
      <motion.div
        className="absolute top-0 h-px [mask-image:linear-gradient(90deg,transparent,#000_70%)] opacity-80"
        style={{
          left,
          backgroundImage:
            "repeating-linear-gradient(90deg, currentColor 0 5px, transparent 5px 9px)",
        }}
        initial={false}
        animate={{ y, width: Math.max(0, x - left) }}
        transition={move}
      />
      <AnimatePresence>
        {date ? (
          <motion.div
            key="date"
            className="absolute inset-0"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={FADE}
          >
            <motion.div
              className="bg-muted-foreground/40 absolute left-0 -ml-px w-px"
              style={{ top: TAG_HEIGHT, bottom: BOTTOM_SPACE - 4 }}
              initial={{ x }}
              animate={{ x }}
              transition={move}
            />
            <motion.span
              className="text-foreground absolute bottom-0 left-0 whitespace-nowrap"
              initial={false}
              animate={{
                x: Math.min(
                  Math.max(x - dateWidth / 2, left),
                  width - dateWidth,
                ),
              }}
              transition={move}
            >
              {date}
            </motion.span>
          </motion.div>
        ) : null}
      </AnimatePresence>
      <motion.div
        data-slot="price-dot"
        className="absolute top-0 left-0"
        initial={false}
        animate={{ x, y }}
        transition={move}
      >
        <span className="absolute -top-[4.5px] -left-[4.5px] h-[9px] w-[9px] rounded-full border-[1.5px] border-current bg-white" />
      </motion.div>
      <motion.div
        data-slot="price-tag"
        className="absolute top-0 left-0 grid place-items-center rounded-[4px] bg-current font-medium"
        style={{ width: tagWidth, height: TAG_HEIGHT, color: tagTone }}
        initial={false}
        animate={{ x: tagX, y: date ? 0 : tagY }}
        transition={move}
      >
        <span className="text-[var(--pc-on,var(--color-card))]">{tag}</span>
        <span
          className={cn(
            "absolute top-full h-1.5 w-1.5 -translate-x-1/2 -translate-y-1 rotate-45 bg-current transition-opacity duration-150",
            !attached && "opacity-0",
          )}
          style={{ left: x - tagX }}
        />
      </motion.div>
    </div>
  );
}
