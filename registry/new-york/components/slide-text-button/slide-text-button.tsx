"use client";

import React from "react";
import { motion, MotionConfig, useReducedMotion } from "motion/react";
import { cn } from "@/lib/utils";

// The button switches between three states, "rest", "hover" and "tap", and
// Motion passes the name down, so every part below moves together.
const EASE_OUT = [0.23, 1, 0.32, 1] as const;

// No "hover" here: hover outranks the press, so naming it would cancel the
// squeeze. With reduced motion the press only changes brightness.
const buttonVariants = (reduced: boolean) => ({
  rest: { scale: 1, filter: "brightness(1)" },
  tap: reduced
    ? { scale: 1, filter: "brightness(0.85)" }
    : { scale: 0.97, filter: "brightness(1)" },
});

const pressTransition = { duration: 0.16, ease: EASE_OUT };

// Tap matches hover, so a finger held on the button sees the second label too.
const circleVariants = {
  rest: { scale: 0, opacity: 0 },
  hover: { scale: 1, opacity: 1 },
  tap: { scale: 1, opacity: 1 },
};

const circleTransition = {
  type: "tween" as const,
  duration: 0.25,
  ease: [0.22, 1, 0.36, 1] as const,
};

const slideVariants = {
  rest: { y: "0%" },
  hover: { y: "-50%" },
  tap: { y: "-50%" },
};

const slideTransition = {
  type: "spring" as const,
  stiffness: 250,
  damping: 32,
};

const DefaultIcon = () => (
  <svg
    className="h-10 w-10"
    aria-hidden="true"
    focusable="false"
    xmlns="http://www.w3.org/2000/svg"
    fill="none"
    viewBox="0 0 23 18"
  >
    <path
      fill="currentColor"
      d="M19.46 1.496A18.3 18.3 0 0 0 14.785 0a.1.1 0 0 0-.077.034c-.197.37-.427.855-.58 1.226a17.2 17.2 0 0 0-5.257 0A11 11 0 0 0 8.278.034C8.268.01 8.234 0 8.202 0c-1.643.292-3.21.8-4.677 1.496-.011 0-.022.011-.033.022-2.98 4.578-3.8 9.032-3.395 13.44 0 .023.01.046.032.057 1.972 1.485 3.867 2.384 5.74 2.98.032.012.065 0 .076-.022.438-.619.833-1.271 1.172-1.957.022-.045 0-.09-.044-.101a13 13 0 0 1-1.796-.878c-.044-.022-.044-.09-.01-.123.12-.09.24-.192.36-.282a.07.07 0 0 1 .077-.01c3.768 1.765 7.831 1.765 11.555 0a.07.07 0 0 1 .077.01c.12.102.241.192.361.293.044.034.044.101-.01.124-.57.348-1.172.63-1.797.877-.044.011-.054.067-.044.101.351.686.745 1.338 1.172 1.957.033.011.066.023.099.011 1.884-.596 3.779-1.496 5.75-2.98a.06.06 0 0 0 .033-.056c.482-5.095-.8-9.515-3.395-13.44-.011-.012-.022-.023-.044-.023M7.688 12.27c-1.128 0-2.07-1.069-2.07-2.385s.92-2.384 2.07-2.384c1.16 0 2.08 1.08 2.07 2.384 0 1.316-.92 2.385-2.07 2.385m7.634 0c-1.128 0-2.07-1.069-2.07-2.385s.92-2.384 2.07-2.384c1.16 0 2.08 1.08 2.07 2.384 0 1.316-.91 2.385-2.07 2.385"
    ></path>
  </svg>
);

/**
 * motion.button props minus the ones the button drives itself, plus the two
 * labels it slides between.
 */
export interface SlideTextButtonProps extends Omit<
  React.ComponentProps<typeof motion.button>,
  | "children"
  | "initial"
  | "animate"
  | "whileHover"
  | "whileFocus"
  | "whileTap"
  | "variants"
> {
  /** Content shown at rest. @default built-in icon */
  initialText?: React.ReactNode;
  /** Content shown on hover, keyboard focus or while pressed. @default built-in icon */
  hoverText?: React.ReactNode;
}

/**
 * A button that slides from one label to another while a circle grows behind
 * them. Both labels sit in a strip twice the button's height, and the strip
 * moves up by half.
 */
export default function SlideTextButton({
  initialText,
  hoverText = <DefaultIcon />,
  className,
  "aria-label": ariaLabel,
  ...props
}: SlideTextButtonProps) {
  const reduced = useReducedMotion() ?? false;
  const [pressed, setPressed] = React.useState(false);

  // A disabled button gets no key-up event, so let go of the press here.
  // That is also why this is state and not Motion's `whileTap`.
  if (props.disabled && pressed) setPressed(false);

  return (
    <MotionConfig reducedMotion="user">
      <motion.button
        initial="rest"
        animate={pressed ? "tap" : "rest"}
        whileHover="hover"
        whileFocus="hover"
        variants={buttonVariants(reduced)}
        transition={pressTransition}
        type="button"
        // Your own text names the button; only the bare icon needs a fallback.
        aria-label={
          ariaLabel ?? (initialText == null ? "Slide text button" : undefined)
        }
        className={cn(
          "bg-secondary focus-visible:ring-ring focus-visible:ring-offset-background relative h-[66px] w-[70px] cursor-pointer touch-manipulation overflow-hidden rounded-md outline-none focus-visible:ring-2 focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50",
          className,
        )}
        {...props}
        onTapStart={(event, info) => {
          setPressed(true);
          props.onTapStart?.(event, info);
        }}
        onTap={(event, info) => {
          setPressed(false);
          props.onTap?.(event, info);
        }}
        onTapCancel={(event, info) => {
          setPressed(false);
          props.onTapCancel?.(event, info);
        }}
        // Motion's tap covers pointer, touch and Enter, but not Space.
        onKeyDown={(event) => {
          if (event.key === " ") setPressed(true);
          props.onKeyDown?.(event);
        }}
        onKeyUp={(event) => {
          if (event.key === " ") setPressed(false);
          props.onKeyUp?.(event);
        }}
        onBlur={(event) => {
          setPressed(false);
          props.onBlur?.(event);
        }}
      >
        <motion.div
          variants={circleVariants}
          // Reduced motion swaps circle and label at once, so the light label
          // is never left on the light background.
          transition={reduced ? { duration: 0 } : circleTransition}
          className="bg-secondary-foreground absolute top-1/2 left-1/2 h-[90px] w-[90px] -translate-x-1/2 -translate-y-1/2 rounded-full"
        />

        <div className="relative z-10 h-full overflow-hidden">
          <motion.div
            variants={slideVariants}
            transition={slideTransition}
            className="h-[200%]"
          >
            <div className="text-secondary-foreground flex h-1/2 items-center justify-center text-2xl font-semibold">
              {initialText ?? <DefaultIcon />}
            </div>
            {/* Hidden from screen readers, or the name would be both labels. */}
            <div
              aria-hidden
              className="text-secondary flex h-1/2 items-center justify-center text-2xl font-semibold"
            >
              {hoverText}
            </div>
          </motion.div>
        </div>
      </motion.button>
    </MotionConfig>
  );
}
