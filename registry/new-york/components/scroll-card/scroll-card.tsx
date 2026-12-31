"use client";

import Image from "next/image";
import {
  motion,
  type MotionValue,
  useMotionValueEvent,
  useReducedMotion,
  useScroll,
  useSpring,
  useTransform,
} from "motion/react";
import { useRef, useState, type RefObject } from "react";

export interface ScrollCardFeature {
  /** Feature title shown in the text column. */
  title: string;
  /** Feature description shown under the title. */
  description: string;
  /** Image URL shown in the sticky image column. */
  image: string;
}

export interface ScrollCardProps {
  /** Features to render, in scroll order. */
  features: ScrollCardFeature[];
  /** Extra classes merged onto the root section. */
  className?: string;
  /** Height of the scroll container. @default "500vh" */
  scrollHeight?: string;
  /** Scrollable ancestor that drives the animation, for embedded previews. Unset tracks the window. */
  scrollContainer?: RefObject<HTMLElement | null>;
}

// Share of each feature's scroll spent moving to the next one. For the rest it
// holds still, so there is time to read it.
const TURN = 0.5;

export default function ScrollCard({
  features,
  className,
  scrollHeight = "500vh",
  scrollContainer,
}: ScrollCardProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const prefersReducedMotion = useReducedMotion();

  const { scrollYProgress } = useScroll({
    container: scrollContainer,
    target: containerRef,
    offset: ["start start", "end end"],
  });

  const smoothProgress = useSpring(scrollYProgress, {
    stiffness: 320,
    damping: 42,
    mass: 0.7,
    restDelta: 0.0005,
  });
  const progress = prefersReducedMotion ? scrollYProgress : smoothProgress;

  // Scrolls to the middle of the part where the feature holds still.
  const goTo = (index: number) => {
    const section = containerRef.current;
    if (!section) return;
    const scroller = scrollContainer?.current;
    const viewTop = scroller?.getBoundingClientRect().top ?? 0;
    const viewHeight = scroller?.clientHeight ?? window.innerHeight;
    const share = (index + (1 - TURN) / 2) / features.length;
    const rect = section.getBoundingClientRect();
    // Rects shrink inside a scaled parent; scrolling and offsetHeight do not.
    const scale = rect.height / section.offsetHeight || 1;
    (scroller ?? window).scrollBy({
      top:
        (rect.top - viewTop) / scale +
        share * (section.offsetHeight - viewHeight),
      behavior: prefersReducedMotion ? "auto" : "smooth",
    });
  };

  return (
    <section
      ref={containerRef}
      className={`relative mx-auto max-w-6xl px-4 md:px-6 ${className ?? ""}`}
      style={{ height: scrollHeight }}
    >
      <div className="sticky top-0 flex h-[var(--scroll-card-viewport-height,100svh)] items-center">
        <div className="grid w-full grid-cols-1 items-center gap-6 md:grid-cols-2 md:gap-10">
          <div className="relative h-[min(300px,calc(var(--scroll-card-viewport-height,100svh)*0.4))] w-full overflow-hidden rounded-xl md:mx-auto md:aspect-square md:h-auto md:max-w-[420px]">
            {features.map((feature, index) => (
              <ScrollImage
                key={index}
                feature={feature}
                index={index}
                total={features.length}
                progress={progress}
              />
            ))}
          </div>

          {/* The minimum height matches the image, so the column does not re-centre as descriptions open. */}
          <div className="relative flex min-h-[240px] flex-col gap-6 md:min-h-[420px] md:gap-11">
            {features.map((feature, index) => (
              <TextItem
                key={index}
                feature={feature}
                index={index}
                total={features.length}
                progress={progress}
                onSelect={() => goTo(index)}
              />
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

interface ScrollItemProps {
  feature: ScrollCardFeature;
  index: number;
  total: number;
  progress: MotionValue<number>;
}

/** 1 while the feature is showing, moving to and from 0 as it turns. */
function useActiveValue(
  progress: MotionValue<number>,
  index: number,
  total: number,
) {
  const length = 1 / total;
  const start = index * length;
  const end = start + length;
  const enterStart = start - length * TURN;
  const exitStart = end - length * TURN;
  const isFirst = index === 0;
  const isLast = index === total - 1;

  // Covers 0 to 1 in full: under reduced motion the browser runs this fade
  // itself, and it would invent values for any part left out.
  const enter = isFirst ? [0] : [0, enterStart, start];
  const exit = isLast ? [1] : [exitStart, end, 1];
  const active = useTransform(
    progress,
    [...enter, ...exit],
    [...(isFirst ? [1] : [0, 0, 1]), ...(isLast ? [1] : [1, 0, 0])],
  );
  return { active, enterStart, start, exitStart, end, isFirst, isLast };
}

function ScrollImage({ feature, index, total, progress }: ScrollItemProps) {
  const prefersReducedMotion = useReducedMotion();
  const { active, enterStart, start, exitStart, end, isFirst, isLast } =
    useActiveValue(progress, index, total);

  const y = useTransform(
    progress,
    isFirst ? [0, 1] : [enterStart, start],
    isFirst || prefersReducedMotion ? ["0%", "0%"] : ["100%", "0%"],
  );
  const scale = useTransform(
    progress,
    isLast ? [0, 1] : [exitStart, end],
    isLast || prefersReducedMotion ? [1, 1] : [1, 0.7],
  );
  const scrollOpacity = useTransform(
    progress,
    isLast ? [0, 1] : [exitStart, end, end + 0.001],
    isLast ? [1, 1] : [1, 0.2, 0],
  );
  // Images stay in place under reduced motion, so each one must fade in
  // during its own slot instead of stacking at full opacity.
  const opacity = prefersReducedMotion ? active : scrollOpacity;

  return (
    <motion.div
      style={{
        y,
        scale,
        opacity,
        zIndex: index,
        willChange: "transform, opacity",
      }}
      className="absolute inset-0 origin-top"
    >
      <Image
        src={feature.image}
        alt=""
        fill
        className="rounded-xl object-cover"
        draggable={false}
        sizes="(max-width: 768px) 100vw, 50vw"
      />
    </motion.div>
  );
}

function TextItem({
  feature,
  index,
  total,
  progress,
  onSelect,
}: ScrollItemProps & { onSelect: () => void }) {
  const prefersReducedMotion = useReducedMotion();
  const { active } = useActiveValue(progress, index, total);
  const [isActive, setIsActive] = useState(() => active.get() > 0.5);

  useMotionValueEvent(active, "change", (v) => {
    setIsActive(v > 0.5);
  });

  // A grid row from 0fr to 1fr opens to the text's own height, however long it is.
  const rows = useTransform(active, (value) => `${value}fr`);
  const descOpacity = useTransform(active, [0, 0.6, 1], [0, 0, 1]);
  const descY = useTransform(
    active,
    [0, 1],
    [prefersReducedMotion ? 0 : -6, 0],
  );

  return (
    <div>
      <h3 className="max-w-sm text-2xl leading-[1.15] font-medium tracking-tight text-balance md:text-3xl">
        <button
          type="button"
          onClick={onSelect}
          aria-current={isActive ? "true" : undefined}
          className={`focus-visible:ring-ring focus-visible:ring-offset-background cursor-pointer rounded-md text-left transition-colors duration-200 outline-none focus-visible:ring-2 focus-visible:ring-offset-4 ${
            isActive
              ? "text-foreground"
              : "text-muted-foreground hover:text-foreground"
          }`}
        >
          {feature.title}
        </button>
      </h3>
      <motion.div
        style={{
          gridTemplateRows: prefersReducedMotion
            ? isActive
              ? "1fr"
              : "0fr"
            : rows,
        }}
        className="grid"
      >
        <div className="min-h-0 overflow-hidden">
          <motion.p
            style={{ opacity: descOpacity, y: descY }}
            className="text-muted-foreground max-w-md pt-2 text-sm leading-relaxed md:pt-5 md:text-base"
          >
            {feature.description}
          </motion.p>
        </div>
      </motion.div>
    </div>
  );
}

export { ScrollCard };
