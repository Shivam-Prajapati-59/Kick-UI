"use client";

import {
  type KeyboardEvent as ReactKeyboardEvent,
  type MouseEvent as ReactMouseEvent,
  type PointerEvent as ReactPointerEvent,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";
import {
  animate,
  motion,
  useInView,
  useMotionValue,
  useReducedMotion,
} from "motion/react";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export interface StackedCarouselProps<T> {
  /** Any data you want to render. One card per item. */
  items: T[];
  /** Renders the content of a single card. */
  renderItem: (item: T, index: number) => ReactNode;
  /** Milliseconds between automatic advances (default: 1800). */
  interval?: number;
  /** Duration in ms of the fly-up animation before the card cycles (default: 400). */
  advanceDelay?: number;
  /** Height of the stack container (default: 220). */
  containerHeight?: number;
  /** Called whenever the stack advances. */
  onAdvance?: (index: number) => void;
  /** Extra classes for the root wrapper. */
  className?: string;
  /** Extra classes applied to every card. */
  cardClassName?: string;
  /** Show the pause/play toggle while autoplay is active (default: true). */
  showPauseControl?: boolean;
}

const DRAG_THRESHOLD = 10;
const FLICK_VELOCITY = 400;

// Apple's deceleration projection: where a flick would come to rest.
const project = (velocity: number) => (velocity / 1000) * (0.99 / (1 - 0.99));

const clamp = (value: number, min: number, max: number) =>
  Math.min(max, Math.max(min, value));

// useInView only re-observes when its ref changes, so it gets a new ref once the root mounts.
const NO_ROOT: { current: Element | null } = { current: null };

export function StackedCarousel<T>({
  items,
  renderItem,
  interval = 1800,
  advanceDelay = 400,
  containerHeight = 220,
  onAdvance,
  className,
  cardClassName = "",
  showPauseControl = true,
}: StackedCarouselProps<T>) {
  const [activeIndex, setActiveIndex] = useState(0);
  const [isAdvancing, setIsAdvancing] = useState(false);
  const [isHovered, setIsHovered] = useState(false);
  const [isFocusWithin, setIsFocusWithin] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [manualPaused, setManualPaused] = useState(false);
  // Bumped on every manual step so the autoplay interval restarts from it.
  const [manualStepCount, setManualStepCount] = useState(0);
  const rootRef = useRef<HTMLDivElement | null>(null);
  const inView = useInView(items.length > 0 ? rootRef : NO_ROOT);
  const isPaused = isHovered || isFocusWithin || isDragging || manualPaused;
  const advanceTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pendingNextRef = useRef<number | null>(null);
  const isAdvancingRef = useRef(false);
  const onAdvanceRef = useRef(onAdvance);
  const activeIndexRef = useRef(activeIndex);
  const shouldReduceMotion = useReducedMotion();
  const reduceMotion = Boolean(shouldReduceMotion);

  const dragX = useMotionValue(0);
  const offsetAnim = useRef<ReturnType<typeof animate> | null>(null);
  const stackRef = useRef<HTMLDivElement | null>(null);
  const dragRef = useRef({
    active: false,
    pointerId: -1,
    startX: 0,
    startY: 0,
    startOffset: 0,
    moved: 0,
    locked: false,
  });
  const samplesRef = useRef<{ x: number; t: number }[]>([]);

  useEffect(() => {
    onAdvanceRef.current = onAdvance;
  }, [onAdvance]);

  const commitPendingAdvance = useCallback(() => {
    if (advanceTimer.current) {
      window.clearTimeout(advanceTimer.current);
      advanceTimer.current = null;
    }
    const nextIndex = pendingNextRef.current;
    if (nextIndex === null) return false;
    pendingNextRef.current = null;
    activeIndexRef.current = nextIndex;
    setActiveIndex(nextIndex);
    onAdvanceRef.current?.(nextIndex);
    isAdvancingRef.current = false;
    setIsAdvancing(false);
    return true;
  }, []);

  const advanceStack = useCallback(() => {
    if (isAdvancingRef.current || items.length === 0) return;

    // Items can shrink under the ref, so wrap it before stepping.
    const nextIndex =
      ((activeIndexRef.current % items.length) + 1) % items.length;
    if (reduceMotion) {
      activeIndexRef.current = nextIndex;
      setActiveIndex(nextIndex);
      onAdvanceRef.current?.(nextIndex);
      return;
    }

    isAdvancingRef.current = true;
    setIsAdvancing(true);
    pendingNextRef.current = nextIndex;
    advanceTimer.current = setTimeout(commitPendingAdvance, advanceDelay);
  }, [items.length, advanceDelay, reduceMotion, commitPendingAdvance]);

  const stepBy = useCallback(
    (delta: number) => {
      if (dragRef.current.locked || items.length < 2) return;
      setManualStepCount((count) => count + 1);
      if (delta > 0) {
        advanceStack();
        return;
      }
      if (isAdvancingRef.current) commitPendingAdvance();
      const nextIndex =
        ((activeIndexRef.current % items.length) - 1 + items.length) %
        items.length;
      activeIndexRef.current = nextIndex;
      setActiveIndex(nextIndex);
      onAdvanceRef.current?.(nextIndex);
    },
    [advanceStack, commitPendingAdvance, items.length],
  );

  const settleOffset = useCallback(
    (velocity = 0) => {
      offsetAnim.current?.stop();
      if (reduceMotion) {
        dragX.set(0);
        return;
      }
      offsetAnim.current = animate(dragX, 0, {
        type: "spring",
        bounce: 0,
        duration: 0.45,
        velocity,
      });
    },
    [dragX, reduceMotion],
  );

  useEffect(() => {
    // Respect prefers-reduced-motion and pause on hover/focus (WCAG 2.2.2); autoplay only on screen.
    if (items.length < 2 || shouldReduceMotion || isPaused || !inView) return;
    const timer = window.setInterval(advanceStack, interval);
    return () => window.clearInterval(timer);
  }, [
    advanceStack,
    interval,
    items.length,
    shouldReduceMotion,
    isPaused,
    inView,
    manualStepCount,
  ]);

  useEffect(() => {
    return () => {
      if (advanceTimer.current) window.clearTimeout(advanceTimer.current);
      offsetAnim.current?.stop();
    };
  }, []);

  const endDrag = () => {
    dragRef.current.active = false;
    dragRef.current.locked = false;
    dragRef.current.pointerId = -1;
    samplesRef.current = [];
    setIsDragging(false);
  };

  const handlePointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (drag.active && drag.pointerId !== e.pointerId) return;
    if (e.pointerType === "mouse" && e.button !== 0) return;
    if (items.length < 2) return;
    // Grab mid-animation: finish any pending advance and halt the offset spring.
    if (isAdvancingRef.current) commitPendingAdvance();
    offsetAnim.current?.stop();
    const startOffset = dragX.get();
    dragRef.current = {
      active: true,
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      startOffset,
      moved: 0,
      locked: false,
    };
    samplesRef.current = [{ x: e.clientX, t: performance.now() }];
  };

  const handlePointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (!drag.active || drag.pointerId !== e.pointerId) return;
    if (e.pointerType === "mouse" && e.buttons === 0) {
      endDrag();
      settleOffset(0);
      return;
    }
    const dx = e.clientX - drag.startX;
    const dy = e.clientY - drag.startY;
    drag.moved = Math.max(drag.moved, Math.abs(dx));
    if (!drag.locked) {
      // Require horizontal intent before committing, so vertical scroll wins.
      if (Math.abs(dx) < DRAG_THRESHOLD) return;
      if (Math.abs(dy) > Math.abs(dx)) return;
      drag.locked = true;
      setIsDragging(true);
      if (!e.currentTarget.hasPointerCapture(e.pointerId)) {
        try {
          e.currentTarget.setPointerCapture(e.pointerId);
        } catch {}
      }
    }
    dragX.set(drag.startOffset + dx);
    const t = performance.now();
    const samples = samplesRef.current;
    samples.push({ x: e.clientX, t });
    while (samples.length > 0 && t - samples[0].t > 100) samples.shift();
  };

  const handlePointerUp = (e: ReactPointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (!drag.active || drag.pointerId !== e.pointerId) return;
    const now = performance.now();
    const samples = samplesRef.current;
    const newest = samples[samples.length - 1];
    const oldest = samples[0];
    let vx = 0;
    if (newest && oldest && newest.t > oldest.t && now - newest.t <= 80) {
      vx = ((newest.x - oldest.x) / (newest.t - oldest.t)) * 1000;
    }
    const dragged = drag.locked;
    endDrag();
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    if (!dragged) {
      if (Math.abs(dragX.get()) > 0.5) settleOffset(0);
      return;
    }
    if (items.length < 2) {
      settleOffset(0);
      return;
    }
    const width = stackRef.current?.getBoundingClientRect().width ?? 320;
    const spacing = Math.max(width, 1);
    // Positive means advancing to the next card.
    const position = -dragX.get() / spacing;
    const velocity = -vx / spacing;
    const projected = position + project(velocity);
    const quickFlick = Math.abs(vx) > FLICK_VELOCITY;
    const delta = quickFlick
      ? clamp(Math.sign(projected), -1, 1)
      : clamp(Math.round(position), -1, 1);
    if (delta !== 0) stepBy(delta);
    settleOffset(vx);
  };

  const handlePointerCancel = (e: ReactPointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (!drag.active || drag.pointerId !== e.pointerId) return;
    endDrag();
    settleOffset(0);
  };

  const handlePointerLeave = (e: ReactPointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (
      drag.active &&
      drag.pointerId === e.pointerId &&
      !drag.locked &&
      !e.currentTarget.hasPointerCapture(e.pointerId)
    ) {
      endDrag();
      settleOffset(0);
    }
  };

  const handleClickCapture = (e: ReactMouseEvent<HTMLDivElement>) => {
    // detail 0 is keyboard activation and must never be swallowed by an old drag.
    if (e.detail > 0 && dragRef.current.moved > DRAG_THRESHOLD) {
      e.preventDefault();
      e.stopPropagation();
    }
    dragRef.current.moved = 0;
  };

  const handleKeyDown = (e: ReactKeyboardEvent<HTMLDivElement>) => {
    if (items.length < 2) return;
    if (e.key === "ArrowLeft") {
      e.preventDefault();
      settleOffset(0);
      stepBy(-1);
    } else if (e.key === "ArrowRight") {
      e.preventDefault();
      settleOffset(0);
      stepBy(1);
    }
  };

  if (items.length === 0) return null;

  const stackHeight = (items.length - 1) * 13 + 82;
  const canAutoplay = items.length > 1 && !shouldReduceMotion;
  const currentIndex = activeIndex % items.length;

  return (
    <div
      ref={rootRef}
      role="region"
      aria-roledescription="carousel"
      aria-label="Stacked carousel"
      tabIndex={0}
      onKeyDown={handleKeyDown}
      onFocus={(e) => {
        if (e.target === e.currentTarget) setIsFocusWithin(true);
      }}
      onBlur={(e) => {
        if (e.target === e.currentTarget) setIsFocusWithin(false);
      }}
      className={cn(
        "focus-visible:ring-ring/50 relative w-full max-w-105 rounded-2xl p-4 outline-none focus-visible:ring-2",
        className,
      )}
    >
      <div
        className={cn(
          "relative flex items-center justify-center select-none",
          items.length > 1 && (isDragging ? "cursor-grabbing" : "cursor-grab"),
        )}
        style={{ height: containerHeight, touchAction: "pan-y" }}
        // Without this, pressing on already-selected card text starts the
        // browser's native drag-and-drop, which cancels the pointer stream.
        onDragStart={(e) => e.preventDefault()}
        onMouseEnter={() => setIsHovered(true)}
        onMouseLeave={() => setIsHovered(false)}
        onFocus={() => setIsFocusWithin(true)}
        onBlur={(event) => {
          if (
            !event.currentTarget.contains(event.relatedTarget as Node | null)
          ) {
            setIsFocusWithin(false);
          }
        }}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerCancel}
        onLostPointerCapture={(e) => {
          if (e.target === e.currentTarget) handlePointerCancel(e);
        }}
        onPointerLeave={handlePointerLeave}
        onClickCapture={handleClickCapture}
      >
        <motion.div
          ref={stackRef}
          className="relative w-full"
          style={{ height: stackHeight, x: dragX }}
        >
          {items.map((item, index) => {
            const position =
              (index - currentIndex + items.length) % items.length;
            const isActive = position === 0;
            const itemKey =
              item != null && typeof item === "object" && "id" in item
                ? String((item as { id?: unknown }).id)
                : `index-${index}`;

            return (
              <motion.article
                key={itemKey}
                layout
                animate={{
                  y: isActive && isAdvancing ? [0, -100] : position * 13,
                  scale:
                    isActive && isAdvancing ? [1, 0.9] : 1 - position * 0.04,
                  opacity: 1,
                }}
                transition={
                  reduceMotion
                    ? { duration: 0 }
                    : isActive && isAdvancing
                      ? { duration: 0.48, ease: "easeInOut" }
                      : { type: "spring", stiffness: 300, damping: 35 }
                }
                style={{ zIndex: items.length - position }}
                className={cn(
                  "border-border bg-card absolute inset-x-0 top-0 flex h-20.5 items-center justify-between overflow-hidden rounded-2xl border px-3 py-2 shadow-sm",
                  cardClassName,
                )}
                aria-current={isActive ? "true" : undefined}
              >
                {renderItem(item, index)}
              </motion.article>
            );
          })}
        </motion.div>
      </div>

      {showPauseControl && canAutoplay ? (
        <button
          type="button"
          aria-label={manualPaused ? "Play carousel" : "Pause carousel"}
          onClick={() => setManualPaused((paused) => !paused)}
          className="border-border bg-background/80 text-foreground hover:bg-muted focus-visible:ring-ring/50 absolute right-4 bottom-4 z-20 inline-flex size-8 cursor-pointer items-center justify-center rounded-full border shadow-sm backdrop-blur transition-[transform,background-color] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] outline-none focus-visible:ring-2 active:scale-[0.97] motion-reduce:transition-none"
        >
          {manualPaused ? (
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth={2}
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
              className="size-4"
            >
              <polygon points="6 3 20 12 6 21 6 3" />
            </svg>
          ) : (
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth={2}
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
              className="size-4"
            >
              <rect x="14" y="4" width="4" height="16" rx="1" />
              <rect x="6" y="4" width="4" height="16" rx="1" />
            </svg>
          )}
        </button>
      ) : null}
    </div>
  );
}

export default StackedCarousel;
