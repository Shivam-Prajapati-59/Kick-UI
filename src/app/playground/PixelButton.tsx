"use client";

import { motion, useReducedMotion } from "motion/react";
import type { HTMLMotionProps } from "motion/react";
import type { ButtonHTMLAttributes } from "react";
import { useCallback, useEffect, useRef, useState } from "react";

type PixelButtonProps = Omit<
  ButtonHTMLAttributes<HTMLButtonElement>,
  "onAnimationStart" | "onAnimationEnd"
>;
type Ripple = { x: number; y: number; start: number; seed: number };

export default function PixelButton({
  children,
  className,
  onClick,
  ...props
}: PixelButtonProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const ripples = useRef<Ripple[]>([]);
  const pointerPressStartedRipple = useRef(false);
  const frame = useRef<number | null>(null);
  const dimensions = useRef({ width: 0, height: 0, dpr: 1, radius: 0 });
  const color = useRef([255, 52, 127]);
  const reduced = useReducedMotion();
  const [pressed, setPressed] = useState(false);
  const [flash, setFlash] = useState(false);
  const flashTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const drawRef = useRef<(now: number, animate: boolean) => void>(() => {});

  const draw = useCallback((now: number, animate: boolean) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const context = canvas.getContext("2d");
    if (!context) return;
    const { width, height, dpr } = dimensions.current;
    context.setTransform(dpr, 0, 0, dpr, 0, 0);
    context.clearRect(0, 0, width, height);
    const spacing = 8.5;
    const maxRadius = 3.5;
    const offsetX = (width % spacing) / 2 + spacing / 2;
    const offsetY = (height % spacing) / 2 + spacing / 2;
    if (ripples.current.length) {
      const pixel = 1 / dpr;
      for (let y = offsetY; y < height; y += spacing) {
        for (let x = offsetX; x < width; x += spacing) {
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
              radius = Math.max(radius, maxRadius * pop * (1 + pop * 0.8));
              if (pop * 0.98 > alpha) {
                alpha = pop * 0.98;
                ageRatio = age / 640;
              }
            }
          }
          const radiusEdge = dimensions.current.radius;
          const cx = Math.max(radiusEdge, Math.min(x, width - radiusEdge));
          const cy = Math.max(radiusEdge, Math.min(y, height - radiusEdge));
          const inside = radiusEdge
            ? radiusEdge - Math.hypot(x - cx, y - cy)
            : Math.min(x, y, width - x, height - y);
          if (radius > 0.08 && alpha > 0.01) {
            const size = Math.max(pixel, Math.round(radius * 2 * dpr) * pixel);
            const edge = Math.max(0, Math.min(1, (inside - size / 2) / 4));
            if (edge <= 0) continue;
            const left = Math.round((x - size / 2) * dpr) * pixel;
            const top = Math.round((y - size / 2) * dpr) * pixel;
            const corner = size * 0.28;
            const t = 0.62 + 0.38 * (1 - ageRatio);
            const [red, green, blue] = color.current.map((base) =>
              Math.round(base + (255 - base) * t),
            );
            context.fillStyle = `rgba(${red},${green},${blue},${alpha * edge})`;
            context.shadowColor = "rgba(255,255,255,0.55)";
            context.shadowBlur = 5;
            if (typeof context.roundRect === "function") {
              context.beginPath();
              context.roundRect(left, top, size, size, corner);
              context.fill();
            } else {
              context.fillRect(left, top, size, size);
            }
            context.shadowBlur = 0;
            context.fillStyle = `rgba(255,255,255,${Math.min(1, alpha * 1.2) * edge})`;
            const highlightSize = Math.max(
              pixel,
              Math.round(size * 0.28 * dpr) * pixel,
            );
            // Inset so the highlight doesn't square off the rounded corner.
            const inset = Math.round(corner * 0.5 * dpr) * pixel;
            context.fillRect(
              left + inset,
              top + inset,
              highlightSize,
              highlightSize,
            );
          }
        }
      }
    }
    if (animate && ripples.current.length) {
      ripples.current = ripples.current.filter(
        (ripple) => now - ripple.start < 1600,
      );
      if (ripples.current.length)
        frame.current = requestAnimationFrame((time) =>
          drawRef.current(time, true),
        );
      else frame.current = null;
    }
  }, []);
  useEffect(() => {
    const canvas = canvasRef.current;
    const button = buttonRef.current;
    if (!canvas || !button) return;
    drawRef.current = draw;
    const resize = () => {
      const rect = button.getBoundingClientRect();
      const dpr = window.devicePixelRatio || 1;
      const style = getComputedStyle(button);
      const radius = Math.min(
        parseFloat(style.borderTopLeftRadius) || 0,
        rect.height / 2,
      );
      dimensions.current = {
        width: rect.width,
        height: rect.height,
        dpr,
        radius,
      };
      canvas.width = Math.round(rect.width * dpr);
      canvas.height = Math.round(rect.height * dpr);
      draw(performance.now(), false);
    };
    const observer = new ResizeObserver(resize);
    observer.observe(button);
    resize();
    return () => {
      observer.disconnect();
      if (frame.current !== null) cancelAnimationFrame(frame.current);
      if (flashTimer.current) clearTimeout(flashTimer.current);
    };
  }, [draw]);

  // Read the live colour each ripple so theme or class changes are picked up.
  const sampleColor = () => {
    const context = document.createElement("canvas").getContext("2d");
    if (!context || !buttonRef.current) return;
    context.fillStyle = getComputedStyle(buttonRef.current).backgroundColor;
    context.fillRect(0, 0, 1, 1);
    color.current = Array.from(
      context.getImageData(0, 0, 1, 1).data.slice(0, 3),
    );
  };

  const startRipple = (point?: { x: number; y: number }) => {
    if (reduced) {
      setFlash(true);
      if (flashTimer.current) clearTimeout(flashTimer.current);
      flashTimer.current = setTimeout(() => setFlash(false), 160);
      return;
    }
    sampleColor();
    const bounds = buttonRef.current!.getBoundingClientRect();
    const pos = point ?? {
      x: bounds.width / 2,
      y: bounds.height / 2,
    };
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
      ref={buttonRef}
      type={props.type ?? "button"}
      onClick={(event) => {
        if (!pointerPressStartedRipple.current) startRipple();
        pointerPressStartedRipple.current = false;
        onClick?.(event);
      }}
      onPointerDown={(event) => {
        if (!reduced) setPressed(true);
        if (event.pointerType !== "mouse" || event.button === 0) {
          const rect = event.currentTarget.getBoundingClientRect();
          pointerPressStartedRipple.current = true;
          startRipple({
            x: event.clientX - rect.left,
            y: event.clientY - rect.top,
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
        pointerPressStartedRipple.current = false;
        if (
          !event.repeat &&
          (event.key === " " || event.key === "Enter") &&
          !reduced
        )
          setPressed(true);
        props.onKeyDown?.(event);
      }}
      onKeyUp={(event) => {
        setPressed(false);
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
        scale: pressed
          ? { duration: 0.16, ease: [0.23, 1, 0.32, 1] }
          : { type: "spring", bounce: 0, duration: 0.4 },
        filter: { duration: 0.08 },
      }}
      data-pressed={pressed || undefined}
      className={`relative isolate flex h-[50px] w-[min(360px,calc(100vw-48px))] touch-manipulation items-center justify-center overflow-hidden rounded-full bg-[var(--pixel-button-color)] text-[17px] font-semibold tracking-[-0.022em] text-white shadow-[inset_0_0.5px_0_rgba(255,255,255,0.45),inset_0_0_0_0.5px_rgba(255,255,255,0.12)] transition-[box-shadow] duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] select-none [--pixel-button-color:#ff347f] [-webkit-tap-highlight-color:transparent] before:absolute before:inset-0 before:-z-10 before:rounded-[inherit] before:bg-gradient-to-b before:from-white/12 before:to-transparent before:to-60% after:pointer-events-none after:absolute after:inset-0 after:z-[1] after:rounded-[inherit] after:bg-black after:opacity-0 after:transition-opacity after:duration-100 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--pixel-button-color)] data-[pressed=true]:shadow-[inset_0_0.5px_0_rgba(255,255,255,0.3),inset_0_0_0_0.5px_rgba(255,255,255,0.08)] data-[pressed=true]:after:opacity-[0.08] ${className ?? ""}`}
    >
      <canvas
        ref={canvasRef}
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 h-full w-full"
      />
      <span className="relative z-10">{children}</span>
    </motion.button>
  );
}
