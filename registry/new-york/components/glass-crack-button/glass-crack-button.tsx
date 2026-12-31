"use client";

import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type MouseEvent,
  type PointerEvent,
  type ReactNode,
} from "react";
import {
  animate,
  motion,
  useMotionValue,
  useReducedMotion,
  useSpring,
  useTransform,
  type HTMLMotionProps,
  type MotionValue,
  type Variants,
} from "motion/react";
import { cn } from "@/lib/utils";
import {
  fmt,
  fracture,
  makeSplit,
  rand,
  ring,
  seed,
  toPath,
  toPolygon,
  type Cell,
  type Impact,
  type Pt,
  type Seed,
  type Split,
} from "./glass-crack-button-fracture";
import {
  GlassBody,
  type BodyProps,
  type GlassButtonStyle,
} from "./glass-crack-button-glass";

/** How a loose piece on the fault drops out when the glass breaks. */
type Fall = { x: number; y: number; rotate: number; duration: number };

const DEFAULT_COLORS = [
  "var(--chart-1)",
  "var(--chart-2)",
  "var(--chart-3)",
  "var(--chart-4)",
];

const FLOW_SLOTS = [
  {
    left: "-12%",
    width: "30%",
    x: ["-6%", "12%"] as [string, string],
    duration: 8,
  },
  {
    left: "10%",
    width: "28%",
    x: ["-18%", "24%"] as [string, string],
    duration: 6,
  },
  {
    left: "36%",
    width: "22%",
    x: ["20%", "-22%"] as [string, string],
    duration: 7.5,
  },
  {
    left: "58%",
    width: "48%",
    x: ["8%", "-10%"] as [string, string],
    duration: 6.8,
  },
];

function makeLook(colors: string[]): GlassButtonStyle {
  const n = Math.min(Math.max(colors.length, 2), 4);
  return {
    base: `linear-gradient(90deg, ${colors.join(", ")})`,
    flows: FLOW_SLOTS.map((slot, i) => ({
      ...slot,
      color: colors[Math.round((i * (n - 1)) / 3)] ?? colors[colors.length - 1],
    })),
  };
}

// Apple-style motion: the press answers on pointer-down with a quick ease-out,
// everything else settles on a critically damped spring (no bounce).
const EASE_OUT = [0.23, 1, 0.32, 1] as const;
const PRESS = { duration: 0.1, ease: EASE_OUT } as const;
const SETTLE = { type: "spring", duration: 0.4, bounce: 0 } as const;
// The hit that snaps the glass carries momentum, so the halves get a little bounce.
const BREAK = { type: "spring", duration: 0.5, bounce: 0.15 } as const;
const PARALLAX_SPRING = { stiffness: 220, damping: 26, mass: 0.6 };
const HITS_TO_BREAK = 3;
const HOLD_MS = 1200;
/** A tap this close to an earlier impact deepens that crack instead of starting a new one. */
const SAME_SPOT = 36;

/** Props for the glass crack button. */
export type GlassCrackButtonProps = HTMLMotionProps<"button"> & {
  /** The label, optionally with an icon before it. */
  children?: ReactNode;
  /** Two to four colors for the glass, left to right. Any CSS color or variable. @default ["var(--chart-1)", "var(--chart-2)", "var(--chart-3)", "var(--chart-4)"] */
  colors?: string[];
  /** Runs when the third tap splits the glass in two. */
  onBreak?: () => void;
  /** Classes merged with the default button styles. */
  className?: string;
};

/**
 * Glass pill that cracks around each tap, splits along the cracks on the
 * third tap, then fuses back together. `onClick` runs on every tap. Colors
 * follow the theme's chart tokens by default.
 */
