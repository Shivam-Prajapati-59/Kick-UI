"use client";

import React, { useRef, useState } from "react";
import { cn } from "@/lib/utils";
import {
  AnimatePresence,
  motion,
  useMotionValue,
  useReducedMotion,
  useSpring,
  useTransform,
  type MotionValue,
} from "motion/react";

export interface MagDockItem {
  /** Unique key for the item. */
  id: number;
  /** Icon component; it fills half the tile. */
  icon: React.ElementType;
  /** Accessible label and tooltip text. */
  name: string;
  /** Declared but not read by the dock. */
  active?: boolean;
  /** Called when the item is clicked. */
  onClick?: () => void;
}

interface MagDockProps {
  /** Icons rendered left to right in the dock. */
  items: MagDockItem[];
  /** Additional classes for the outer wrapper, merged with cn. */
  className?: string;
}

const RESTING_SIZE = 40;

function MagDockIcon({
  mouseX,
  icon: Icon,
  name,
  onItemClick,
}: {
  mouseX: MotionValue;
  icon: React.ElementType;
  name: string;
  onItemClick?: () => void;
}) {
  const ref = useRef<HTMLButtonElement>(null);
  const [hovered, setHovered] = useState(false);
  const prefersReducedMotion = useReducedMotion();

  const distance = useTransform(mouseX, (val) => {
    const bounds = ref.current?.getBoundingClientRect() ?? { x: 0, width: 0 };
    return val - bounds.x - bounds.width / 2;
  });

  const sizeSync = useTransform(
    distance,
    [-150, -75, 0, 75, 150],
    [RESTING_SIZE, 52, 72, 52, RESTING_SIZE],
  );
  const size = useSpring(sizeSync, { mass: 0.1, stiffness: 200, damping: 14 });

  const liftSync = useTransform(size, [40, 72], [0, -14]);
  const lift = useSpring(liftSync, { mass: 0.1, stiffness: 200, damping: 14 });

  return (
    <div className="relative flex flex-col items-center">
      <AnimatePresence>
        {hovered && (
          <motion.div
            initial={
              prefersReducedMotion
                ? { opacity: 0 }
                : { opacity: 0, y: 4, scale: 0.9 }
            }
            animate={
              prefersReducedMotion
                ? { opacity: 1 }
                : { opacity: 1, y: 0, scale: 1 }
            }
            exit={
              prefersReducedMotion
                ? { opacity: 0 }
                : { opacity: 0, y: 4, scale: 0.9 }
            }
            transition={{ duration: 0.12 }}
            className="border-border/50 bg-popover text-popover-foreground pointer-events-none absolute bottom-full left-1/2 z-50 mb-6 -translate-x-1/2 rounded-md border px-2 py-1 text-xs font-medium whitespace-nowrap shadow-lg"
          >
            {name}
          </motion.div>
        )}
      </AnimatePresence>

      <motion.button
        ref={ref}
        type="button"
        title={name}
        aria-label={name}
        style={{
          width: prefersReducedMotion ? RESTING_SIZE : size,
          height: prefersReducedMotion ? RESTING_SIZE : size,
          y: prefersReducedMotion ? 0 : lift,
        }}
        onHoverStart={() => setHovered(true)}
        onHoverEnd={() => setHovered(false)}
        onClick={() => onItemClick?.()}
        whileTap={prefersReducedMotion ? undefined : { scale: 0.88 }}
        className={cn(
          "flex cursor-pointer items-center justify-center rounded-2xl",
          "from-background/30 to-background/10 text-foreground bg-linear-to-b",
          "shadow-[0_2px_8px_rgba(0,0,0,0.15),inset_0_1px_0_rgba(255,255,255,0.2)]",
          "dark:shadow-[0_2px_8px_rgba(0,0,0,0.4),inset_0_1px_0_rgba(255,255,255,0.1)]",
          "hover:from-background/40 hover:to-background/15 transition-colors",
        )}
      >
        <Icon className="h-1/2 w-1/2" strokeWidth={1.75} />
      </motion.button>
    </div>
  );
}

export default function MagDock({ items, className }: MagDockProps) {
  const mouseX = useMotionValue(Infinity);

  return (
    <div
      className={cn("flex w-full items-center justify-center p-10", className)}
    >
      <motion.div
        onMouseMove={(e) => mouseX.set(e.clientX)}
        onMouseLeave={() => mouseX.set(Infinity)}
        className={cn(
          "mx-auto flex h-16 items-end gap-2 rounded-2xl px-3 pb-2",
          "border-border/40 border",
          "bg-background/70 backdrop-blur-2xl",
          "[@media(prefers-reduced-transparency:reduce)]:bg-background [@media(prefers-reduced-transparency:reduce)]:backdrop-blur-none",
          "contrast-more:bg-background contrast-more:border-border contrast-more:backdrop-blur-none",
          "shadow-[0_8px_32px_rgba(0,0,0,0.12)]",
          "dark:shadow-[0_8px_32px_rgba(0,0,0,0.45)]",
        )}
      >
        {items.map((item) => (
          <MagDockIcon
            key={item.id}
            mouseX={mouseX}
            icon={item.icon}
            name={item.name}
            onItemClick={item.onClick}
          />
        ))}
      </motion.div>
    </div>
  );
}
