"use client";
import {
  useEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type PointerEvent,
} from "react";
import { AnimatePresence, motion } from "motion/react";
import { RollingDigits } from "./candlestick-chart-parts";
import { formatTime, springTo, type Candle } from "./candlestick-chart-utils";

const CARD_HEIGHT = 50;
const GAP = 14;
const TAG_HEIGHT = 22;
const FADE = { duration: 0.15, ease: [0.23, 1, 0.32, 1] } as const;

/** Pointer glide in seconds. Keyboard steps use 0, so held keys never lag. */
export const GLIDE = 0.18;

/** Mouse, touch and keyboard selection of one candle. */
export function useCandlePointer({
  candles,
  enabled,
  left,
  plotWidth,
  onCandleChange,
}: {
  candles: Candle[];
  enabled: boolean;
  /** Width of the price axis before the plot. */
  left: number;
  plotWidth: number;
  onCandleChange?: (candle: Candle | null) => void;
}) {
  const [time, setTime] = useState<number | null>(null);
  const [keyboard, setKeyboard] = useState(false);
  const dragging = useRef(false);
  const activeIndex =
    enabled && time !== null
      ? candles.findIndex((candle) => candle.time === time)
      : -1;

  // The chosen candle can go away: new data, or the oldest one dropping off.
  // Forget it, so it is not selected again if it comes back later.
  const [losses, setLosses] = useState(0);
  const reported = useRef(0);
  if (time !== null && activeIndex < 0) {
    setTime(null);
    setLosses(losses + 1);
  }
  useEffect(() => {
    if (reported.current === losses) return;
    reported.current = losses;
    onCandleChange?.(null);
  }, [losses, onCandleChange]);

  const select = (index: number) => {
    const candle = candles[index] ?? null;
    if ((candle?.time ?? null) === time) return;
    setTime(candle?.time ?? null);
    onCandleChange?.(candle);
  };
  const clear = () => {
    dragging.current = false;
    select(-1);
  };
  const moveTo = (event: PointerEvent<HTMLDivElement>) => {
    const rect = event.currentTarget.getBoundingClientRect();
    if (plotWidth <= 0 || candles.length === 0) return;
    const x = Math.min(
      Math.max(event.clientX - rect.left - left, 0),
      plotWidth - 1,
    );
    setKeyboard(false);
    select(Math.floor((x / plotWidth) * candles.length));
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
      const last = candles.length - 1;
      if (!enabled || last < 0) return;
      const current = activeIndex < 0 ? last : activeIndex;
      const next = {
        ArrowLeft: Math.max(0, current - 1),
        ArrowRight: activeIndex < 0 ? last : Math.min(last, current + 1),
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

/** Dashed price line with its tag on the axis: live, or on the chosen candle. */
export function PriceMarker({
  price,
  y,
  left,
  rolling,
  duration,
  priceFormatter,
}: {
  /** Price on the tag, or null to hide the line. */
  price: number | null;
  y: number;
  left: number;
  /** Roll the digits; off while scrubbing so the tag reads at once. */
  rolling: boolean;
  /** Seconds the line takes to move. */
  duration: number;
  priceFormatter: (value: number) => string;
}) {
  return (
    <AnimatePresence>
      {price !== null ? (
        <motion.div
          key="marker"
          data-slot="price-marker"
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0"
          initial={{ opacity: 0, y }}
          animate={{ opacity: 1, y }}
          exit={{ opacity: 0 }}
          transition={{ y: springTo(duration), opacity: FADE }}
        >
          <div
            className="border-muted-foreground/60 absolute right-0 border-t border-dashed"
            style={{ left }}
          />
          <div
            className="bg-foreground text-background absolute left-0 flex items-center justify-center rounded-full text-[11px] font-medium tabular-nums"
            style={{
              width: left - 6,
              height: TAG_HEIGHT,
              top: -TAG_HEIGHT / 2,
            }}
          >
            {rolling ? (
              <RollingDigits value={price} formatter={priceFormatter} />
            ) : (
              priceFormatter(price)
            )}
          </div>
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}

/** Dot, drop line and card on the chosen candle. */
export function PointerLayer({
  candle,
  x,
  y,
  width,
  height,
  step,
  duration,
  priceFormatter,
}: {
  candle: Candle | null;
  x: number;
  y: number;
  width: number;
  height: number;
  step: number;
  /** Seconds the pointer takes to reach the next candle. */
  duration: number;
  priceFormatter: (value: number) => string;
}) {
  return (
    <AnimatePresence>
      {candle ? (
        <motion.div
          key="pointer"
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={FADE}
        >
          <div
            className="absolute inset-x-0 top-0 overflow-hidden"
            style={{ height }}
          >
            <motion.div
              className="border-muted-foreground/60 absolute top-0 -left-px h-full border-l border-dashed"
              initial={{ x, y }}
              animate={{ x, y }}
              transition={springTo(duration)}
            />
          </div>
          <motion.div
            data-slot="pointer-dot"
            className="absolute top-0 left-0"
            initial={{ x, y }}
            animate={{ x, y }}
            transition={springTo(duration)}
          >
            <span className="bg-card absolute -top-1.5 -left-1.5 h-3 w-3 rounded-full border-[3px] border-(--cc-pointer)" />
          </motion.div>
          <CandleCard
            date={formatTime(candle.time, step, "full")}
            price={priceFormatter(candle.close)}
            x={x}
            y={y}
            width={width}
            duration={duration}
          />
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}

function CandleCard({
  date,
  price,
  x,
  y,
  width,
  duration,
}: {
  date: string;
  price: string;
  x: number;
  y: number;
  width: number;
  duration: number;
}) {
  // Sized from its text, so it can glide to the other side near an edge.
  const cardWidth = Math.ceil(
    Math.max(date.length * 6.2, price.length * 8.6) + 24,
  );
  const wanted = x - GAP - cardWidth;
  const cardX = Math.max(
    0,
    wanted >= 0 ? wanted : Math.min(x + GAP, width - cardWidth),
  );
  const cardY = y - GAP - CARD_HEIGHT >= 0 ? y - GAP - CARD_HEIGHT : y + GAP;
  return (
    <motion.div
      data-slot="candle-card"
      className="bg-popover text-popover-foreground shadow-foreground/10 absolute top-0 left-0 z-20 flex flex-col justify-center gap-0.5 rounded-xl px-3 whitespace-nowrap tabular-nums shadow-lg"
      style={{ width: cardWidth, height: CARD_HEIGHT }}
      initial={{ x: cardX, y: cardY }}
      animate={{ x: cardX, y: cardY }}
      transition={springTo(duration)}
    >
      <span className="text-muted-foreground text-[11px]">{date}</span>
      <span className="text-sm font-semibold">{price}</span>
    </motion.div>
  );
}
