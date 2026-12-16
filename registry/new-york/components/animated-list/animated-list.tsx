"use client";

import React, {
  useRef,
  useState,
  useEffect,
  useCallback,
  ReactNode,
} from "react";
import {
  motion,
  useReducedMotion,
  useScroll,
  useTransform,
} from "motion/react";
import { cn } from "@/lib/utils";

export interface AnimatedListProps<T> {
  /** Values passed to renderItem, shown in order. */
  items: T[];
  /** Renders one row; gets the item, index, selection state, mouse-enter and click handlers, and the scroll container ref. */
  renderItem: (
    item: T,
    index: number,
    isSelected: boolean,
    onMouseEnter: () => void,
    onClick: () => void,
    listRef: React.RefObject<HTMLDivElement | null>,
  ) => ReactNode;
  /** Additional classes for the wrapper, merged with cn. */
  className?: string;
}

export function AnimatedList<T>({
  items,
  renderItem,
  className,
}: AnimatedListProps<T>) {
  const listRef = useRef<HTMLDivElement>(null);
  const [selectedIndex, setSelectedIndex] = useState<number>(-1);
  const keyboardNavRef = useRef(false);
  const prefersReducedMotion = useReducedMotion();

  // Performance Optimization: GPU Accelerated Scroll Gradients
  const { scrollYProgress } = useScroll({ container: listRef });
  // Top blend stays visible from load (mirrors the bottom blend's
  // always-on presence) instead of fading in only after scrolling.
  const topGradientOpacity = useTransform(scrollYProgress, [0, 0.05], [1, 1]);
  const bottomGradientOpacity = useTransform(
    scrollYProgress,
    [0.95, 1],
    [1, 0],
  );

  const handleItemMouseEnter = useCallback((index: number) => {
    setSelectedIndex(index);
  }, []);

  const handleItemClick = useCallback((index: number) => {
    setSelectedIndex(index);
  }, []);

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    // Only arrow keys are intercepted — Tab/Shift+Tab must keep their native
    // behavior so keyboard users are never trapped inside the list.
    if (e.key === "ArrowDown") {
      e.preventDefault();
      keyboardNavRef.current = true;
      setSelectedIndex((prev) => Math.min(prev + 1, items.length - 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      keyboardNavRef.current = true;
      setSelectedIndex((prev) => Math.max(prev - 1, 0));
    } else if (e.key === "Enter") {
      if (selectedIndex >= 0 && selectedIndex < items.length) {
        handleItemClick(selectedIndex);
      }
    }
  };

  useEffect(() => {
    if (!keyboardNavRef.current || selectedIndex < 0 || !listRef.current)
      return;
    keyboardNavRef.current = false;
    const container = listRef.current;
    const selectedItem = container.querySelector(
      `[data-index="${selectedIndex}"]`,
    ) as HTMLElement | null;

    if (selectedItem) {
      const extraMargin = 50;
      const containerScrollTop = container.scrollTop;
      const containerHeight = container.clientHeight;
      const itemTop = selectedItem.offsetTop;
      const itemBottom = itemTop + selectedItem.offsetHeight;
      if (itemTop < containerScrollTop + extraMargin) {
        container.scrollTo({
          top: itemTop - extraMargin,
          behavior: prefersReducedMotion ? "auto" : "smooth",
        });
      } else if (
        itemBottom >
        containerScrollTop + containerHeight - extraMargin
      ) {
        container.scrollTo({
          top: itemBottom - containerHeight + extraMargin,
          behavior: prefersReducedMotion ? "auto" : "smooth",
        });
      }
    }
  }, [selectedIndex, prefersReducedMotion]);

  return (
    <div className={cn("relative w-[500px]", className)}>
      <motion.div
        ref={listRef}
        tabIndex={0}
        onKeyDown={handleKeyDown}
        className="scrollbar-hide h-[400px] w-full overflow-y-auto p-4 outline-none focus:outline-none"
      >
        {items.map((item, index) => (
          <React.Fragment key={index}>
            {renderItem(
              item,
              index,
              selectedIndex === index,
              () => handleItemMouseEnter(index),
              () => handleItemClick(index),
              listRef,
            )}
          </React.Fragment>
        ))}
      </motion.div>

      {/* Top Gradient */}
      <motion.div
        className="from-background ease pointer-events-none absolute top-0 right-0 left-0 h-12.5 bg-linear-to-b to-transparent transition-opacity duration-300"
        style={{ opacity: topGradientOpacity }}
      ></motion.div>

      {/* Bottom Gradient */}
      <motion.div
        className="from-background ease pointer-events-none absolute right-0 bottom-0 left-0 h-25 bg-linear-to-t to-transparent transition-opacity duration-300"
        style={{ opacity: bottomGradientOpacity }}
      ></motion.div>
    </div>
  );
}
