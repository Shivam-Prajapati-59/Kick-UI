"use client";

import {
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type ButtonHTMLAttributes,
  type PointerEvent,
} from "react";
import {
  motion,
  useMotionValue,
  useReducedMotion,
  useSpring,
  useTransform,
  type MotionValue,
} from "motion/react";
import { cn } from "@/lib/utils";

// Swell height and width along the border, as fractions of the button height.
const BUMP = 0.0875;
const SPREAD = 0.425;
const SAMPLES = 120;

// Point and outward normal at distance t clockwise along a w x h pill's
// border, starting where the top edge leaves the left end.
function along(t: number, w: number, h: number) {
  const r = h / 2;
  const flat = w - h;
  const p = 2 * flat + 2 * Math.PI * r;
  t = ((t % p) + p) % p;
  const arc = Math.PI * r;
  if (t < flat) return [r + t, 0, 0, -1];
  t -= flat;
  if (t < arc) {
    const a = -Math.PI / 2 + t / r;
    return [
      w - r + r * Math.cos(a),
      r + r * Math.sin(a),
      Math.cos(a),
      Math.sin(a),
    ];
  }
  t -= arc;
  if (t < flat) return [w - r - t, h, 0, 1];
  const a = Math.PI / 2 + (t - flat) / r;
  return [r + r * Math.cos(a), r + r * Math.sin(a), Math.cos(a), Math.sin(a)];
}

// Inverse of `along`: border distance of the point nearest (x, y).
function nearest(x: number, y: number, w: number, h: number) {
  const r = h / 2;
  const flat = w - h;
  const turn = 2 * Math.PI;
  if (x >= r && x <= w - r)
    return y < r ? x - r : flat + Math.PI * r + (w - r - x);
  const right = x > w - r;
  const a = Math.atan2(y - r, x - (right ? w - r : r));
  return right
    ? flat + ((a + Math.PI / 2 + turn) % turn) * r
    : 2 * flat + Math.PI * r + ((a - Math.PI / 2 + turn) % turn) * r;
}

const perimeter = (w: number, h: number) => 2 * (w - h) + Math.PI * h;

// The pill outline with a soft swell centred at border distance `at`.
// `press` dents the swell in (1) and overshoots it out on release (<0);
// `shrink` squeezes the pill into a circle; `offset` grows it, for the focus ring.
function outline([amount, at, press, shrink, w, h]: number[], offset = 0) {
  // Never narrower than a circle, even while the spring overshoots.
  const bw = Math.max(h, w - shrink * (w - h));
  const dx = (w - bw) / 2;
  const p = perimeter(bw, h);
  const height = BUMP * h * amount * (1 - 1.2 * press);
  const centre = ((at % p) + p) % p;
  let d = "";
  for (let i = 0; i < SAMPLES; i++) {
    const t = (i / SAMPLES) * p;
    let gap = Math.abs(t - centre);
    gap = Math.min(gap, p - gap);
    const push = offset + height * Math.exp(-((gap / (SPREAD * h)) ** 2));
    const [x, y, nx, ny] = along(t, bw, h);
    d += `${i ? "L" : "M"}${(dx + x + nx * push).toFixed(2)} ${(y + ny * push).toFixed(2)}`;
  }
  return d + "Z";
}

const mix = (amount: number, base = "white") =>
  `color-mix(in oklab, var(--gel) ${amount}%, ${base})`;

export type GelButtonStatus = "idle" | "loading" | "success";

/** Props for the gel button. */
export type GelButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  /** `loading` squeezes the button into a spinner; `success` stretches it back with a check. */
  status?: GelButtonStatus;
};

/**
 * Glassy gel pill. The border swells under the pointer (or finger) and follows
 * it, dents in on press and springs out on release. Tint with `--gel-button-color`.
 */
