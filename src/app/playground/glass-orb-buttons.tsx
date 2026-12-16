"use client";

import { useState, type PointerEvent, type ReactNode } from "react";
import {
  motion,
  useMotionValue,
  useReducedMotion,
  useSpring,
  useTransform,
  type Variants,
} from "motion/react";

type Orb = {
  label: string;
  body: string;
  rim: string;
  glow: string;
  icon: ReactNode;
};

const ORBS: Orb[] = [
  {
    label: "Flashlight",
    body: "radial-gradient(circle at 50% 45%, rgba(248,248,246,0.9) 0%, rgba(232,232,229,0.78) 40%, rgba(178,180,184,0.5) 70%, rgba(168,170,190,0.45) 84%, rgba(246,244,255,0.92) 100%)",
    rim: "rgba(70,72,84,0.55)",
    glow: "rgba(255,255,255,0.95)",
    icon: <FlashlightIcon />,
  },
  {
    label: "Timer",
    body: "radial-gradient(circle at 50% 42%, #f2a812 0%, #e69a06 45%, #df900e 70%, #d07c0b 86%, #b4620a 100%)",
    rim: "rgba(120,62,4,0.75)",
    glow: "rgba(255,228,90,0.95)",
    icon: <TimerIcon />,
  },
  {
    label: "Calculator",
    body: "radial-gradient(circle at 50% 42%, #107c6a 0%, #0b6b5c 48%, #085a4e 74%, #064a40 88%, #0a5c53 100%)",
    rim: "rgba(2,34,28,0.85)",
    glow: "rgba(70,226,214,0.95)",
    icon: <CalculatorIcon />,
  },
  {
    label: "Camera",
    body: [
      "radial-gradient(circle at 80% 52%, rgba(226,200,238,0.8) 0%, rgba(190,170,235,0) 30%)",
      "radial-gradient(circle at 14% 30%, #3d6bd2 0%, rgba(61,107,210,0) 58%)",
      "radial-gradient(circle at 86% 20%, #e2625a 0%, rgba(226,98,90,0) 52%)",
      "radial-gradient(circle at 18% 86%, #36cbc2 0%, rgba(54,203,194,0) 52%)",
      "radial-gradient(circle at 84% 84%, #6656c6 0%, rgba(102,86,198,0) 56%)",
      "#5670d4",
    ].join(", "),
    rim: "rgba(36,30,84,0.7)",
    glow: "rgba(110,242,232,0.95)",
    icon: <CameraIcon />,
  },
];

export function GlassOrbButtons() {
  return (
    <div
      className="grid grid-cols-2 place-items-center gap-x-8 gap-y-7 rounded-3xl px-8 pt-7 pb-8 sm:flex sm:gap-8"
      style={{
        background:
          "linear-gradient(100deg, #262723 0%, #6f726d 10%, #b4b4ad 32%, #b8b3a6 58%, #a39e92 80%, #8f8a80 100%)",
      }}
    >
      {ORBS.map((orb) => (
        <GlassOrb key={orb.label} orb={orb} />
      ))}
    </div>
  );
}

const PRESS = { duration: 0.12, ease: [0.23, 1, 0.32, 1] } as const;
const RELEASE = { type: "spring", duration: 0.5, bounce: 0.45 } as const;
const PARALLAX_SPRING = { stiffness: 220, damping: 22, mass: 0.6 };

