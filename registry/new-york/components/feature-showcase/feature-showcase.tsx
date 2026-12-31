"use client";

import { useId, useState, type ReactNode } from "react";
import Image from "next/image";
import {
  motion,
  AnimatePresence,
  MotionConfig,
  useReducedMotion,
} from "motion/react";
import { cn } from "@/lib/utils";

/* ------------------------------------------------------------------ */
/*  Types                                                              */
/* ------------------------------------------------------------------ */

export interface FeatureShowcaseItem {
  /** Unique numeric identifier for the item. */
  id: number;
  /** Title shown in the row. */
  title: string;
  /** Description shown when the row is expanded. */
  description: string;
  /** A React node rendered as the row icon, e.g. `<ShieldCheck size={24} />`. */
  icon: ReactNode;
  /** Where the CTA goes. */
  href?: string;
  /** CTA text shown when the row is expanded. Needs `href`. */
  cta?: string;
  /** Path or URL to the main mockup image for this item. */
  image: string;
  /** Optional overlay image (e.g. a face-id badge) displayed on top of the mockup. */
  overlayImage?: string;
}

export interface FeatureShowcaseProps {
  /** Items to display. */
  items: FeatureShowcaseItem[];
  /** Main headline, supports "\n" for line breaks. */
  title: string;
  /** Sub-headline under the title. */
  subtitle?: string;
  /** The initially active item id. @default items[0].id */
  defaultActiveId?: number;
  /** Tailwind color class for the active accent. @default "text-primary" */
  activeColor?: string;
  /** Extra classes merged onto the root element. */
  className?: string;
}

/* ------------------------------------------------------------------ */
/*  Component                                                          */
/* ------------------------------------------------------------------ */

const EASE: [number, number, number, number] = [0.23, 1, 0.32, 1];