export function GlassCrackButton({
  children,
  colors = DEFAULT_COLORS,
  onBreak,
  className,
  disabled,
  type = "button",
  onClick,
  onPointerMove,
  onPointerLeave,
  onHoverStart,
  onHoverEnd,
  onTapStart,
  onTap,
  onTapCancel,
  onKeyDown,
  onKeyUp,
  onBlur,
  ...props
}: GlassCrackButtonProps) {
  const reduced = useReducedMotion() ?? false;
  const colorKey = colors.join("|");
  const look = useMemo(
    () => makeLook(colorKey ? colorKey.split("|") : DEFAULT_COLORS),
    [colorKey],
  );
  const [hovered, setHovered] = useState(false);
  const [pressed, setPressed] = useState(false);
  const [cells, setCells] = useState<Cell[]>([]);
  const [falls, setFalls] = useState<Record<string, Fall>>({});
  const [split, setSplit] = useState<Split | null>(null);
  const [broken, setBroken] = useState(false);
  const [healing, setHealing] = useState(false);
  const [glints, setGlints] = useState<{ id: number; at: Pt }[]>([]);
  const [size, setSize] = useState<[number, number]>([0, 0]);
  const hits = useRef(0);
  const seeds = useRef<Seed[]>([]);
  const impacts = useRef<Impact[]>([]);
  const gen = useRef(0);
  const glintId = useRef(0);
  const timers = useRef<number[]>([]);
  const bodyRef = useRef<HTMLSpanElement>(null);

  const px = useMotionValue(0);
  const py = useMotionValue(0);
  const sx = useSpring(px, PARALLAX_SPRING);
  const sy = useSpring(py, PARALLAX_SPRING);
  const contentX = useTransform(sx, (v) => v * 2);
  const contentY = useTransform(sy, (v) => v * 1.5);
  const glossX = useTransform(sx, (v) => v * -1.5);
  const glossY = useTransform(sy, (v) => v * -1);
  const joltX = useMotionValue(0);
  const leftX = useMotionValue(0);
  const leftRotate = useMotionValue(0);
  const rightX = useMotionValue(0);
  const rightRotate = useMotionValue(0);
  const glow = useMotionValue(1);

  useEffect(() => {
    const pending = timers.current;
    return () => pending.forEach((id) => clearTimeout(id));
  }, []);

  // A disabled button gets no key-up event, so let go of the press here.
  if (disabled && pressed) setPressed(false);

  // Reduced motion: no lift or scale, the press is a short opacity dip. Both
  // branches animate the same keys so server and client HTML match.
  const bodyVariants: Variants = reduced
    ? {
        rest: { y: 0, scale: 1, opacity: 1, transition: PRESS },
        hover: { y: 0, scale: 1, opacity: 1, transition: PRESS },
        tap: { y: 0, scale: 1, opacity: 0.85, transition: PRESS },
      }
    : {
        rest: { y: 0, scale: 1, opacity: 1, transition: SETTLE },
        hover: { y: -2, scale: 1, opacity: 1, transition: SETTLE },
        tap: { y: 0, scale: 0.97, opacity: 1, transition: PRESS },
      };
  const glowVariants: Variants = {
    rest: { opacity: 0.4, scale: 1, transition: SETTLE },
    hover: { opacity: 0.6, scale: reduced ? 1 : 1.04, transition: SETTLE },
    tap: { opacity: 0.3, scale: reduced ? 1 : 0.96, transition: PRESS },
  };

  function track(e: PointerEvent<HTMLButtonElement>) {
    if (reduced || e.pointerType !== "mouse") return;
    const r = e.currentTarget.getBoundingClientRect();
    px.set(((e.clientX - r.left) / r.width) * 2 - 1);
    py.set(((e.clientY - r.top) / r.height) * 2 - 1);
  }

  function reset() {
    px.set(0);
    py.set(0);
  }

  function later(fn: () => void, ms: number) {
    timers.current.push(window.setTimeout(fn, ms));
  }

  /** Back to one clean piece, instantly (also used to interrupt a break). */
  function makeWhole() {
    timers.current.forEach((id) => clearTimeout(id));
    timers.current.length = 0;
    for (const v of [joltX, leftX, leftRotate, rightX, rightRotate]) v.jump(0);
    glow.jump(1);
    hits.current = 0;
    seeds.current = [];
    impacts.current = [];
    gen.current += 1;
    setBroken(false);
    setHealing(false);
    setSplit(null);
    setCells([]);
    setFalls({});
    setGlints([]);
  }

  /** Haptic tick on the same frame as the visual (Android; iOS has no Vibration API). */
  function buzz(pattern: number | number[]) {
    if ("vibrate" in navigator) navigator.vibrate(pattern);
  }

  function jolt(amount: number) {
    if (reduced) return;
    animate(joltX, [0, -amount, amount, -amount / 2, 0], {
      duration: 0.14,
      ease: "easeOut",
    });
  }

  function breakApart(s: Split, cells: Cell[]) {
    setBroken(true);
    onBreak?.();
    buzz([12, 40, 24]);
    // The light under the glass goes out while it is broken.
    animate(glow, 0.2, { duration: 0.15, ease: EASE_OUT });
    if (reduced) {
      leftX.jump(-4);
      rightX.jump(4);
    } else {
      // The smaller half is lighter, so it flies further and tilts more.
      const share = s.share;
      animate(leftX, -(5 + 14 * (1 - share)), BREAK);
      animate(leftRotate, -(1.5 + 5 * (1 - share)), BREAK);
      animate(rightX, 5 + 14 * share, BREAK);
      animate(rightRotate, 1.5 + 5 * share, BREAK);
      // The small pieces right on the fault have nothing left holding them:
      // they drop out, away from their half, leaving holes.
      const off = (c: Cell) =>
        Math.abs((c.c[0] - s.at[0]) * s.dir[1] - (c.c[1] - s.at[1]) * s.dir[0]);
      const size = (c: Cell) =>
        Math.max(...c.poly.map(([x, y]) => Math.hypot(x - c.c[0], y - c.c[1])));
      const loose = cells
        .filter((c) => c.cracked && size(c) < 14 && off(c) < 12)
        .sort((a, b) => off(a) - off(b))
        .slice(0, 4);
      setFalls(
        Object.fromEntries(
          loose.map((c) => [
            c.key,
            {
              x: (c.left ? -1 : 1) * rand(4, 14),
              y: rand(36, 56),
              rotate: rand(-140, 140),
              duration: rand(0.5, 0.7),
            },
          ]),
        ),
      );
    }
    later(fuse, HOLD_MS);
  }

  /** The halves close first; the pieces only settle back once they have met. */
  function fuse() {
    animate(glow, 1, { duration: 0.4, ease: EASE_OUT });
    if (reduced) {
      leftX.jump(0);
      rightX.jump(0);
      setHealing(true);
      later(makeWhole, 220);
      return;
    }
    for (const v of [leftX, leftRotate, rightX, rightRotate]) {
      animate(v, 0, SETTLE);
    }
    later(() => setHealing(true), 250);
    later(makeWhole, 520);
  }

  function hit(e: MouseEvent<HTMLButtonElement>) {
    const body = bodyRef.current;
    if (!body) return;
    // A hit while broken or fusing snaps the glass whole and starts over.
    if (hits.current >= HITS_TO_BREAK) makeWhole();
    const r = body.getBoundingClientRect();
    const w = body.offsetWidth;
    const h = body.offsetHeight;
    setSize([w, h]);
    // Keyboard clicks have no pointer position (detail 0): hit the centre.
    const at: Pt =
      e.detail === 0
        ? [w / 2, h / 2]
        : [
            (e.clientX - r.left) * (w / r.width),
            (e.clientY - r.top) * (h / r.height),
          ];
    hits.current += 1;

    // The glass already has a grain: a few large pieces across its width.
    if (!seeds.current.length) {
      seeds.current = Array.from({ length: 7 }, (_, i) =>
        seed([((i + rand(0.2, 0.8)) / 7) * w, rand(0.15, 0.85) * h]),
      );
    }
    // Hitting the same spot again loosens a wider area around it; hitting
    // fresh glass starts a new impact (the second one hits harder).
    const near = impacts.current.find(
      (i) => Math.hypot(i.at[0] - at[0], i.at[1] - at[1]) < SAME_SPOT,
    );
    if (near) {
      impacts.current = impacts.current.map((i) =>
        i === near ? { at: i.at, k: i.k + 1, r: Math.min(i.r * 1.6, 30) } : i,
      );
      seeds.current.push(...ring(near.at, rand(18, 24), 7));
    } else {
      const second = impacts.current.length > 0;
      impacts.current = [
        ...impacts.current,
        { at, k: second ? 2 : 1.6, r: second ? 17 : 13 },
      ];
      seeds.current.push(
        ...ring(at, rand(3, 4.5), 5),
        ...ring(at, rand(9, 12), 7),
        ...(second ? ring(at, rand(20, 26), 8) : []),
      );
    }
    setGlints((g) => [...g, { id: glintId.current++, at }]);

    if (hits.current < HITS_TO_BREAK) {
      setCells(
        fracture(seeds.current, impacts.current, w, h, null, gen.current),
      );
      jolt(2);
      buzz(8);
      return;
    }
    // Third hit: the glass fails along a fault through this impact, following
    // the edges of the pieces, then the halves come apart.
    const s = makeSplit(near?.at ?? at, w, h);
    setSplit(s);
    const next = fracture(seeds.current, impacts.current, w, h, s, gen.current);
    setCells(next);
    jolt(3.5);
    later(() => breakApart(s, next), 90);
  }

  const body: BodyProps = {
    look,
    contentX,
    contentY,
    glossX,
    glossY,
    reduced,
    children,
  };
  const origin = split?.origin ?? "50% 100%";
  // Pieces that shift or fall get their own copy of the glass. Everything
  // else stays in the solid glass, which is clipped per half once broken; a
  // crack that does not move is just that piece trimmed to its smaller shape.
  const own = (c: Cell) =>
    c.cracked && ((c.moving && !reduced) || Boolean(falls[c.key]));
  const side = (left: boolean) =>
    cells.filter((c) => !own(c) && (!broken ? left : c.left === left));
  const baseClip = (left: boolean) =>
    cells.length
      ? toPath(
          side(left).map((c) => (c.cracked && !healing ? c.inner : c.poly)),
        )
      : "none";
  const heal = { duration: healing ? 0.25 : 0, ease: EASE_OUT };
  // each trimmed piece sits at its own angle, so it catches the light a
  // little differently
  const tones = (left: boolean) => (
    <motion.svg
      aria-hidden
      className="pointer-events-none absolute inset-0 size-full [clip-path:inset(0_round_9999px)]"
      initial={false}
      animate={{ opacity: healing ? 0 : 1 }}
      transition={heal}
    >
      {side(left)
        .filter((c) => c.cracked)
        .map((c) => (
          <polygon
            key={c.key}
            points={c.inner.map(([x, y]) => `${fmt(x)},${fmt(y)}`).join(" ")}
            fill={c.tone > 0 ? "#fff" : "#000"}
            fillOpacity={Math.abs(c.tone)}
          />
        ))}
    </motion.svg>
  );

  return (
    <motion.button
      {...props}
      type={type}
      disabled={disabled}
      initial="rest"
      animate={pressed ? "tap" : hovered ? "hover" : "rest"}
      onHoverStart={(event, info) => {
        setHovered(true);
        onHoverStart?.(event, info);
      }}
      onHoverEnd={(event, info) => {
        setHovered(false);
        onHoverEnd?.(event, info);
      }}
      onTapStart={(event, info) => {
        setPressed(true);
        onTapStart?.(event, info);
      }}
      onTap={(event, info) => {
        setPressed(false);
        onTap?.(event, info);
      }}
      onTapCancel={(event, info) => {
        setPressed(false);
        onTapCancel?.(event, info);
      }}
      // Motion's tap covers pointer, touch and Enter, but not Space.
      onKeyDown={(event) => {
        if (event.key === " ") setPressed(true);
        onKeyDown?.(event);
      }}
      onKeyUp={(event) => {
        if (event.key === " ") setPressed(false);
        onKeyUp?.(event);
      }}
      onBlur={(event) => {
        setPressed(false);
        onBlur?.(event);
      }}
      onPointerMove={(event) => {
        track(event);
        onPointerMove?.(event);
      }}
      onPointerLeave={(event) => {
        reset();
        onPointerLeave?.(event);
      }}
      onClick={(event) => {
        onClick?.(event);
        if (event.defaultPrevented || disabled) return;
        hit(event);
      }}
      className={cn(
        "focus-visible:ring-ring/50 relative inline-flex h-14 shrink-0 cursor-pointer rounded-full outline-none [-webkit-tap-highlight-color:transparent] focus-visible:ring-[3px] disabled:pointer-events-none disabled:opacity-50",
        className,
      )}
    >
      {/* coloured glow under the glass, so it reads on dark pages; dims
          while the glass is broken */}
      <motion.span
        aria-hidden
        className="pointer-events-none absolute inset-0"
        style={{ opacity: glow }}
      >
        <motion.span
          variants={glowVariants}
          className="absolute inset-x-[8%] -bottom-[16%] h-[60%] rounded-full blur-[18px]"
          style={{ background: look.base }}
        />
      </motion.span>
      <motion.span
        variants={bodyVariants}
        className="relative flex h-full rounded-full"
      >
        <motion.span
          ref={bodyRef}
          className="relative flex h-full"
          style={{ x: joltX }}
        >
          {/* The solid glass, once per half. Whole: the left copy shows
              everything and the right one is hidden. */}
          <motion.span
            className="relative flex h-full"
            style={{
              x: leftX,
              rotate: leftRotate,
              transformOrigin: origin,
            }}
            initial={false}
            animate={{ clipPath: baseClip(true) }}
            transition={heal}
          >
            <GlassBody {...body} />
            {tones(true)}
          </motion.span>
          <motion.span
            aria-hidden
            className="absolute inset-0 flex"
            style={{
              x: rightX,
              rotate: rightRotate,
              transformOrigin: origin,
              visibility: broken ? "visible" : "hidden",
            }}
            initial={false}
            animate={{ clipPath: baseClip(false) }}
            transition={heal}
          >
            <GlassBody {...body} />
            {tones(false)}
          </motion.span>
          {/* the loose pieces, each riding with its half */}
          {cells.filter(own).map((c) => (
            <Piece
              key={c.key}
              cell={c}
              healing={healing}
              fall={falls[c.key]}
              reduced={reduced}
              groupX={c.left ? leftX : rightX}
              groupRotate={c.left ? leftRotate : rightRotate}
              origin={origin}
              body={body}
              size={size}
            />
          ))}
          {/* impact glint: a quick flash of light where each hit lands */}
          {glints.map((g) => (
            <motion.span
              key={g.id}
              aria-hidden
              className="pointer-events-none absolute size-6 rounded-full"
              style={{
                left: g.at[0] - 12,
                top: g.at[1] - 12,
                background:
                  "radial-gradient(circle, rgba(255,255,255,0.95) 0%, rgba(255,255,255,0.35) 35%, rgba(255,255,255,0) 70%)",
              }}
              initial={{ opacity: 0, scale: reduced ? 1 : 0.6 }}
              animate={{ opacity: [0, 0.9, 0], scale: reduced ? 1 : 1.15 }}
              transition={{
                duration: 0.16,
                ease: EASE_OUT,
                times: [0, 0.25, 1],
              }}
            />
          ))}
        </motion.span>
      </motion.span>
    </motion.button>
  );
}

