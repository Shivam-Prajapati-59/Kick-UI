"use client";

import { useEffect, useRef, type ComponentProps } from "react";
import { cn } from "@/lib/utils";

/** Native button props, `ref` included; children is the label and className merges with the default styles. */
export type StardustButtonProps = ComponentProps<"button">;

const STYLE = `
:where(.stardust-button) {
  --stardust-button-c1: rgb(192 75 255);
  --stardust-button-c2: rgb(106 91 254);
  --stardust-button-c3: rgb(47 154 254);
  --stardust-button-c4: rgb(25 229 192);
  background: rgb(5 5 7);
  box-shadow: 0 0 0 1px rgba(255, 255, 255, 0.55), 0 0 5px 1px rgba(255, 255, 255, 0.8);
  transition: transform 160ms cubic-bezier(0.23, 1, 0.32, 1), filter 160ms ease;
}
.stardust-button:active { transform: scale(0.97); }
.stardust-button__ring, .stardust-button__halo {
  position: absolute;
  inset: 0;
  overflow: hidden;
  border-radius: inherit;
  pointer-events: none;
}
.stardust-button__ring { z-index: 0; }
.stardust-button__halo {
  inset: -2px;
  z-index: -1;
  opacity: 0;
  visibility: hidden;
  filter: blur(6px);
  transition: opacity 220ms ease, visibility 220ms;
}
@media (hover: hover) and (pointer: fine) {
  .stardust-button:enabled:hover .stardust-button__halo { opacity: 0.6; visibility: visible; }
}
.stardust-button:focus-visible .stardust-button__halo { opacity: 0.6; visibility: visible; }
.stardust-button__spin {
  position: absolute;
  top: 50%;
  left: 50%;
  width: max(160%, 220px);
  aspect-ratio: 1;
  border-radius: 50%;
  background: conic-gradient(from 0deg, transparent 0 68%, var(--stardust-button-c1) 72%, var(--stardust-button-c2) 76%, white 79%, var(--stardust-button-c2) 82%, var(--stardust-button-c3) 86%, var(--stardust-button-c4) 90%, transparent 95%);
  animation: stardust-button-rotate 4s linear infinite;
}
.stardust-button__spin--forward { transform: translate(-50%, -50%); }
.stardust-button__spin--reverse {
  transform: translate(-50%, -50%) rotate(170deg);
  animation-name: stardust-button-rotate-reverse;
  animation-duration: 5s;
}
.stardust-button__fill {
  position: absolute;
  inset: 2px;
  z-index: 1;
  border-radius: inherit;
  background: rgb(5 5 7);
  filter: blur(1.2px);
}
.stardust-button__dots {
  position: absolute;
  top: 2px;
  left: 2px;
  z-index: 2;
  width: calc(100% - 4px);
  height: calc(100% - 4px);
  border-radius: inherit;
}
@keyframes stardust-button-rotate { to { transform: translate(-50%, -50%) rotate(360deg); } }
@keyframes stardust-button-rotate-reverse { to { transform: translate(-50%, -50%) rotate(-190deg); } }
@media (prefers-reduced-motion: reduce) {
  .stardust-button__spin { animation: none !important; }
  .stardust-button:active { transform: none; filter: brightness(0.8); }
}
`;

/**
 * A dark pill with a border that keeps turning. CSS runs the endless spin and
 * the press, so they stay smooth while the page is busy; a canvas draws the
 * stars, because there are hundreds of them.
 */
