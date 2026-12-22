"use client";

import {
  useSyncExternalStore,
  type CSSProperties,
  type ReactNode,
} from "react";
import { ArrowUpRight } from "lucide-react";
import { motion } from "motion/react";
import { cn } from "@/lib/utils";

const REDUCED_MOTION = "(prefers-reduced-motion: reduce)";

function subscribeReducedMotion(onChange: () => void) {
  const query = window.matchMedia(REDUCED_MOTION);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
}

/** False on the server and while hydrating, so both render the same markup. */
export function useReducedMotion() {
  return useSyncExternalStore(
    subscribeReducedMotion,
    () => window.matchMedia(REDUCED_MOTION).matches,
    () => false,
  );
}

/* ------------------------------------------------------------------ */
/*  Layout                                                            */
/* ------------------------------------------------------------------ */

export function Section({
  id,
  tag,
  children,
  className,
  style,
}: {
  id: string;
  /** Small label pinned to the right edge of the section's top rule. */
  tag?: string;
  children: ReactNode;
  className?: string;
  style?: CSSProperties;
}) {
  return (
    <section
      id={id}
      style={style}
      className={cn(
        "border-border relative scroll-mt-20 border-t px-6 py-20 sm:px-10 sm:py-28 lg:px-14",
        className,
      )}
    >
      <Diamond className="-top-[5px] -left-[5px]" />
      <Diamond className="-top-[5px] -right-[5px]" />
      {tag ? (
        <span className="border-border text-muted-foreground absolute top-0 right-0 flex items-center gap-1.5 border-b border-l bg-[var(--night-bg,var(--background))] px-2.5 py-1 font-mono text-[10px] tracking-[0.14em] uppercase">
          <span
            aria-hidden="true"
            className="size-1.5 bg-[var(--halyard-accent)]"
          />
          {tag}
        </span>
      ) : null}
      {children}
    </section>
  );
}

function Diamond({ className }: { className: string }) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        "absolute z-10 size-2.5 rotate-45 border border-[color-mix(in_oklch,var(--foreground)_50%,transparent)] bg-[var(--background)]",
        className,
      )}
    />
  );
}

/** Serif display heading: `lead` in ink, `rest` in muted grey. */
export function Display({
  lead,
  rest,
  as: Tag = "h2",
  stacked = false,
  className,
}: {
  lead: string;
  rest?: string;
  as?: "h1" | "h2" | "p";
  /** Put `rest` on its own line. */
  stacked?: boolean;
  className?: string;
}) {
  return (
    <Tag
      style={{ fontFamily: "var(--font-display, inherit)" }}
      className={cn(
        "text-4xl leading-[1.02] font-light tracking-[-0.035em] text-balance sm:text-5xl lg:text-[4rem]",
        className,
      )}
    >
      {lead}
      {rest ? (
        <>
          {stacked ? <br /> : " "}
          <span className="text-muted-foreground">{rest}</span>
        </>
      ) : null}
    </Tag>
  );
}

export function SectionTab({
  index,
  label,
  className,
}: {
  index: string;
  label: string;
  className?: string;
}) {
  return (
    <p
      className={cn(
        "text-muted-foreground font-mono text-[11px] tracking-[0.18em] uppercase",
        className,
      )}
    >
      {index}
      <span aria-hidden="true"> · </span>
      {label}
    </p>
  );
}

export function Eyebrow({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "text-muted-foreground inline-flex items-center gap-2 font-mono text-[11px] tracking-[0.18em] uppercase",
        className,
      )}
    >
      <span
        aria-hidden="true"
        className="inline-block size-1.5 bg-[var(--halyard-accent)]"
      />
      {children}
    </span>
  );
}

export function Chip({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "border-border text-muted-foreground inline-flex items-center rounded-full border px-2.5 py-1 font-mono text-[10px] tracking-[0.14em] uppercase",
        className,
      )}
    >
      {children}
    </span>
  );
}