/** One loose piece: a copy of the glass clipped to its cell. It starts flush
    with its neighbours, then shrinks and shifts so a gap (the crack) opens
    around it, and closes up again when the glass heals. A piece on the fault
    falls out instead, and fades back into place as the glass heals. */
function Piece({
  cell,
  healing,
  fall,
  reduced,
  groupX,
  groupRotate,
  origin,
  body,
  size,
}: {
  cell: Cell;
  healing: boolean;
  fall?: Fall;
  reduced: boolean;
  groupX: MotionValue<number>;
  groupRotate: MotionValue<number>;
  origin: string;
  body: BodyProps;
  size: [number, number];
}) {
  const whole = toPolygon(cell.poly);
  const loose = !healing && !reduced;
  const xs = cell.poly.map(([x]) => x);
  const ys = cell.poly.map(([, y]) => y);
  const bx = Math.floor(Math.min(...xs) - 1);
  const by = Math.floor(Math.min(...ys) - 1);
  const bw = Math.ceil(Math.max(...xs) + 1) - bx;
  const bh = Math.ceil(Math.max(...ys) + 1) - by;
  return (
    <motion.span
      aria-hidden
      className="pointer-events-none absolute inset-0 flex"
      style={{ x: groupX, rotate: groupRotate, transformOrigin: origin }}
    >
      <motion.span
        className="absolute inset-0"
        style={{ transformOrigin: `${cell.c[0]}px ${cell.c[1]}px` }}
        initial={{ x: 0, y: 0, rotate: 0, opacity: 1 }}
        animate={
          fall && !healing
            ? {
                x: fall.x,
                y: fall.y,
                rotate: fall.rotate,
                opacity: [1, 1, 0],
              }
            : {
                x: loose ? cell.dx : 0,
                y: loose ? cell.dy : 0,
                rotate: loose ? cell.rotate : 0,
                opacity: 1,
              }
        }
        transition={
          fall && !healing
            ? // free fall from rest: steady sideways drift, gravity on y,
              // visible until the last stretch
              {
                duration: fall.duration,
                ease: "linear",
                y: { duration: fall.duration, ease: [0.11, 0, 0.5, 0] },
                opacity: {
                  duration: fall.duration,
                  times: [0, 0.7, 1],
                  ease: "linear",
                },
              }
            : {
                duration: healing ? 0.25 : 0.14,
                ease: EASE_OUT,
                // a fallen piece reappears in place rather than flying back
                ...(fall && {
                  x: { duration: 0 },
                  y: { duration: 0 },
                  rotate: { duration: 0 },
                }),
              }
        }
      >
        <span
          className="absolute overflow-hidden"
          style={{ left: bx, top: by, width: bw, height: bh }}
        >
          <motion.span
            className="absolute flex"
            style={{
              left: -bx,
              top: -by,
              width: size[0],
              height: size[1],
            }}
            initial={{ clipPath: whole }}
            animate={{
              clipPath:
                fall && !healing
                  ? toPolygon(cell.inner)
                  : healing
                    ? whole
                    : toPolygon(cell.inner),
            }}
            transition={
              fall && !healing
                ? { duration: fall.duration, ease: "linear" }
                : { duration: healing ? 0.25 : 0.14, ease: EASE_OUT }
            }
          >
            <GlassBody {...body} />
            {/* each piece sits at its own angle, so it catches the light a
                little differently */}
            <span
              className="absolute inset-0 rounded-full"
              style={{
                background: cell.tone > 0 ? "#fff" : "#000",
                opacity: Math.abs(cell.tone),
              }}
            />
          </motion.span>
        </span>
      </motion.span>
    </motion.span>
  );
}
