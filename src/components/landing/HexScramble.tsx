"use client";

import { useEffect, useRef } from "react";
import type { SVGProps } from "react";

const HEX = "0123456789ABCDEF";
const rnd = () => HEX[(Math.random() * 16) | 0] + HEX[(Math.random() * 16) | 0];

// Shared scramble epoch across all hex islands so their phase windows stay in sync.
let sharedT0: number | null = null;

export interface HexScrambleProps extends SVGProps<SVGTextElement> {
  index: number;
  final: string;
  animated?: boolean;
  speed?: number;
  scrambleStart?: number;
  scrambleEndBase?: number;
  scrambleEndStep?: number;
}

export default function HexScramble({
  index,
  final,
  animated = true,
  speed = 1,
  scrambleStart = 0.15,
  scrambleEndBase = 0.24,
  scrambleEndStep = 0.04,
  ...rest
}: HexScrambleProps) {
  const ref = useRef<SVGTextElement | null>(null);

  useEffect(() => {
    const el = ref.current;
    if (el) el.textContent = final;

    const reduce =
      typeof window !== "undefined" &&
      !!window.matchMedia &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    if (!animated || reduce) return undefined;

    if (sharedT0 === null) sharedT0 = performance.now();
    const t0 = sharedT0;
    const cyc = 6000 / speed;

    const iv = setInterval(() => {
      const node = ref.current;
      if (!node) return;
      const ph = ((performance.now() - t0) % cyc) / cyc;
      const scrambling =
        ph > scrambleStart && ph < scrambleEndBase + index * scrambleEndStep;
      node.textContent = scrambling ? rnd() : final;
    }, 80);

    return () => clearInterval(iv);
  }, [
    animated,
    speed,
    final,
    index,
    scrambleStart,
    scrambleEndBase,
    scrambleEndStep,
  ]);

  return (
    <text ref={ref} {...rest}>
      {final}
    </text>
  );
}
