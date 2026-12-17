"use client";

import Image from "next/image";
import {
  motion,
  MotionValue,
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
  /** Features to render. @default defaultFeatures (four enterprise features) */
  features?: ScrollCardFeature[];
  /** Extra classes merged onto the root section. */
  className?: string;
  /** Height of the scroll container. @default "500vh" */
  scrollHeight?: string;
  /** Scrollable ancestor that drives the animation, for embedded previews. Unset tracks the window. */
  scrollContainer?: RefObject<HTMLElement | null>;
}

const defaultFeatures: ScrollCardFeature[] = [
  {
    title: "Secure Wallet Infrastructure",
    description: "Embedded wallets with MPC-based key management and recovery.",
    image: "/assets/dummy/Card1.webp",
  },
  {
    title: "Passwordless Authentication",
    description: "Sign in with email or social accounts in just one click.",
    image: "/assets/dummy/Card2.webp",
  },
  {
    title: "Developer-Friendly APIs",
    description:
      "Simple SDKs for wallet creation, signing, and user onboarding.",
    image: "/assets/dummy/Card3.webp",
  },
  {
    title: "Enterprise-Grade Security",
    description:
      "Policy-based access controls with secure distributed custody.",
    image: "/assets/dummy/Card4.webp",
  },
];

export default function ScrollCard({
  features = defaultFeatures,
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

  return (
    <section
      ref={containerRef}
      className={`relative mx-auto max-w-6xl px-4 md:px-6 ${className ?? ""}`}
      style={{ height: scrollHeight }}
    >
      <div className="sticky top-0 flex h-[var(--scroll-card-viewport-height,100vh)] items-center">
        <div className="grid w-full grid-cols-1 items-center gap-6 md:grid-cols-2 md:gap-10">
          <div className="relative h-[300px] w-full overflow-hidden rounded-xl md:mx-auto md:aspect-square md:h-auto md:max-w-[420px]">
            {features.map((feature, index) => (
              <ScrollImage
                key={feature.title}
                feature={feature}
                index={index}
                total={features.length}
                progress={progress}
              />
            ))}
          </div>

          {/* Text column matches the image's desktop height */}
          <div className="relative flex h-[300px] flex-col gap-4 md:h-[420px] md:gap-6">
            {features.map((feature, index) => (
              <TextItem
                key={feature.title}
                feature={feature}
                index={index}
                total={features.length}
                progress={progress}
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

function useActiveValue(
  progress: MotionValue<number>,
  index: number,
  total: number,
) {
  const sectionLength = 1 / total;
  const start = index * sectionLength;
  const end = (index + 1) * sectionLength;
  const slideStart = Math.max(0, start - sectionLength);
  const isFirst = index === 0;
  const isLast = index === total - 1;

  const inputs = isFirst
    ? [0, start, end]
    : isLast
      ? [slideStart, start, 1]
      : [slideStart, start, end];
  const outputs = isFirst ? [1, 1, 0] : isLast ? [0, 1, 1] : [0, 1, 0];

  const active = useTransform(progress, inputs, outputs);
  return { active, start, end, slideStart, isFirst, isLast };
}

function ScrollImage({ feature, index, total, progress }: ScrollItemProps) {
  const prefersReducedMotion = useReducedMotion();
  const { active, start, end, slideStart, isFirst, isLast } = useActiveValue(
    progress,
    index,
    total,
  );

  const y = useTransform(
    progress,
    isFirst ? [0, 1] : [slideStart, start],
    isFirst || prefersReducedMotion ? ["0%", "0%"] : ["100%", "0%"],
  );
  const scale = useTransform(
    progress,
    isLast ? [0, 1] : [start, end],
    isLast || prefersReducedMotion ? [1, 1] : [1, 0.7],
  );
  const hidePoint = Math.min(end + 0.001, 1);
  const scrollOpacity = useTransform(
    progress,
    isLast ? [0, 1] : [start, end, hidePoint, 1],
    isLast ? [1, 1] : [1, 0.2, 0, 0],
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
        alt={feature.title}
        fill
        className="rounded-xl object-cover"
        draggable={false}
        sizes="(max-width: 768px) 100vw, 50vw"
      />
    </motion.div>
  );
}

function TextItem({ feature, index, total, progress }: ScrollItemProps) {
  const prefersReducedMotion = useReducedMotion();
  const { active } = useActiveValue(progress, index, total);
  const [isActive, setIsActive] = useState(() => active.get() > 0.5);

  useMotionValueEvent(active, "change", (v) => {
    setIsActive(v > 0.5);
  });

  const maxDescHeight = 56;
  const activeDescHeight = isActive ? maxDescHeight : 0;
  const letterSpacing = useTransform(active, [0, 1], ["-0.01em", "-0.02em"]);
  const descHeight = useTransform(active, [0, 1], [0, maxDescHeight]);
  const descOpacity = useTransform(active, [0, 0.6, 1], [0, 0, 1]);
  const descY = useTransform(
    active,
    [0, 1],
    [prefersReducedMotion ? 0 : -6, 0],
  );

  return (
    <div className="flex flex-col space-y-2 md:space-y-5">
      <motion.h2
        style={{ letterSpacing }}
        className={`max-w-sm text-2xl leading-[1.15] font-medium tracking-tight transition-colors duration-300 md:text-3xl ${
          isActive ? "text-foreground" : "text-muted-foreground"
        }`}
      >
        {feature.title}
      </motion.h2>
      <motion.div
        style={{ height: prefersReducedMotion ? activeDescHeight : descHeight }}
        className="overflow-hidden"
      >
        <motion.p
          style={{ opacity: descOpacity, y: descY }}
          className="text-muted-foreground max-w-md text-sm leading-relaxed md:text-[16px]"
        >
          {feature.description}
        </motion.p>
      </motion.div>
    </div>
  );
}

export { ScrollCard };