export function Reveal({
  children,
  delay = 0,
  className,
}: {
  children: ReactNode;
  delay?: number;
  className?: string;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-80px" }}
      transition={{ duration: 0.5, delay, ease: [0.22, 1, 0.36, 1] }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

/* ------------------------------------------------------------------ */
/*  Controls                                                          */
/* ------------------------------------------------------------------ */

// Isometric 3D block buttons. The side faces ride on the face and shrink
// (a transform scale, so it animates in step with the face's slide): as the
// face moves d px along the 45deg extrusion, each side loses d px of depth,
// so the block's base edge never moves.
const DEPTH = 6;

const buttonVariants = {
  primary: {
    face: "border-foreground bg-foreground text-background",
    right: "bg-[color-mix(in_oklch,var(--halyard-accent)_72%,black)]",
    bottom: "bg-[var(--halyard-accent)]",
  },
  secondary: {
    face: "border-foreground bg-background text-foreground",
    right:
      "bg-[color-mix(in_oklch,var(--foreground)_16%,var(--background))] group-hover:bg-[color-mix(in_oklch,var(--halyard-accent)_72%,black)]",
    bottom:
      "bg-[color-mix(in_oklch,var(--foreground)_8%,var(--background))] group-hover:bg-[var(--halyard-accent)]",
  },
};

const buttonSizes = {
  sm: "h-9 gap-1.5 px-4 text-[13px]",
  md: "h-11 gap-2 px-5 text-sm",
};

const EASE = "ease-[cubic-bezier(0.22,1,0.36,1)]";

export function Button({
  children,
  href,
  variant = "primary",
  size = "md",
  arrow = false,
  className,
  onClick,
  type = "button",
}: {
  children: ReactNode;
  href?: string;
  variant?: keyof typeof buttonVariants;
  size?: keyof typeof buttonSizes;
  arrow?: boolean;
  className?: string;
  onClick?: () => void;
  type?: "button" | "submit";
}) {
  const v = buttonVariants[variant];
  const classes = cn(
    "group focus-visible:ring-ring focus-visible:ring-offset-background relative mr-[6px] mb-[6px] inline-flex rounded-none font-medium outline-none focus-visible:ring-2 focus-visible:ring-offset-2",
    className,
  );
  const side = cn(
    "border-foreground pointer-events-none absolute origin-top-left border transition-[transform,background-color] duration-[420ms] group-active:duration-150 motion-reduce:transition-none",
    EASE,
  );

  const content = (
    <>
      {/* The face slides; its sides shrink as it goes. */}
      <span
        className={cn(
          "relative z-[1] inline-flex w-full items-center justify-center border transition-transform duration-[420ms] will-change-transform group-hover:translate-x-[3px] group-hover:translate-y-[3px] group-active:translate-x-[6px] group-active:translate-y-[6px] group-active:duration-150 motion-reduce:transition-none",
          EASE,
          v.face,
          buttonSizes[size],
        )}
      >
        <span
          aria-hidden="true"
          style={{ width: DEPTH }}
          className={cn(
            side,
            "top-[-1px] left-[calc(100%+1px)] h-[calc(100%+2px)] [transform:skewY(45deg)_scaleX(1)] border-l-0 group-hover:[transform:skewY(45deg)_scaleX(0.5)] group-active:[transform:skewY(45deg)_scaleX(0)]",
            v.right,
          )}
        />
        <span
          aria-hidden="true"
          style={{ height: DEPTH }}
          className={cn(
            side,
            "top-[calc(100%+1px)] left-[-1px] w-[calc(100%+2px)] [transform:skewX(45deg)_scaleY(1)] border-t-0 group-hover:[transform:skewX(45deg)_scaleY(0.5)] group-active:[transform:skewX(45deg)_scaleY(0)]",
            v.bottom,
          )}
        />
        <span className="relative">{children}</span>
        {arrow ? (
          <ArrowUpRight
            aria-hidden="true"
            className={cn(
              "relative size-4 transition-transform duration-[420ms] group-hover:translate-x-0.5 group-hover:-translate-y-0.5 motion-reduce:transition-none",
              EASE,
            )}
          />
        ) : null}
      </span>
    </>
  );

  if (href) {
    return (
      <a href={href} onClick={onClick} className={classes}>
        {content}
      </a>
    );
  }

  return (
    <button type={type} onClick={onClick} className={classes}>
      {content}
    </button>
  );
}

/** Triangular pennant on a mast; the accent fill is the template colour. */
export function BrandMark({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 20 20"
      aria-hidden="true"
      className={className}
      fill="none"
    >
      <path
        d="M4.25 2v16"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
      <path
        d="M5.5 3h11l-3.4 4.5 3.4 4.5h-11V3Z"
        fill="var(--halyard-accent)"
      />
    </svg>
  );
}