export function GelButton({
  className,
  children,
  status = "idle",
  disabled,
  onClick,
  onPointerMove,
  onPointerLeave,
  onPointerDown,
  onPointerUp,
  onFocus,
  onBlur,
  ...props
}: GelButtonProps) {
  const id = useId();
  const ref = useRef<HTMLButtonElement>(null);
  const reduced = useReducedMotion();
  const live = !disabled && status === "idle";
  // Reduced motion keeps the press and states but drops the moving swell.
  const swells = live && !reduced;

  const [size, setSize] = useState({ w: 160, h: 56 });
  const width = useMotionValue(size.w);
  const height = useMotionValue(size.h);
  const amount = useSpring(0, { stiffness: 420, damping: 26 });
  const at = useSpring(0, { stiffness: 260, damping: 30 });
  // Low damping so letting go springs the swell past its rest size.
  const press = useSpring(0, { stiffness: 520, damping: 14 });
  const shrink = useSpring(0, { stiffness: 320, damping: 22 });
  const shape = [amount, at, press, shrink, width, height];
  const d = useTransform(shape, (v: number[]) => outline(v));
  // The focus ring path is only computed while the button has focus.
  const ringOn = useMotionValue(0);
  const ring = useTransform([...shape, ringOn], (v: number[]) =>
    v[6] ? outline(v, 5) : "",
  );
  const glowOpacity = useTransform(shrink, (v) => 1 - v);

  const to = (value: MotionValue<number>, target: number) =>
    reduced ? value.jump(target) : value.set(target);

  // The outline is drawn in px, so it tracks the button's real size.
  useLayoutEffect(() => {
    const button = ref.current;
    if (!button) return;
    const measure = () => {
      const next = { w: button.offsetWidth, h: button.offsetHeight };
      width.set(next.w);
      height.set(next.h);
      setSize((prev) => (prev.w === next.w && prev.h === next.h ? prev : next));
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(button);
    return () => observer.disconnect();
  }, [width, height]);

  useEffect(() => {
    to(shrink, status === "loading" ? 1 : 0);
    // Flatten at once so a fading swell never rides the morph.
    if (!live) {
      amount.jump(0);
      press.jump(0);
    }
    // `to` only reads `reduced`, which is already listed.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status, live, reduced, shrink, amount, press]);

  const swellAt = (event: PointerEvent<HTMLButtonElement>) => {
    const rect = event.currentTarget.getBoundingClientRect();
    const target = nearest(
      ((event.clientX - rect.left) * size.w) / rect.width,
      ((event.clientY - rect.top) * size.h) / rect.height,
      size.w,
      size.h,
    );
    // Go the short way round the loop instead of sweeping back.
    const p = perimeter(size.w, size.h);
    const next = target + Math.round((at.get() - target) / p) * p;
    if (amount.get() < 0.05) at.jump(next);
    else to(at, next);
    to(amount, 1);
  };

  return (
    <button
      ref={ref}
      type="button"
      disabled={disabled}
      aria-busy={status === "loading" || undefined}
      data-status={status}
      {...props}
      onClick={(event) => {
        // Ignore clicks while busy or showing the check.
        if (status !== "idle") return event.preventDefault();
        onClick?.(event);
      }}
      onPointerMove={(event) => {
        if (swells && event.pointerType === "mouse") swellAt(event);
        onPointerMove?.(event);
      }}
      onPointerLeave={(event) => {
        to(amount, 0);
        to(press, 0);
        onPointerLeave?.(event);
      }}
      onPointerDown={(event) => {
        // Touch has no hover, so a tap swells the border under the finger.
        if (live && event.pointerType === "mouse") to(press, 1);
        else if (swells) swellAt(event);
        onPointerDown?.(event);
      }}
      onFocus={(event) => {
        // Drawn for any focus; CSS shows it only when focus-visible, which
        // can switch on later (mouse focus, then a key) without a new focus event.
        ringOn.set(1);
        onFocus?.(event);
      }}
      onBlur={(event) => {
        ringOn.set(0);
        onBlur?.(event);
      }}
      onPointerUp={(event) => {
        if (event.pointerType === "mouse") to(press, 0);
        else to(amount, 0);
        onPointerUp?.(event);
      }}
      className={cn(
        "group relative isolate inline-flex h-14 min-w-14 cursor-pointer touch-manipulation items-center justify-center rounded-full px-8 text-lg font-medium tracking-tight whitespace-nowrap outline-none select-none [--gel:var(--gel-button-color,var(--primary))] [-webkit-tap-highlight-color:transparent]",
        "text-[color-mix(in_oklab,var(--gel)_40%,black)] [&_svg:not([class*='size-'])]:size-[1.1em]",
        "transition-[transform,opacity,filter] duration-160 ease-[cubic-bezier(0.23,1,0.32,1)] active:scale-[0.97] motion-reduce:transition-none",
        "disabled:cursor-not-allowed disabled:opacity-50 disabled:saturate-50 disabled:active:scale-100",
        className,
      )}
    >
      {/* Outer glow as a still box-shadow, so it never repaints while the shape moves. */}
      <motion.span
        aria-hidden="true"
        style={{ opacity: glowOpacity }}
        className="absolute inset-0 -z-20 rounded-full shadow-[0_4px_14px_-6px_color-mix(in_oklab,var(--gel)_28%,transparent)]"
      />
      <svg
        aria-hidden="true"
        width={size.w + 20}
        height={size.h + 20}
        className="pointer-events-none absolute top-[-10px] left-[-10px] -z-10 overflow-visible"
      >
        <defs>
          <clipPath id={`${id}-shape`}>
            <motion.path d={d} />
          </clipPath>
          <linearGradient id={`${id}-body`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" style={{ stopColor: mix(18) }} />
            <stop offset="0.55" style={{ stopColor: mix(40) }} />
            <stop offset="1" style={{ stopColor: mix(20) }} />
          </linearGradient>
          <radialGradient id={`${id}-glow`}>
            <stop offset="0" style={{ stopColor: mix(100) }} />
            <stop
              offset="0.5"
              style={{ stopColor: mix(80), stopOpacity: 0.55 }}
            />
            <stop offset="1" style={{ stopColor: mix(80), stopOpacity: 0 }} />
          </radialGradient>
          <radialGradient id={`${id}-sheen`}>
            <stop offset="0" stopColor="white" stopOpacity="0.6" />
            <stop offset="1" stopColor="white" stopOpacity="0" />
          </radialGradient>
        </defs>
        <g transform="translate(10 10)">
          <g clipPath={`url(#${id}-shape)`}>
            <rect
              x="-10"
              y="-10"
              width={size.w + 20}
              height={size.h + 20}
              fill={`url(#${id}-body)`}
            />
            {/* Glow pooling under the top edge. */}
            <ellipse
              cx={size.w / 2}
              cy="-4"
              rx={size.w * 0.54}
              ry={size.h * 0.78}
              fill={`url(#${id}-glow)`}
            />
            {/* Soft white sheen along the bottom rim. */}
            <ellipse
              cx={size.w / 2}
              cy={size.h}
              rx={size.w * 0.5}
              ry={size.h * 0.3}
              fill={`url(#${id}-sheen)`}
            />
          </g>
          {/* Bright glass rim. */}
          <motion.path
            d={d}
            fill="none"
            stroke="white"
            strokeOpacity="0.9"
            strokeWidth="1.5"
          />
          {/* Keyboard focus ring that hugs the moving outline. */}
          <motion.path
            d={ring}
            fill="none"
            strokeWidth="2"
            className="stroke-ring opacity-0 group-focus-visible:opacity-100"
          />
        </g>
      </svg>
      <span className="flex items-center gap-2.5 transition-[opacity,scale,filter] duration-100 ease-out group-data-[status=loading]:scale-90 group-data-[status=loading]:opacity-0 group-data-[status=loading]:blur-[2px] group-data-[status=success]:scale-90 group-data-[status=success]:opacity-0 group-data-[status=success]:blur-[2px]">
        {children}
      </span>
      {status === "loading" && (
        <svg
          aria-hidden="true"
          viewBox="0 0 28 28"
          className="absolute size-[1.2em] animate-spin transition-[opacity,scale] duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] motion-reduce:animate-[spin_2s_linear_infinite] starting:scale-90 starting:opacity-0"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.5"
          strokeLinecap="round"
        >
          <circle cx="14" cy="14" r="11" strokeOpacity="0.25" />
          <path d="M14 3a11 11 0 0 1 11 11" />
        </svg>
      )}
      {status === "success" && (
        <svg
          aria-hidden="true"
          viewBox="0 0 28 28"
          className="absolute size-[1.35em] transition-[opacity,scale] duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] starting:scale-90 starting:opacity-0"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.75"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <motion.path
            d="M6 14.5l5 5L22 8.5"
            initial={reduced ? false : { pathLength: 0 }}
            animate={{ pathLength: 1 }}
            transition={{
              duration: 0.35,
              delay: 0.15,
              ease: [0.65, 0, 0.35, 1],
            }}
          />
        </svg>
      )}
      <span className="sr-only" aria-live="polite">
        {status === "loading" ? "Working" : status === "success" ? "Done" : ""}
      </span>
    </button>
  );
}
