"use client";

import { useRef } from "react";
import {
  motion,
  useReducedMotion,
  useScroll,
  useTransform,
  type MotionValue,
} from "motion/react";
import { statement } from "../data";
import { Section, SectionTab } from "../primitives";

// The first sentence is the claim; the rest is set in grey.
const cut = statement.indexOf(". ") + 1;
const words = statement.split(" ");
const leadCount = statement.slice(0, cut).split(" ").length;

export function Statement() {
  const reduce = !!useReducedMotion();
  const textRef = useRef<HTMLParagraphElement>(null);
  // Words light up while the paragraph travels from the lower part of the
  // viewport to just above the middle, so reading pace follows scroll pace.
  const { scrollYProgress } = useScroll({
    target: textRef,
    offset: ["start 0.85", "end 0.45"],
  });

  return (
    <Section id="statement" tag="04 Why">
      <div className="grid gap-10 lg:grid-cols-[0.75fr_1.25fr]">
        <SectionTab index="04" label="Why Halyard" />
        <h2 className="sr-only">Why Halyard</h2>
        <p
          ref={textRef}
          style={{ fontFamily: "var(--font-display, inherit)" }}
          className="text-3xl leading-[1.12] font-light tracking-[-0.03em] sm:text-4xl lg:text-[3.1rem]"
        >
          {words.map((word, i) => (
            <Word
              key={i}
              progress={scrollYProgress}
              range={[i / words.length, (i + 1) / words.length]}
              muted={i >= leadCount}
              still={reduce}
            >
              {word}
            </Word>
          ))}
        </p>
      </div>
    </Section>
  );
}

function Word({
  children,
  progress,
  range,
  muted,
  still,
}: {
  children: string;
  progress: MotionValue<number>;
  range: [number, number];
  muted: boolean;
  still: boolean;
}) {
  const opacity = useTransform(progress, range, [0.15, 1]);
  return (
    <>
      <motion.span
        style={{ opacity: still ? 1 : opacity }}
        className={muted ? "text-muted-foreground" : undefined}
      >
        {children}
      </motion.span>{" "}
    </>
  );
}
