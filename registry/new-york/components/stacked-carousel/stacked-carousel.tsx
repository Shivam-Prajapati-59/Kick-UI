"use client";

import { type ReactNode, useEffect, useRef, useState } from "react";
import { motion, useInView, useReducedMotion } from "motion/react";
import { cn } from "@/lib/utils";

export interface StackedCarouselProps<T> {
  /** Any data you want to render. One card per item. */
  items: T[];
  /** Renders the content of a single card. */
  renderItem: (item: T, index: number) => ReactNode;
  /** Milliseconds each card stays in front (default: 1400). */
  interval?: number;
  /** Duration in ms of the fly-up before the card drops to the back (default: 400). */
  advanceDelay?: number;
  /** Height of the stack container (default: 220). */
  containerHeight?: number;
  /** Called with the new index whenever the front card changes. */
  onAdvance?: (index: number) => void;
  /** Extra classes for the root wrapper. */
  className?: string;
  /** Extra classes applied to every card. */
  cardClassName?: string;
}

// useInView only re-observes when its ref changes, so it gets a new ref once the root mounts.
const NO_ROOT: { current: Element | null } = { current: null };

export function StackedCarousel<T>({
  items,
  renderItem,
  interval = 1400,
  advanceDelay = 400,
  containerHeight = 220,
  onAdvance,
  className,
  cardClassName,
}: StackedCarouselProps<T>) {
  const [activeIndex, setActiveIndex] = useState(0);
  const [isFlying, setIsFlying] = useState(false);
  const [isHovered, setIsHovered] = useState(false);
  const rootRef = useRef<HTMLDivElement | null>(null);
  const onAdvanceRef = useRef(onAdvance);
  const reduceMotion = useReducedMotion();

  const count = items.length;
  const inView = useInView(count > 0 ? rootRef : NO_ROOT);
  const isPlaying = count > 1 && inView && !isHovered && !reduceMotion;
  // Items can shrink under the index, so wrap it.
  const currentIndex = count > 0 ? activeIndex % count : 0;

  useEffect(() => {
    onAdvanceRef.current = onAdvance;
  }, [onAdvance]);

  useEffect(() => {
    if (!isPlaying) return;
    const timer = setInterval(() => setIsFlying(true), interval);
    return () => clearInterval(timer);
  }, [isPlaying, interval]);

  useEffect(() => {
    if (!isFlying) return;
    const timer = setTimeout(() => {
      const nextIndex = count > 0 ? (currentIndex + 1) % count : 0;
      setActiveIndex(nextIndex);
      setIsFlying(false);
      onAdvanceRef.current?.(nextIndex);
    }, advanceDelay);
    return () => clearTimeout(timer);
  }, [isFlying, advanceDelay, count, currentIndex]);

  if (count === 0) return null;

  return (
    <div
      ref={rootRef}
      // Mouse only: a tap on a phone also fires an enter, but never a leave.
      onPointerEnter={(e) => e.pointerType === "mouse" && setIsHovered(true)}
      onPointerLeave={() => setIsHovered(false)}
      className={cn("relative w-full max-w-105 p-4", className)}
    >
      <div
        className="flex items-center justify-center"
        style={{ height: containerHeight }}
      >
        <div
          className="relative w-full"
          style={{ height: (count - 1) * 13 + 82 }}
        >
          {items.map((item, index) => {
            const position = (index - currentIndex + count) % count;
            const isLeaving = position === 0 && isFlying;
            const itemKey =
              item != null && typeof item === "object" && "id" in item
                ? String((item as { id?: unknown }).id)
                : `index-${index}`;

            return (
              <motion.article
                key={itemKey}
                initial={false}
                animate={{
                  y: isLeaving ? -100 : position * 13,
                  scale: isLeaving ? 0.9 : 1 - position * 0.04,
                }}
                transition={
                  isLeaving
                    ? {
                        // Longer than advanceDelay, so the card turns over near the
                        // top while still moving instead of stopping there.
                        duration: (advanceDelay * 1.2) / 1000,
                        ease: "easeInOut",
                      }
                    : { type: "spring", stiffness: 300, damping: 35 }
                }
                style={{ zIndex: count - position }}
                className={cn(
                  "border-border bg-card absolute inset-x-0 top-0 flex h-20.5 items-center justify-between overflow-hidden rounded-2xl border px-3 py-2 shadow-sm",
                  cardClassName,
                )}
              >
                {renderItem(item, index)}
              </motion.article>
            );
          })}
        </div>
      </div>
    </div>
  );
}

export default StackedCarousel;
