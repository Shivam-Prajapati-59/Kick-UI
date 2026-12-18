"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { motion, type MotionValue } from "motion/react";

/** A soft colour blob that drifts sideways inside the glass. */
type Flow = {
  color: string;
  left: string;
  width: string;
  x: [string, string];
  duration: number;
};

export type GlassButtonStyle = {
  base: string;
  flows: Flow[];
};

export type BodyProps = {
  look: GlassButtonStyle;
  contentX: MotionValue<number>;
  contentY: MotionValue<number>;
  glossX: MotionValue<number>;
  glossY: MotionValue<number>;
  reduced: boolean;
  children?: ReactNode;
};

export function GlassBody({
  look,
  contentX,
  contentY,
  glossX,
  glossY,
  reduced,
  children,
}: BodyProps) {
  return (
    <span
      className="relative flex h-full w-full items-center rounded-full"
      style={{ background: look.base }}
    >
      {/* flowing colour: blurred blobs drift sideways, clipped to the pill */}
      <span
        aria-hidden
        className="pointer-events-none absolute inset-0 rounded-full [clip-path:inset(0_round_9999px)]"
      >
        {look.flows.map((f) => (
          <FlowBlob key={f.left} flow={f} still={reduced} />
        ))}
      </span>
      {/* orb depth: darker toward the edge, the last few px roll off softly
          (no hard rim), light from above */}
      <span
        aria-hidden
        className="pointer-events-none absolute inset-0 rounded-full"
        style={{
          background:
            "radial-gradient(ellipse at 50% 45%, transparent 50%, rgba(0,0,0,0.32) 100%)",
          boxShadow:
            "inset 0 0 3px 1px rgba(0,0,0,0.3), inset 0 11px 14px -9px rgba(255,255,255,0.32), 0 2px 6px rgba(0,0,0,0.25)",
        }}
      />
      {/* bottom reflected glow */}
      <span
        aria-hidden
        className="pointer-events-none absolute inset-[2px] rounded-full blur-[2px]"
        style={{
          background:
            "radial-gradient(ellipse 70% 40% at 50% 100%, rgba(255,255,255,0.55) 0%, transparent 100%)",
          opacity: 0.75,
        }}
      />
      <motion.span
        className="relative flex items-center gap-2.5 pr-7 pl-6 text-[17px] font-medium tracking-[0.01em] whitespace-nowrap text-white [text-shadow:0_1px_2px_rgba(0,0,0,0.18)]"
        style={{ x: contentX, y: contentY }}
      >
        {children}
      </motion.span>
      {/* orb gloss: a tapered top lens and curved streaks hugging both
          ends, drifting against the pointer like a reflection */}
      <motion.span
        aria-hidden
        className="pointer-events-none absolute inset-0"
        style={{ x: glossX, y: glossY }}
      >
        <span
          className="absolute inset-x-[12%] top-[6%] h-[22%] rounded-[50%] blur-[0.6px]"
          style={{
            background:
              "linear-gradient(to bottom, rgba(255,255,255,0.9) 0%, rgba(255,255,255,0.4) 55%, rgba(255,255,255,0) 100%)",
          }}
        />
        <span
          className="absolute inset-[3px] rounded-full blur-[0.4px]"
          style={{
            borderRight: "2.5px solid rgba(255,255,255,0.85)",
            maskImage:
              "linear-gradient(to bottom, transparent 18%, black 40%, black 58%, transparent 80%)",
          }}
        />
        <span
          className="absolute inset-[3px] rounded-full blur-[0.5px]"
          style={{
            borderLeft: "2px solid rgba(255,255,255,0.45)",
            maskImage:
              "linear-gradient(to bottom, transparent 26%, black 44%, black 60%, transparent 78%)",
          }}
        />
      </motion.span>
    </span>
  );
}

/** One drifting colour blob. The endless loop runs on the browser's own
    animation engine (WAAPI), so it stays on the compositor instead of
    costing main-thread work every frame. */
function FlowBlob({ flow, still }: { flow: Flow; still: boolean }) {
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el || still) return;
    const loop = el.animate(
      [
        { transform: `translateX(${flow.x[0]})` },
        { transform: `translateX(${flow.x[1]})` },
      ],
      {
        duration: flow.duration * 1000,
        iterations: Infinity,
        direction: "alternate",
        easing: "ease-in-out",
      },
    );
    // Every copy of the glass (one per piece) runs on the same clock, so the
    // colour lines up across the cracks.
    loop.startTime = 0;
    return () => loop.cancel();
  }, [flow, still]);
  return (
    <span
      ref={ref}
      className="absolute -top-[40%] h-[180%] rounded-full opacity-80 blur-[14px]"
      style={{ left: flow.left, width: flow.width, background: flow.color }}
    />
  );
}