export function StardustButton({
  className,
  type = "button",
  children,
  ...props
}: StardustButtonProps) {
  return (
    <>
      <button
        type={type}
        className={cn(
          "stardust-button focus-visible:outline-ring relative isolate inline-flex h-14 cursor-pointer items-center justify-center rounded-full px-8 text-lg font-medium text-white focus-visible:outline-2 focus-visible:outline-offset-4 disabled:pointer-events-none disabled:opacity-50",
          className,
        )}
        {...props}
      >
        <span aria-hidden="true" className="stardust-button__halo">
          <span className="stardust-button__spin stardust-button__spin--forward" />
          <span className="stardust-button__spin stardust-button__spin--reverse" />
        </span>
        <span aria-hidden="true" className="stardust-button__ring">
          <span className="stardust-button__spin stardust-button__spin--forward" />
          <span className="stardust-button__spin stardust-button__spin--reverse" />
          <span className="stardust-button__fill" />
          <StardustDots />
        </span>
        <span className="relative z-10">{children}</span>
      </button>
      <style href="stardust-button" precedence="default">
        {STYLE}
      </style>
    </>
  );
}

const GAP = 5.5; // px between stars
const SWAY = 2; // px a star drifts
const FADE_IN = 0.25; // seconds
const FADE_OUT = 0.18; // seconds
const FRAME = 1000 / 60; // draw at 60fps, even on faster screens
const TAU = Math.PI * 2;
const SPIN = 4000; // ms per border turn, same as the CSS animation

