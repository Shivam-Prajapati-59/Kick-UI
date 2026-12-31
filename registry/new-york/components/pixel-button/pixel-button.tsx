"use client";

import * as React from "react";
import { motion, useReducedMotion } from "motion/react";
import type { HTMLMotionProps } from "motion/react";
import { cn } from "@/lib/utils";

/** Native button props, `ref` included, minus the handlers Motion types differently. */
export type PixelButtonProps = Omit<
  React.ComponentProps<"button">,
  "onAnimationStart" | "onAnimationEnd"
>;

/** One wave of dots: where it started, when, and a seed that varies the dots. */
type Ripple = {
  x: number;
  y: number;
  start: number;
  seed: number;
};

/**
 * A button that answers a press with a halftone wave from the pointer. Motion
 * handles the squeeze; the dots are drawn on a canvas, because one wave moves
 * dozens of them and that many elements would be slow.
 */
export function PixelButton({
  children,
  className,
  onClick,
  ...props
}: PixelButtonProps) {
  const canvasRef = React.useRef<HTMLCanvasElement>(null);
  const ripples = React.useRef<Ripple[]>([]);
  const frame = React.useRef<number | null>(null);
  const dimensions = React.useRef({ width: 0, height: 0, dpr: 1 });
  const color = React.useRef([255, 52, 127]);
  const reduced = useReducedMotion();
  const [pressed, setPressed] = React.useState(false);
  const [flash, setFlash] = React.useState(false);
  const flashTimer = React.useRef<ReturnType<typeof setTimeout> | null>(null);
  const drawRef = React.useRef<(now: number, animate: boolean) => void>(
    () => {},
  );

  // A disabled button gets no key-up event, so let go of the press here.
  if (props.disabled && pressed) setPressed(false);

  /** Paints one frame of every live wave, then books the next frame. */
  const draw = React.useCallback((now: number, animate: boolean) => {
    const canvas = canvasRef.current;
    const context = canvas?.getContext("2d");
    if (!context) {
      // Nothing to paint on: drop the ripples so a later press can start fresh.
      ripples.current = [];
      frame.current = null;
      return;
    }
    const { width, height, dpr } = dimensions.current;
    context.setTransform(dpr, 0, 0, dpr, 0, 0);
    context.clearRect(0, 0, width, height);
    // Diamond (45°) halftone lattice, edge to edge; the rounded clip trims the
    // outer dots. Rows sit half a step apart and alternate rows shift half.
    const spacing = 15.5;
    const maxRadius = 7.2;
    const pixel = 1 / dpr;
    if (ripples.current.length) {
      const rowStep = spacing / 2;
      const offsetX = (width % spacing) / 2;
      const offsetY = (height % rowStep) / 2;
      for (let row = 0, y = offsetY; y < height; row += 1, y += rowStep) {
        const shift = row % 2 ? spacing / 2 : 0;
        for (
          let x = offsetX + shift - spacing;
          x < width + spacing;
          x += spacing
        ) {
          let radius = 0;
          let alpha = 0;
          let ageRatio = 1;
          for (const ripple of ripples.current) {
            const dx = x - ripple.x;
            const dy = y - ripple.y;
            const distance = Math.hypot(dx, dy);
            const jitter =
              ((Math.sin(x * 12.9898 + y * 78.233 + ripple.seed) + 1) / 2) * 38;
            const age = now - ripple.start - distance / 0.72 - jitter;
            if (age >= 0 && age < 640) {
              const strength = Math.sin((Math.PI * age) / 640);
              const pop = strength * (1 - Math.min(1, age / 500));
              // Halftone ramp: small near the press, near-touching far away.
              const grow = 0.55 + 0.9 * Math.min(1, distance / width);
              radius = Math.max(
                radius,
                maxRadius * grow * pop * (1 + pop * 0.8),
              );
              if (Math.min(1, pop * 1.9) > alpha) {
                alpha = Math.min(1, pop * 1.9);
                ageRatio = age / 640;
              }
            }
          }
          if (radius > 0.08 && alpha > 0.01) {
            const size = Math.max(pixel, radius * 2);
            // Flat, soft, pale dots: a tint of the button colour, no gloss.
            const t = 0.5 + 0.15 * (1 - ageRatio);
            const [red, green, blue] = color.current.map((base) =>
              Math.round(base + (255 - base) * t),
            );
            const fill = `rgba(${red},${green},${blue},${alpha})`;
            context.fillStyle = fill;
            context.beginPath();
            context.arc(x, y, size / 2, 0, Math.PI * 2);
            context.fill();
          }
        }
      }
    }
    if (animate && ripples.current.length) {
      // Live until the wave (plus jitter and the 640ms pop) clears the farthest
      // dot at the current size, so a button that grows mid-ripple still fills.
      ripples.current = ripples.current.filter((ripple) => {
        const farthest = Math.hypot(
          Math.max(ripple.x, width - ripple.x) + spacing,
          Math.max(ripple.y, height - ripple.y) + spacing,
        );
        return now < ripple.start + farthest / 0.72 + 38 + 640;
      });
      if (!ripples.current.length) context.clearRect(0, 0, width, height);
      if (ripples.current.length)
        frame.current = requestAnimationFrame((time) =>
          drawRef.current(time, true),
        );
      else frame.current = null;
    }
  }, []);

  React.useEffect(() => {
    const canvas = canvasRef.current;
    const button = canvas?.closest("button");
    if (!canvas || !button) return;
    drawRef.current = draw;
    const resize = () => {
      // Layout size, unaffected by the press scale or a scaled ancestor.
      const width = button.offsetWidth;
      const height = button.offsetHeight;
      const dpr = window.devicePixelRatio || 1;
      dimensions.current = { width, height, dpr };
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      draw(performance.now(), false);
    };
    const observer = new ResizeObserver(resize);
    observer.observe(button);
    // A display or zoom change alters the pixel ratio without a layout change.
    let media: MediaQueryList | null = null;
    const watchRatio = () => {
      media?.removeEventListener("change", onRatioChange);
      media = window.matchMedia(
        `(resolution: ${window.devicePixelRatio || 1}dppx)`,
      );
      media.addEventListener("change", onRatioChange);
    };
    const onRatioChange = () => {
      resize();
      watchRatio();
    };
    watchRatio();
    resize();
    return () => {
      observer.disconnect();
      media?.removeEventListener("change", onRatioChange);
      if (frame.current !== null) cancelAnimationFrame(frame.current);
      if (flashTimer.current) clearTimeout(flashTimer.current);
    };
  }, [draw]);

  // Read the live colour each ripple so theme or class changes are picked up.
  const sampleColor = () => {
    const button = canvasRef.current?.closest("button");
    const context = document.createElement("canvas").getContext("2d");
    if (!context || !button) return;
    context.fillStyle = getComputedStyle(button).backgroundColor;
    context.fillRect(0, 0, 1, 1);
    color.current = Array.from(
      context.getImageData(0, 0, 1, 1).data.slice(0, 3),
    );
  };

  /** Starts a wave at `point`, or a brief flash when motion is reduced. */
  const startRipple = (point?: { x: number; y: number }) => {
    if (reduced) {
      setFlash(true);
      if (flashTimer.current) clearTimeout(flashTimer.current);
      flashTimer.current = setTimeout(() => setFlash(false), 160);
      return;
    }
    sampleColor();
    const { width, height } = dimensions.current;
    const pos = point ?? { x: width / 2, y: height / 2 };
    ripples.current.push({
      x: pos.x,
      y: pos.y,
      start: performance.now(),
      seed: Math.random() * 1000,
    });
    if (frame.current === null)
      frame.current = requestAnimationFrame((time) => draw(time, true));
  };

  return (
    <motion.button
      {...(props as unknown as HTMLMotionProps<"button">)}
      type={props.type ?? "button"}
      onClick={(event) => {
        // Pointer clicks (detail > 0) already rippled on pointerdown; keyboard
        // and programmatic clicks get a centred one.
        if (event.detail === 0) startRipple();
        onClick?.(event);
      }}
      onPointerDown={(event) => {
        // Main button only, so a right click does not look like a press.
        if (event.button === 0) {
          if (!reduced) setPressed(true);
          // Map the on-screen point back to layout pixels, so transforms on
          // the button or its ancestors don't shift the ripple.
          const rect = event.currentTarget.getBoundingClientRect();
          const { width, height } = dimensions.current;
          startRipple({
            x: ((event.clientX - rect.left) * width) / (rect.width || 1),
            y: ((event.clientY - rect.top) * height) / (rect.height || 1),
          });
        }
        props.onPointerDown?.(event);
      }}
      onPointerUp={(event) => {
        setPressed(false);
        props.onPointerUp?.(event);
      }}
      onPointerCancel={(event) => {
        setPressed(false);
        props.onPointerCancel?.(event);
      }}
      onPointerLeave={(event) => {
        setPressed(false);
        props.onPointerLeave?.(event);
      }}
      onKeyDown={(event) => {
        if (
          !event.repeat &&
          (event.key === " " || event.key === "Enter") &&
          !reduced
        )
          setPressed(true);
        props.onKeyDown?.(event);
      }}
      onKeyUp={(event) => {
        if (event.key === " " || event.key === "Enter") setPressed(false);
        props.onKeyUp?.(event);
      }}
      onBlur={(event) => {
        setPressed(false);
        props.onBlur?.(event);
      }}
      animate={{
        scale: pressed && !reduced ? 0.97 : 1,
        filter: flash ? "brightness(1.25)" : "brightness(1)",
      }}
      transition={{
        // Quick down, and a spring back up that never overshoots.
        scale: pressed
          ? { duration: 0.16, ease: [0.23, 1, 0.32, 1] }
          : { type: "spring", bounce: 0, duration: 0.25 },
        filter: { duration: 0.08 },
      }}
      data-pressed={pressed || undefined}
      className={cn(
        "text-primary-foreground relative isolate flex h-[50px] cursor-pointer touch-manipulation items-center justify-center overflow-hidden rounded-full bg-[var(--pixel-button-color)] px-8 text-[17px] font-semibold tracking-[-0.022em] shadow-[inset_0_0.5px_0_rgba(255,255,255,0.45),inset_0_0_0_0.5px_rgba(255,255,255,0.12)] transition-[box-shadow] duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] select-none [--pixel-button-color:var(--primary)] [-webkit-tap-highlight-color:transparent] before:absolute before:inset-0 before:-z-10 before:rounded-[inherit] before:bg-gradient-to-b before:from-white/12 before:to-transparent before:to-60% after:pointer-events-none after:absolute after:inset-0 after:z-[1] after:rounded-[inherit] after:bg-black after:opacity-0 after:transition-opacity after:duration-100 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--pixel-button-color)] disabled:pointer-events-none disabled:opacity-50 data-[pressed=true]:shadow-[inset_0_0.5px_0_rgba(255,255,255,0.3),inset_0_0_0_0.5px_rgba(255,255,255,0.08)] data-[pressed=true]:after:opacity-[0.08]",
        className,
      )}
    >
      <canvas
        ref={canvasRef}
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 h-full w-full"
      />
      <span className="relative z-10 [text-shadow:0_1px_2px_rgb(0_0_0/0.14)]">
        {children}
      </span>
    </motion.button>
  );
}
