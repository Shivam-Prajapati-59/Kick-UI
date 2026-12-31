"use client";

import { useMemo, useState, type PointerEvent } from "react";
import { motion, useReducedMotion } from "motion/react";
import { cn } from "@/lib/utils";

/** The numbers 0 to n - 1 in a random order; the same seed gives the same order. */
function shuffledIndices(n: number, seed: number): number[] {
  let s = seed || 1;
  const arr = Array.from({ length: n }, (_, i) => i);
  for (let i = arr.length - 1; i > 0; i--) {
    s = (s * 16807) % 2147483647;
    const j = s % (i + 1);
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export interface PixelImageProps {
  /** Image shown at rest. */
  defaultImage: string;
  /** Image revealed tile by tile on hover, or on a tap on touch screens. */
  hoverImage: string;
  /** Describes the picture to screen readers. Leave it out for decoration. */
  alt?: string;
  /** Tiles per row. Defaults to 10. */
  cols?: number;
  /** Tile rows. Defaults to 10. */
  rows?: number;
  /** Seconds for the wave to sweep every tile. Defaults to 0.3. */
  waveDuration?: number;
  /** Seconds for one tile to fade. Defaults to 0.15. */
  tileDuration?: number;
  /** Additional classes for the outer wrapper, merged with cn. */
  className?: string;
}

/**
 * Two pictures cut into the same grid of tiles. Each tile swaps its own piece
 * of both, in a random order, so the change crosses the picture as a wave.
 */
export default function PixelImage({
  defaultImage,
  hoverImage,
  alt,
  cols = 10,
  rows = 10,
  waveDuration = 0.3,
  tileDuration = 0.15,
  className,
}: PixelImageProps) {
  const tileCount = cols * rows;
  const [seed, setSeed] = useState(1);
  const [revealed, setRevealed] = useState(false);
  const reduced = useReducedMotion();
  const order = useMemo(
    () => shuffledIndices(tileCount, seed),
    [tileCount, seed],
  );

  /** Shows one picture or the other, with a new tile order every time. */
  const reveal = (next: boolean) => {
    setSeed((s) => s + 1);
    setRevealed(next);
  };

  // A finger cannot hover, so touch toggles on tap instead.
  const isTouch = (event: PointerEvent) => event.pointerType === "touch";

  return (
    <div className={cn("w-[500px] max-w-full", className)}>
      <div
        role={alt ? "img" : undefined}
        aria-label={alt}
        className="p-3"
        onPointerEnter={(event) => !isTouch(event) && reveal(true)}
        onPointerLeave={(event) => !isTouch(event) && reveal(false)}
        onPointerUp={(event) => isTouch(event) && reveal(!revealed)}
      >
        <div className="relative aspect-square overflow-hidden rounded-2xl">
          {order.map((turn, i) => {
            const col = i % cols;
            const row = Math.floor(i / cols);
            // Each tile is 2px too big, because browsers round edges and would
            // leave hairline gaps.
            const tile = {
              left: `${(col / cols) * 100}%`,
              top: `${(row / rows) * 100}%`,
              width: `calc(${100 / cols}% + 2px)`,
              height: `calc(${100 / rows}% + 2px)`,
            };
            // The whole picture, shifted so only this tile's piece is inside. The
            // extra 2px are taken off again before multiplying.
            const picture = {
              left: `calc((100% - 2px) * ${-col})`,
              top: `calc((100% - 2px) * ${-row})`,
              width: `calc((100% - 2px) * ${cols})`,
              height: `calc((100% - 2px) * ${rows})`,
            };
            // With reduced motion every tile fades at once: no wave.
            const delay = reduced ? 0 : (turn / tileCount) * waveDuration;
            const fade = reduced ? 0.2 : tileDuration;

            return (
              <div key={i} aria-hidden className="absolute" style={tile}>
                {/* The second picture switches on just before the first fades
                    away above it, and off once the first is back. Left on, it
                    would show through transparent images. */}
                <motion.div
                  className="absolute inset-0 overflow-hidden"
                  initial={false}
                  animate={{ opacity: revealed ? 1 : 0 }}
                  transition={{
                    duration: 0,
                    delay: revealed ? delay : delay + fade,
                  }}
                >
                  <div
                    className="absolute bg-cover bg-center"
                    style={{
                      ...picture,
                      backgroundImage: `url("${hoverImage}")`,
                    }}
                  />
                </motion.div>
                <motion.div
                  className="absolute inset-0 overflow-hidden"
                  initial={false}
                  animate={{ opacity: revealed ? 0 : 1 }}
                  transition={{
                    duration: fade,
                    delay,
                    ease: [0.33, 1, 0.68, 1],
                  }}
                >
                  <div
                    className="absolute bg-cover bg-center"
                    style={{
                      ...picture,
                      backgroundImage: `url("${defaultImage}")`,
                    }}
                  />
                </motion.div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