function GlassOrb({ orb }: { orb: Orb }) {
  const reduced = useReducedMotion();
  const [hovered, setHovered] = useState(false);
  const [pressed, setPressed] = useState(false);
  const px = useMotionValue(0);
  const py = useMotionValue(0);
  const sx = useSpring(px, PARALLAX_SPRING);
  const sy = useSpring(py, PARALLAX_SPRING);
  const iconX = useTransform(sx, (v) => v * 3);
  const iconY = useTransform(sy, (v) => v * 3);
  const glossX = useTransform(sx, (v) => v * -2.5);
  const glossY = useTransform(sy, (v) => v * -2.5);

  const orbVariants: Variants = reduced
    ? {
        rest: { y: 0, scale: 1, transition: PRESS },
        hover: { y: 0, scale: 1, transition: PRESS },
        tap: { y: 0, scale: 0.97, transition: PRESS },
      }
    : {
        rest: { y: 0, scale: 1, transition: RELEASE },
        hover: { y: -4, scale: 1, transition: RELEASE },
        tap: { y: 0, scale: 0.92, transition: PRESS },
      };
  const shadowVariants: Variants = {
    rest: { opacity: 0.55, scale: 1, transition: RELEASE },
    hover: {
      opacity: reduced ? 0.55 : 0.32,
      scale: reduced ? 1 : 0.88,
      transition: RELEASE,
    },
    tap: { opacity: 0.7, scale: 1.02, transition: PRESS },
  };
  const iconVariants: Variants = {
    rest: { scale: 1, transition: RELEASE },
    hover: { scale: 1, transition: RELEASE },
    tap: { scale: reduced ? 1 : 0.9, transition: PRESS },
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

  return (
    <motion.button
      type="button"
      aria-label={orb.label}
      initial="rest"
      animate={pressed ? "tap" : hovered ? "hover" : "rest"}
      onHoverStart={() => setHovered(true)}
      onHoverEnd={() => setHovered(false)}
      onTapStart={() => setPressed(true)}
      onTap={() => setPressed(false)}
      onTapCancel={() => setPressed(false)}
      onPointerMove={track}
      onPointerLeave={reset}
      className="relative size-24 shrink-0 cursor-pointer rounded-full outline-none [-webkit-tap-highlight-color:transparent] focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-black/40"
    >
      <motion.span
        aria-hidden
        variants={shadowVariants}
        className="pointer-events-none absolute inset-x-[10%] -bottom-[7%] h-[22%] rounded-full bg-black blur-[7px]"
      />
      <motion.span
        variants={orbVariants}
        className="absolute inset-0 rounded-full"
        style={{
          background: orb.body,
          boxShadow: `0 0 0 1px ${orb.rim}, inset 0 0 0 1.5px rgba(255,255,255,0.28), inset 0 -10px 14px -6px ${orb.glow}, 0 1px 2px rgba(0,0,0,0.3)`,
        }}
      >
        {/* bottom reflected glow */}
        <span
          aria-hidden
          className="pointer-events-none absolute inset-[3%] rounded-full blur-[1.5px]"
          style={{
            borderBottom: `3px solid ${orb.glow}`,
            background: `radial-gradient(ellipse 60% 26% at 50% 100%, ${orb.glow} 0%, transparent 100%)`,
            opacity: 0.75,
          }}
        />
        <motion.span
          className="absolute inset-0 grid place-items-center text-[#0a0a0a]"
          style={{ x: iconX, y: iconY }}
        >
          <motion.span variants={iconVariants} className="grid">
            {orb.icon}
          </motion.span>
        </motion.span>
        <motion.span
          aria-hidden
          className="pointer-events-none absolute inset-0"
          style={{ x: glossX, y: glossY }}
        >
          {/* top gloss */}
          <span
            className="absolute top-[6%] left-[27%] h-[13%] w-[46%] rounded-[50%] blur-[0.6px]"
            style={{
              background:
                "linear-gradient(to bottom, rgba(255,255,255,0.95) 0%, rgba(255,255,255,0.55) 55%, rgba(255,255,255,0.08) 100%)",
            }}
          />
          {/* side streaks */}
          <span
            className="absolute inset-[6%] rounded-full blur-[0.4px]"
            style={{
              borderRight: "2.5px solid rgba(255,255,255,0.85)",
              maskImage:
                "linear-gradient(to bottom, transparent 22%, black 36%, black 52%, transparent 66%)",
            }}
          />
          <span
            className="absolute inset-[6%] rounded-full blur-[0.5px]"
            style={{
              borderLeft: "2px solid rgba(255,255,255,0.45)",
              maskImage:
                "linear-gradient(to bottom, transparent 30%, black 44%, black 58%, transparent 72%)",
            }}
          />
        </motion.span>
      </motion.span>
    </motion.button>
  );
}

function FlashlightIcon() {
  return (
    <svg viewBox="0 0 24 24" className="size-11" aria-hidden>
      <path
        fill="currentColor"
        d="M7.5 2.2c0-.5.4-.9.9-.9h7.2c.5 0 .9.4.9.9V7l-1.9 3v11c0 .9-.7 1.6-1.6 1.6h-2c-.9 0-1.6-.7-1.6-1.6V10L7.5 7z"
      />
      <rect x="7.5" y="3.9" width="9" height="1" fill="#fff" />
      <rect x="7.5" y="5.6" width="9" height="0.7" fill="#fff" />
      <rect x="10.7" y="12.6" width="2.6" height="4.6" rx="1.3" fill="#fff" />
      <circle cx="12" cy="14" r="0.75" fill="currentColor" />
    </svg>
  );
}

function TimerIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      className="size-11"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      aria-hidden
    >
      <circle cx="12" cy="13.8" r="7.4" />
      <path d="M10 2.9h4" />
      <path d="M12 10.4v3" />
      <path d="M6.3 8.1 4.4 6.2M3.5 7.1 5.3 5.3" />
      <path d="m17.7 8.1 1.9-1.9m.9.9-1.8-1.8" />
    </svg>
  );
}

function CalculatorIcon() {
  const keys = [7.6, 10.9, 14.2].flatMap((x) =>
    [8.8, 11.8, 14.8].map((y) => ({ x, y })),
  );
  return (
    <svg viewBox="0 0 24 24" className="size-11" aria-hidden>
      <mask id="orb-calculator-cutout">
        <rect width="24" height="24" fill="#fff" />
        <rect x="7.3" y="4.1" width="9.4" height="2.6" rx="0.6" fill="#000" />
        {keys.map(({ x, y }) => (
          <rect
            key={`${x}-${y}`}
            x={x}
            y={y}
            width="2.2"
            height="1.9"
            rx="0.6"
            fill="#000"
          />
        ))}
        <rect x="7.6" y="17.8" width="5.5" height="1.8" rx="0.6" fill="#000" />
        <rect x="14.2" y="17.8" width="2.2" height="1.8" rx="0.6" fill="#000" />
      </mask>
      <rect
        x="5"
        y="2"
        width="14"
        height="20"
        rx="2.2"
        fill="currentColor"
        mask="url(#orb-calculator-cutout)"
      />
    </svg>
  );
}

function CameraIcon() {
  return (
    <svg viewBox="0 0 24 24" className="size-11" aria-hidden>
      <mask id="orb-camera-cutout">
        <rect width="24" height="24" fill="#fff" />
        <circle cx="12" cy="13.6" r="4.6" fill="#000" />
      </mask>
      <path
        fill="currentColor"
        mask="url(#orb-camera-cutout)"
        d="M9.2 4.4h5.6c.5 0 .9.3 1.1.7l.8 1.7h3c1.1 0 2 .9 2 2v10c0 1.1-.9 2-2 2H4.3c-1.1 0-2-.9-2-2v-10c0-1.1.9-2 2-2h3l.8-1.7c.2-.4.6-.7 1.1-.7z"
      />
      <circle cx="12" cy="13.6" r="2.7" fill="currentColor" />
      <circle cx="18.4" cy="9.4" r="0.85" fill="#fff" />
    </svg>
  );
}