const FeatureShowcase = ({
  items,
  title,
  subtitle,
  defaultActiveId,
  activeColor = "text-primary",
  className,
}: FeatureShowcaseProps) => {
  const id = useId();
  const [activeId, setActiveId] = useState(defaultActiveId ?? items[0]?.id);
  const prefersReducedMotion = useReducedMotion();

  // Falls back to the first item when activeId is missing from items.
  const activeIndex = Math.max(
    items.findIndex((item) => item.id === activeId),
    0,
  );

  return (
    <MotionConfig reducedMotion="user">
      <div
        className={cn(
          "relative flex w-full flex-col gap-6 lg:flex-row lg:gap-8",
          className,
        )}
      >
        {/* Left: Content */}
        <div className="z-10 flex w-full flex-col py-2 lg:w-1/2 lg:pt-14 lg:pb-4">
          <div className="mb-8 max-w-xl lg:mb-10">
            <h2 className="text-[28px] leading-[1.1] font-medium tracking-tight whitespace-pre-line sm:text-[36px] lg:text-[42px] xl:text-[48px]">
              {title}
            </h2>
            {subtitle && (
              <p className="text-muted-foreground mt-3 text-[15px] sm:text-[16px] lg:mt-4 lg:text-[18px]">
                {subtitle}
              </p>
            )}
          </div>
          <div className="flex flex-col gap-2">
            {items.map((item, index) => {
              const isActive = index === activeIndex;
              return (
                <div
                  key={item.id}
                  className={cn(
                    "rounded-lg transition-[background-color,box-shadow] duration-200",
                    isActive && "bg-card shadow-sm",
                  )}
                >
                  <h3 className="text-[17px] leading-snug font-medium lg:text-[20px] xl:text-[22px]">
                    <button
                      type="button"
                      onClick={() => setActiveId(item.id)}
                      aria-expanded={isActive}
                      aria-controls={isActive ? `${id}-${item.id}` : undefined}
                      // One row is always open, so the open one cannot be closed.
                      aria-disabled={isActive}
                      className={cn(
                        "group focus-visible:ring-ring focus-visible:ring-offset-background flex w-full items-center gap-4 rounded-lg p-5 text-left transition-[color,scale] duration-150 ease-out outline-none focus-visible:ring-2 focus-visible:ring-offset-2 lg:gap-5 lg:p-6 xl:p-7",
                        isActive
                          ? "text-foreground"
                          : "text-muted-foreground hover:text-foreground cursor-pointer active:scale-[0.98]",
                      )}
                    >
                      <span
                        aria-hidden
                        className={cn(
                          "shrink-0 transition-colors",
                          isActive && activeColor,
                        )}
                      >
                        {item.icon}
                      </span>
                      {item.title}
                    </button>
                  </h3>
                  <AnimatePresence initial={false}>
                    {isActive && (
                      <motion.div
                        id={`${id}-${item.id}`}
                        initial={{ height: 0, opacity: 0, marginTop: 0 }}
                        animate={{ height: "auto", opacity: 1, marginTop: -12 }}
                        exit={{ height: 0, opacity: 0, marginTop: 0 }}
                        transition={{
                          duration: prefersReducedMotion ? 0 : 0.25,
                          ease: EASE,
                          opacity: { duration: 0.2, ease: EASE },
                        }}
                        className="overflow-hidden"
                      >
                        {/* Lined up with the title, past the icon. */}
                        <div className="pr-5 pb-5 pl-[60px] lg:pr-6 lg:pb-6 lg:pl-[68px] xl:pl-[72px]">
                          <p className="text-muted-foreground text-[14px] leading-relaxed lg:text-[15px] xl:text-[16px]">
                            {item.description}
                          </p>
                          {item.cta && item.href && (
                            <a
                              href={item.href}
                              className={cn(
                                "focus-visible:ring-ring mt-3 inline-block rounded-sm text-[14px] font-medium underline-offset-4 outline-none hover:underline focus-visible:ring-2 lg:text-[15px]",
                                activeColor,
                              )}
                            >
                              {item.cta}
                              <span className="sr-only">: {item.title}</span>
                            </a>
                          )}
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              );
            })}
          </div>
        </div>

        {/* Right: Phone mockup. Every image stays mounted, so a switch never waits for a download. */}
        <div className="relative h-[420px] w-full overflow-hidden mask-[linear-gradient(to_top,transparent_3%,rgb(0_0_0/0.2)_12%,black_24%)] sm:h-[500px] md:h-[600px] lg:h-[700px] lg:w-1/2 xl:h-[800px]">
          {items.map((item, index) => {
            const isActive = index === activeIndex;
            // Leaves up, arrives from below; the other way round when going back.
            const offset =
              isActive || prefersReducedMotion
                ? 0
                : index < activeIndex
                  ? -30
                  : 30;
            return (
              <motion.div
                key={item.id}
                aria-hidden={!isActive}
                initial={false}
                animate={{
                  opacity: isActive ? 1 : 0,
                  // A full transform string runs on the GPU; Motion's `y` does not.
                  transform: `translateY(${offset}px)`,
                }}
                transition={{ duration: isActive ? 0.35 : 0.2, ease: EASE }}
                className="pointer-events-none absolute top-4 flex h-full w-full justify-center sm:top-10 lg:top-12"
              >
                <div className="relative h-full w-auto max-w-[85%] md:max-w-[80%] lg:max-w-[85%]">
                  <Image
                    src={item.image}
                    alt=""
                    width={450}
                    height={900}
                    // Unoptimized: spares consumers from having to configure
                    // images.remotePatterns for a hosted URL.
                    unoptimized
                    className="h-full w-full object-contain object-top drop-shadow-2xl"
                  />
                  {item.overlayImage && (
                    <motion.div
                      initial={false}
                      animate={
                        isActive
                          ? { scale: 1, opacity: 1 }
                          : { scale: 0.92, opacity: 0 }
                      }
                      transition={{
                        delay: isActive ? 0.15 : 0,
                        type: "spring",
                        stiffness: 200,
                        damping: 28,
                      }}
                      className="absolute top-[10%] left-1/2 z-20 w-[22%] -translate-x-1/2 md:w-[25%]"
                    >
                      <Image
                        src={item.overlayImage}
                        alt=""
                        width={100}
                        height={100}
                        className="h-auto w-full rounded-3xl drop-shadow-2xl md:rounded-4xl"
                        unoptimized
                      />
                    </motion.div>
                  )}
                </div>
              </motion.div>
            );
          })}
        </div>
      </div>
    </MotionConfig>
  );
};

export { FeatureShowcase };
export default FeatureShowcase;