/** The star grid. Faint at rest; brightens and sways on hover or key focus. */
function StardustDots() {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    const button = canvas?.closest("button");
    const ctx = canvas?.getContext("2d");
    if (!canvas || !button || !ctx) return;

    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const canHover = window.matchMedia("(hover: hover) and (pointer: fine)");
    const forwardSpin = button.querySelector(
      ".stardust-button__ring .stardust-button__spin--forward",
    );
    // The border's own animation, so the star colours turn with it.
    let spinAnimation = forwardSpin?.getAnimations()[0];
    let w = 0;
    let h = 0;
    let colorContext: CanvasRenderingContext2D | null = null;
    let dots = new Float32Array(0);
    let tints: string[] = [];
    let raf = 0;
    let last = 0;
    let t = 0;
    let on = 0;
    let target = 0;
    let hovered = false;
    let focused = false;

    /** Paints every star once. `on` runs from 0 (rest) to 1 (lit). */
    const draw = () => {
      ctx.clearRect(0, 0, w, h);
      const e = 1 - (1 - on) ** 3; // ease-out
      const reduce = reducedMotion.matches;
      const sway = reduce ? 0 : SWAY * e;
      const arm = 0.4 + 0.6 * e;
      const currentTime = Number(spinAnimation?.currentTime ?? 0);
      const turn = reduce ? 0 : (currentTime / SPIN) % 1;
      let tint = -1;
      for (let i = 0; i < dots.length; i += 5) {
        const x = dots[i];
        const y = dots[i + 1];
        const next = Math.floor(((dots[i + 2] - turn + 1) % 1) * tints.length);
        if (next !== tint) ctx.fillStyle = tints[(tint = next)];
        const p = TAU * (dots[i + 3] - t / 2.6);
        const q = TAU * (dots[i + 4] - t / 1.9);
        const sp = Math.sin(p);
        const cq = Math.cos(q);
        const px = x + sway * sp;
        const py = y + sway * cq;
        ctx.globalAlpha = Math.min(0.1 + 0.4 * e * (0.6 + 0.4 * sp * cq), 1);
        ctx.fillRect(px - arm, py - 0.3, arm * 2, 0.6);
        ctx.fillRect(px - 0.3, py - arm, 0.6, arm * 2);
      }
    };

    /** One frame: move `on` towards `target`, draw, and stop once at rest. */
    const tick = (now: number) => {
      if (document.hidden) {
        raf = 0;
        last = 0;
        return;
      }
      if (last && now - last < FRAME) {
        raf = requestAnimationFrame(tick);
        return;
      }
      const dt = last ? Math.min((now - last) / 1000, 0.05) : 0;
      last = now;
      const reduce = reducedMotion.matches;
      if (!reduce) t += dt;
      const step = reduce ? 1 : dt / (target > on ? FADE_IN : FADE_OUT);
      on =
        target > on ? Math.min(target, on + step) : Math.max(target, on - step);
      draw();
      raf = (reducedMotion.matches ? on !== target : on > 0 || target > 0)
        ? requestAnimationFrame(tick)
        : 0;
      if (!raf) last = 0;
    };

    const animate = () => {
      target = hovered || focused ? 1 : 0;
      if ((on > 0 || target > 0) && !raf && !document.hidden)
        raf = requestAnimationFrame(tick);
    };

    /** Rebuilds the grid for the current size, screen density and colours. */
    const resize = () => {
      const dpr = window.devicePixelRatio || 1;
      w = canvas.clientWidth;
      h = canvas.clientHeight;
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const values = [
        "--stardust-button-c1",
        "--stardust-button-c2",
        "--stardust-button-c3",
        "--stardust-button-c4",
      ].map((name) => getComputedStyle(button).getPropertyValue(name).trim());
      if (!colorContext) {
        const colorCanvas = document.createElement("canvas");
        colorCanvas.width = 1;
        colorCanvas.height = 1;
        colorContext = colorCanvas.getContext("2d");
        if (colorContext) colorContext.globalCompositeOperation = "copy";
      }
      if (colorContext) {
        const colors = values.map((value) => {
          colorContext!.fillStyle = value;
          colorContext!.fillRect(0, 0, 1, 1);
          return Array.from(colorContext!.getImageData(0, 0, 1, 1).data).slice(
            0,
            3,
          );
        });
        // 48 steps around the border colours, each mixed halfway to white.
        tints = Array.from({ length: 48 }, (_, i) => {
          const f = (i / 48) * values.length;
          const from = colors[Math.floor(f)];
          const to = colors[(Math.floor(f) + 1) % values.length];
          const mix = f % 1;
          return `rgb(${from.map((v, k) => Math.round((v + (to[k] - v) * mix + 255) / 2)).join(" ")})`;
        });
      }
      const points: { x: number; y: number; angle: number }[] = [];
      for (let y = GAP / 2; y < h; y += GAP)
        for (let x = GAP / 2; x < w; x += GAP)
          points.push({
            x,
            y,
            angle: (Math.atan2(y - h / 2, x - w / 2) / TAU + 1) % 1,
          });
      points.sort((a, b) => a.angle - b.angle);
      // Five numbers per star: x, y, angle, and two offsets for its sway.
      dots = new Float32Array(points.length * 5);
      points.forEach(({ x, y, angle }, i) =>
        dots.set([x, y, angle, x / 110 + y / 160, x / 70 - y / 120], i * 5),
      );
      draw();
    };

    const enter = (event: PointerEvent) => {
      if (
        !canHover.matches ||
        (event.pointerType !== "mouse" && event.pointerType !== "pen")
      )
        return;
      hovered = true;
      animate();
    };
    const leave = () => {
      hovered = false;
      animate();
    };
    const focus = () => {
      focused = button.matches(":focus-visible");
      animate();
    };
    const blur = () => {
      focused = false;
      animate();
    };
    const visibility = () => {
      if (document.hidden) {
        cancelAnimationFrame(raf);
        raf = 0;
        last = 0;
      } else if (on > 0 || target > 0) animate();
    };
    const motionChange = () => {
      // Reduced motion removes the spin; turning it off starts a new one.
      spinAnimation = forwardSpin?.getAnimations()[0];
      draw();
      if (on > 0 || target > 0) animate();
    };

    const ro = new ResizeObserver(resize);
    ro.observe(canvas);
    button.addEventListener("pointerenter", enter);
    button.addEventListener("pointerleave", leave);
    button.addEventListener("focus", focus);
    button.addEventListener("blur", blur);
    document.addEventListener("visibilitychange", visibility);
    reducedMotion.addEventListener("change", motionChange);
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      button.removeEventListener("pointerenter", enter);
      button.removeEventListener("pointerleave", leave);
      button.removeEventListener("focus", focus);
      button.removeEventListener("blur", blur);
      document.removeEventListener("visibilitychange", visibility);
      reducedMotion.removeEventListener("change", motionChange);
    };
  }, []);

  return <canvas ref={ref} className="stardust-button__dots" />;
}
