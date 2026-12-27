"use client";

import { useState, type CSSProperties } from "react";
import { motion } from "motion/react";
import { Check, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { WalletLogo, type WalletOption } from "./connect-wallet-parts";
import type { ConnectWalletTheme } from "./connect-wallet-theme";

const DAWN = [
  "radial-gradient(75% 38% at 96% 10%, var(--cw-glow-1) 0%, transparent 100%)",
  "radial-gradient(80% 36% at 0% 34%, var(--cw-glow-2) 0%, transparent 100%)",
  "radial-gradient(90% 34% at 100% 56%, var(--cw-glow-3) 0%, transparent 100%)",
  "var(--cw-base)",
].join(",");

const GRAIN = `url("data:image/svg+xml,${encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" width="160" height="160"><filter id="n"><feTurbulence type="fractalNoise" baseFrequency=".85" numOctaves="2" stitchTiles="stitch"/><feColorMatrix type="saturate" values="0"/></filter><rect width="100%" height="100%" filter="url(#n)"/></svg>',
)}")`;

/** Warm light. `calm` lets it fade out below the title, behind text. */
export function Mesh({
  calm,
  grain,
  glass,
}: {
  calm: boolean;
  grain?: number;
  glass?: boolean;
}) {
  const layer =
    "absolute transition-[transform,opacity] duration-700 ease-[cubic-bezier(0.32,0.72,0,1)] motion-reduce:transition-none";
  return (
    <span
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 overflow-hidden"
    >
      {/* A fixed height, so a resizing dialog never repaints the gradient. */}
      <span
        className={cn(
          layer,
          "-inset-x-1/4 -top-20 h-[760px]",
          !calm && "[transform:translate(-7%,10px)_rotate(-7deg)]",
        )}
        style={{
          backgroundImage: DAWN,
          opacity: glass
            ? "calc(var(--cw-glow-strength) * 0.7)"
            : "var(--cw-glow-strength)",
        }}
      />
      <span
        className={cn(
          layer,
          glass
            ? "inset-x-0 top-0 h-[760px] bg-[linear-gradient(180deg,transparent,color-mix(in_oklab,var(--cw-surface)_25%,transparent)_230px)]"
            : "inset-x-0 top-0 h-[760px] bg-[linear-gradient(180deg,color-mix(in_oklab,var(--cw-surface)_35%,transparent),var(--cw-surface)_230px)]",
          !calm && "opacity-0",
        )}
      />
      {grain ? (
        <span
          className="absolute inset-0 mix-blend-overlay"
          style={{ backgroundImage: GRAIN, opacity: grain }}
        />
      ) : null}
    </span>
  );
}

export type StageState = "waiting" | "sign" | "signing" | "connected" | "error";

const SIGNATURE =
  "M3 27C9 13 16 4 19 6c3 3-7 21-4 23 4 2 8-16 13-15 3 1-3 12 1 13 4 1 8-14 12-13 4 1-2 11 2 12 6 1 9-18 16-24 3-3 6-2 4 3-2 8-11 19-9 23 2 3 11-13 16-12 4 1-1 9 3 9 6 0 10-6 20-7";

const KEYFRAMES = `
@keyframes connect-wallet-ripple{from{transform:scale(1);opacity:.75}to{transform:scale(2.15);opacity:0}}
@keyframes connect-wallet-write{0%{stroke-dashoffset:1;opacity:1}55%,82%{stroke-dashoffset:0;opacity:1}94%,to{stroke-dashoffset:0;opacity:0}}
@keyframes connect-wallet-pen{0%,to{offset-distance:0%}55%,82%{offset-distance:100%}}
@keyframes connect-wallet-shake{20%{transform:translateX(-7px)}45%{transform:translateX(5px)}70%{transform:translateX(-3px)}}`;

/** The wallet's logo at the center, telling what the wallet is doing. */
export function Stage({
  ref,
  wallet,
  state,
  away,
}: {
  /** The spot the logo flies to and from. */
  ref: React.Ref<HTMLSpanElement>;
  wallet?: WalletOption;
  state: StageState;
  /** The logo is still on its way here. */
  away: boolean;
}) {
  const signature = state === "sign" || state === "signing";
  // Once there is a message to sign, its card stays until the next attempt.
  const [card, setCard] = useState(signature);
  if (signature && !card) setCard(true);
  if (state === "waiting" && card) setCard(false);
  const signed = card && state === "connected";
  const writing = state === "signing" || signed;
  const badge = (className: string) =>
    state === "connected" || state === "error" ? (
      <span
        key={state}
        className={cn(
          "absolute grid place-items-center rounded-full transition-[scale,opacity] duration-[240ms] ease-[cubic-bezier(0.23,1,0.32,1)] starting:opacity-0 motion-safe:starting:scale-[0.6] [&_svg]:size-4 [&_svg]:stroke-[3]",
          state === "connected"
            ? "bg-(--cw-accent) text-(--cw-on-accent)"
            : "bg-(--cw-ink) text-(--cw-paper)",
          className,
        )}
      >
        {state === "connected" ? <Check /> : <X />}
      </span>
    ) : null;
  return (
    <div
      aria-hidden="true"
      className="relative grid h-[216px] place-items-center"
    >
      <style>{KEYFRAMES}</style>
      {[0, 1, 2].map((ring) => (
        <span
          key={ring}
          style={{ animationDelay: `${ring * 0.8 - 0.4}s` }}
          className={cn(
            "absolute size-[84px] translate-y-2.5 rounded-[var(--cw-logo-radius,28%)] border border-(--cw-paper) bg-(--cw-paper)/25 opacity-0",
            state === "waiting" &&
              !away &&
              "[animation:connect-wallet-ripple_2.4s_cubic-bezier(0.2,0.6,0.35,1)_infinite_both] motion-reduce:scale-[1.3] motion-reduce:animate-none motion-reduce:opacity-40",
          )}
        />
      ))}

      {/* The message to sign. The logo sits in its top left corner. */}
      <span
        className={cn(
          "absolute flex h-[164px] w-[264px] flex-col rounded-[calc(var(--cw-radius)*0.875)] bg-(--cw-paper) p-5 shadow-[0_20px_40px_-24px_color-mix(in_oklab,var(--cw-shadow)_50%,transparent)] transition-[transform,opacity] duration-[420ms] ease-[cubic-bezier(0.32,0.72,0,1)] motion-reduce:transition-opacity",
          !card && "opacity-0 duration-200 motion-safe:scale-[0.94]",
        )}
      >
        <span className="flex h-12 min-w-0 flex-col justify-center pr-10 pl-[60px]">
          <span className="truncate text-[15px] leading-5 font-medium tracking-[-0.01em]">
            {wallet?.name}
          </span>
          <span className="text-[13px] leading-[18px] text-(--cw-ink)/65">
            Sign-in message
          </span>
        </span>
        {card ? badge("top-[30px] right-5 size-7") : null}
        <span className="mt-auto flex h-14 items-end gap-3 border-b border-(--cw-ink)/15 pb-2">
          <X className="mb-0.5 size-3.5 text-(--cw-ink)/40" />
          <span className="relative block h-[34px] w-[97px] origin-bottom-left scale-[1.2]">
            <svg
              viewBox="0 0 97 34"
              className={cn(
                "size-full overflow-visible",
                !writing && "opacity-0",
              )}
            >
              <path
                d={SIGNATURE}
                pathLength="1"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeDasharray="1"
                className={cn(
                  // Starts with the pen, so the ink stays under its tip.
                  writing &&
                    "motion-safe:[animation:connect-wallet-write_2.6s_cubic-bezier(0.45,0,0.35,1)_infinite]",
                )}
              />
              {/* Signed: the whole signature, however far the pen had got. */}
              <path
                d={SIGNATURE}
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                className={cn(
                  "transition-opacity duration-200 ease-out",
                  !signed && "opacity-0",
                )}
              />
            </svg>
            <svg
              viewBox="0 0 20 20"
              style={{
                offsetPath: `path("${SIGNATURE}")`,
                offsetRotate: "0deg",
                offsetAnchor: "0% 100%",
              }}
              className={cn(
                "absolute top-0 left-0 size-[18px] overflow-visible transition-opacity duration-200 ease-out",
                (signed || state === "error") && "opacity-0",
                writing &&
                  "motion-safe:[animation:connect-wallet-pen_2.6s_cubic-bezier(0.45,0,0.35,1)_infinite] motion-reduce:hidden",
              )}
            >
              <path
                d="m0 20 1.7-6.4L13.4 1.9a2.6 2.6 0 0 1 3.7 0l1 1a2.6 2.6 0 0 1 0 3.7L6.4 18.3Z"
                fill="currentColor"
              />
              <path d="m0 20 1.7-6.4 4.7 4.7Z" fill="var(--cw-glow-2)" />
            </svg>
          </span>
        </span>
      </span>

      <span
        className={cn(
          "relative block size-[84px] transition-transform duration-[420ms] ease-[cubic-bezier(0.32,0.72,0,1)] motion-reduce:transition-none",
          // From the center of the stage to a 48px logo 20px inside the card.
          // Without the card it sits a little low, evenly between the buttons and the title.
          card
            ? "[transform:translate(-88px,-38px)_scale(0.5714)]"
            : "[transform:translateY(10px)]",
        )}
      >
        <span
          ref={ref}
          className={cn(
            "block size-full rounded-[var(--cw-logo-radius,28%)] transition-[filter,box-shadow] duration-300",
            !card &&
              "shadow-[0_18px_36px_-16px_color-mix(in_oklab,var(--cw-shadow)_55%,transparent)]",
            away && "invisible",
            state === "error" &&
              "saturate-[0.25] motion-safe:[animation:connect-wallet-shake_320ms_ease-out]",
          )}
        >
          <WalletLogo wallet={wallet} className="size-full text-3xl" />
        </span>
        {card
          ? null
          : badge("-right-2 -bottom-2 size-8 border-[3px] border-(--cw-paper)")}
      </span>
    </div>
  );
}

export type Point = { x: number; y: number; scale: number };

/** Size the traveling logo is drawn at, so it only ever scales down. */
const LOGO_SIZE = 84;

export function pointOf(element: Element): Point {
  const box = element.getBoundingClientRect();
  return { x: box.left, y: box.top, scale: box.width / LOGO_SIZE };
}

/** The logo in flight, drawn above everything between two measured spots. */
export function TravelingLogo({
  wallet,
  from,
  to,
  landing,
  onDone,
  style,
}: {
  wallet?: WalletOption;
  from: Point;
  to: Point;
  /** True on the way to the button: a longer trip that arcs. */
  landing: boolean;
  onDone: () => void;
  /** Theme variables, since the portal sits outside the trigger and dialog. */
  style?: CSSProperties;
}) {
  return (
    <motion.span
      aria-hidden="true"
      initial={from}
      animate={to}
      transition={
        landing
          ? {
              duration: 0.56,
              ease: [0.6, 0, 0.15, 1],
              // Rising a little ahead of the sideways move bends the path.
              y: { duration: 0.5, ease: [0.4, 0, 0.1, 1] },
            }
          : { type: "spring", bounce: 0, duration: 0.45 }
      }
      onAnimationComplete={onDone}
      style={{ ...style, width: LOGO_SIZE, height: LOGO_SIZE }}
      className="pointer-events-none fixed top-0 left-0 z-[60] origin-top-left"
    >
      <WalletLogo wallet={wallet} className="size-full text-3xl" />
    </motion.span>
  );
}

// Phones get a sheet within thumb reach; larger screens a centered dialog.
export function dialogMotion(
  desktop: boolean,
  reducedMotion: boolean,
  animation: ConnectWalletTheme["animation"] = "pop",
  speed = 1,
) {
  if (animation === "none")
    return {
      initial: false as const,
      animate: { opacity: 1 },
      exit: { opacity: 0, transition: { duration: 0 } },
    };
  if (reducedMotion)
    return {
      initial: { opacity: 0 },
      animate: { opacity: 1 },
      exit: { opacity: 0, transition: { duration: 0.12 } },
      transition: { duration: 0.18 },
    };
  const hidden =
    animation === "fade"
      ? { opacity: 0 }
      : !desktop
        ? { opacity: 1, y: "100%" }
        : animation === "slide"
          ? { opacity: 0, y: 32 }
          : { opacity: 0, scale: 0.96 };
  return {
    initial: hidden,
    animate: { opacity: 1, scale: 1, y: 0 },
    exit: {
      ...hidden,
      transition: {
        type: "spring" as const,
        bounce: 0,
        duration: 0.24 / speed,
      },
    },
    transition: {
      type: "spring" as const,
      bounce: 0,
      duration: (desktop ? 0.32 : 0.42) / speed,
    },
  };
}
