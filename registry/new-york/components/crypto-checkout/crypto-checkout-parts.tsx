"use client";
// Building blocks: tiles, buttons, moving boxes and labels. No payment logic here.

import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import type { ReactNode, Ref } from "react";
import {
  AnimatePresence,
  animate,
  motion,
  useIsPresent,
  useMotionValue,
  useReducedMotion,
  type AnimationPlaybackControls,
  type HTMLMotionProps,
} from "motion/react";
import { CircleAlert, Lock } from "lucide-react";
import { cn } from "@/lib/utils";
import type { CheckoutCoin } from "./crypto-checkout-utils";

/**
 * One spring for the outline, heights, coins and folds, so they move together.
 * The pay button keeps its own short timings.
 */
export const MOVE = { type: "spring", duration: 0.35, bounce: 0 } as const;

/** The ease for fades and blurs: a quick start with a soft landing. */
const EASE = [0.23, 1, 0.32, 1] as const;

/** A page leaving under AnimatePresence stays visible but takes no input. */
export function Page(props: HTMLMotionProps<"div">) {
  const isPresent = useIsPresent();
  return <motion.div {...props} inert={!isPresent} />;
}

/** A label that is leaving stays in the DOM for a moment, out of the accessible name. */
function Leaving(props: HTMLMotionProps<"span">) {
  const isPresent = useIsPresent();
  return <motion.span {...props} aria-hidden={!isPresent || undefined} />;
}

/** Opens to its content's height. Closed content is hidden and inert. */
export function Fold({
  open,
  onOpened,
  children,
}: {
  open: boolean;
  onOpened?: () => void;
  children: ReactNode;
}) {
  const reduced = useReducedMotion();
  return (
    <motion.div
      inert={!open}
      onAnimationComplete={open ? onOpened : undefined}
      initial={false}
      animate={
        open
          ? { height: "auto", opacity: 1, visibility: "visible" }
          : { height: 0, opacity: 0, transitionEnd: { visibility: "hidden" } }
      }
      transition={
        reduced
          ? { duration: 0 }
          : { height: MOVE, opacity: { duration: 0.15 } }
      }
      className="overflow-hidden"
    >
      {/* Padding plus an equal negative margin keeps focus rings inside the clip. */}
      <div className="-m-1 p-1">{children}</div>
    </motion.div>
  );
}

/** Reads the reduced-motion setting now, so a move can skip animating. */
const reducedNow = () =>
  window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/**
 * Eases its height when `on` changes, or with every content change when `on`
 * is not given. At rest the height is auto, so the browser lays out content
 * changes in the same frame; only a running move sets a pixel height.
 */
export function AutoHeight({
  on,
  className,
  children,
}: {
  on?: string;
  className?: string;
  children: ReactNode;
}) {
  const box = useRef<HTMLDivElement>(null);
  const inner = useRef<HTMLDivElement>(null);
  const last = useRef(0);
  const run = useRef<AnimationPlaybackControls>(undefined);
  const height = useMotionValue(0);
  const moveRef = useRef<(next: number) => void>(undefined);
  const first = useRef(true);
  const hasOn = on !== undefined;

  // A layout effect runs before paint, so the height is measured before the browser shows a frame.
  useLayoutEffect(() => {
    const el = box.current;
    const content = inner.current;
    if (!el || !content) return;
    last.current = content.offsetHeight;
    /** Drops the pixel height back to auto, so later content changes lay out by themselves. */
    const rest = () => {
      el.style.height = "auto";
      el.style.overflow = "";
      run.current = undefined;
    };
    /**
     * Eases the height from where it is now to `next`. A running move continues
     * from its visible height with its velocity, so a quick change does not jump.
     */
    const move = (next: number) => {
      const running = run.current;
      // A running move continues from the visible height with its velocity.
      const from = running ? el.offsetHeight : last.current;
      const velocity = running ? height.getVelocity() : 0;
      last.current = next;
      running?.stop();
      if (from === next || reducedNow()) {
        rest();
        return;
      }
      el.style.height = `${from}px`;
      el.style.overflow = "hidden";
      height.set(from);
      run.current = running
        ? animate(height, next, { ...MOVE, velocity, onComplete: rest })
        : animate(height, [from, next], { ...MOVE, onComplete: rest });
    };
    moveRef.current = move;
    const unsubscribe = height.on("change", (value) => {
      el.style.height = `${value}px`;
    });
    // Content changed size. Move now if a move is running or every change should animate; otherwise just remember the new size.
    const observer = new ResizeObserver(() => {
      const next = content.offsetHeight;
      if (next === last.current) return;
      if (run.current || !hasOn) move(next);
      else last.current = next;
    });
    observer.observe(content);
    return () => {
      observer.disconnect();
      unsubscribe();
      run.current?.stop();
      run.current = undefined;
    };
  }, [hasOn, height]);

  // Runs when `on` changes, not on mount, and eases to the new height.
  useLayoutEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    if (inner.current) moveRef.current?.(inner.current.offsetHeight);
  }, [on]);

  useLayoutEffect(() => {
    const next = inner.current?.offsetHeight;
    // Handle React-driven size changes before the observer runs.
    if (!hasOn && next !== undefined && next !== last.current)
      moveRef.current?.(next);
  });

  return (
    <div ref={box} className={className}>
      <div ref={inner} className="relative">
        {children}
      </div>
    </div>
  );
}

/** The inline error line. role="alert" makes screen readers announce it. */
export function Alert({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <motion.p
      role="alert"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.2 }}
      className={cn("text-foreground flex gap-2 text-sm", className)}
    >
      <CircleAlert
        aria-hidden="true"
        className="text-destructive mt-0.5 size-4 shrink-0"
      />
      <span>{children}</span>
    </motion.p>
  );
}

/** A round logo. Shows the image, or the first letter when there is no image or it failed to load. */
export function Logo({
  src,
  name,
  className,
}: {
  src?: string;
  name: string;
  className?: string;
}) {
  const [failed, setFailed] = useState<string>();
  return (
    <span
      aria-hidden="true"
      className={cn(
        "bg-muted text-muted-foreground after:ring-foreground/10 relative grid shrink-0 place-items-center overflow-hidden rounded-full text-xs font-semibold after:absolute after:inset-0 after:rounded-[inherit] after:ring-1 after:ring-inset",
        className,
      )}
    >
      {src && src !== failed ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={src}
          alt=""
          loading="lazy"
          onError={() => setFailed(src)}
          className="size-full object-cover"
        />
      ) : (
        name.slice(0, 1).toUpperCase()
      )}
    </span>
  );
}

/** Ticks on its own, so the card does not re-render every second. */
export function Countdown({
  expiresAt,
  active,
  onExpire,
}: {
  expiresAt: number;
  active: boolean;
  onExpire: (expiresAt: number) => void;
}) {
  const [now, setNow] = useState<number>();
  useEffect(() => {
    if (!active) return;
    const tick = () => setNow(Date.now());
    tick();
    const timer = setInterval(tick, 1000);
    const expiry = setTimeout(
      () => onExpire(expiresAt),
      expiresAt - Date.now(),
    );
    return () => {
      clearInterval(timer);
      clearTimeout(expiry);
    };
  }, [active, expiresAt, onExpire]);

  if (now === undefined) return <span aria-hidden="true">{"\u00a0"}</span>;
  const left = Math.max(0, Math.ceil((expiresAt - now) / 1000));
  const clock = `${Math.floor(left / 60)}:${String(left % 60).padStart(2, "0")}`;
  return <span className="tabular-nums">{clock}</span>;
}

export type PayProgress = "idle" | "wait" | "run";

// The bar under the pay label: hidden when idle, a short creep while the wallet approves, a full run while the network confirms.
const PROGRESS = {
  idle: { scaleX: 0, transition: { duration: 0.15 } },
  wait: { scaleX: 0.12, transition: { duration: 0.4, ease: EASE } },
  run: { scaleX: 1, transition: { duration: 1.9, ease: [0.3, 0.6, 0.4, 1] } },
} as const;

/** The pay button. The card sets its text, lock and state; the thin bar under the text shows progress. */
export function PayButton({
  label,
  locked,
  progress,
  disabled,
  muted,
  buttonRef,
  onPress,
}: {
  label: string;
  /** A lock before the default "Pay" text. */
  locked: boolean;
  progress: PayProgress;
  disabled: boolean;
  muted: boolean;
  buttonRef: Ref<HTMLButtonElement>;
  onPress: (button: HTMLButtonElement) => void;
}) {
  const idle = progress === "idle";
  // The label is keyed, so when its text changes the old one fades out while the new one blurs in.
  return (
    <button
      ref={buttonRef}
      type="button"
      aria-disabled={disabled}
      onClick={(event) => onPress(event.currentTarget)}
      className={cn(
        "focus-visible:outline-ring relative mt-4 flex min-h-12 w-full items-center justify-center overflow-hidden rounded-[14px] px-4 py-2 font-semibold transition-[scale,background-color,color,box-shadow] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] focus-visible:outline-2 focus-visible:outline-offset-2 active:scale-[0.98] aria-disabled:active:scale-100",
        muted
          ? "bg-muted text-muted-foreground ring-border ring-1 ring-inset"
          : "bg-primary text-primary-foreground",
      )}
    >
      <motion.span
        animate={{ y: idle ? 0 : -3 }}
        transition={{ duration: 0.15 }}
        className="flex min-w-0 items-center justify-center"
      >
        <AnimatePresence mode="popLayout" initial={false}>
          <Leaving
            key={label}
            initial={{ opacity: 0, y: 5, filter: "blur(2px)" }}
            animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
            exit={{ opacity: 0, transition: { duration: 0.1 } }}
            transition={{ duration: 0.2, ease: EASE }}
            className="flex min-w-0 items-center gap-2 text-balance break-words"
          >
            {locked && (
              <Lock className="size-[17px] shrink-0" aria-hidden="true" />
            )}
            {label}
          </Leaving>
        </AnimatePresence>
      </motion.span>
      <motion.span
        aria-hidden="true"
        initial={false}
        animate={{ opacity: idle ? 0 : 1 }}
        transition={{ duration: 0.15 }}
        className="absolute inset-x-4 bottom-[7px] h-[3px] overflow-hidden rounded-full"
      >
        <span className="absolute inset-0 bg-current opacity-20" />
        <motion.span
          initial={false}
          animate={PROGRESS[progress]}
          className="absolute inset-0 origin-left rounded-full bg-current"
        />
      </motion.span>
    </button>
  );
}

export type Tile = { id: string; label: string; icon?: ReactNode };

/** Native radios drawn as tiles. One outline moves to the picked tile. */
export function MethodTiles({
  tiles,
  selected,
  onPick,
  disabled = false,
}: {
  tiles: Tile[];
  selected: string;
  onPick: (id: string) => void;
  disabled?: boolean;
}) {
  const name = useId();
  // Four tiles share one row from 20rem; below that they make a 2x2.
  const cols =
    tiles.length === 4
      ? "grid-cols-2 @[20rem]:grid-cols-[repeat(4,minmax(0,auto))]"
      : tiles.length === 2
        ? "grid-cols-2"
        : "grid-cols-3";
  const pad = tiles.length === 4 ? "px-2.5 py-3" : "p-3";

  return (
    <div className={cn("relative grid gap-2", cols)}>
      {tiles.map((tile) => {
        const on = tile.id === selected;
        // Every picked tile renders the same layoutId, so Motion slides one outline between them.
        return (
          <label
            key={tile.id}
            className={cn(
              "has-[:focus-visible]:outline-ring relative flex h-[70px] min-w-0 flex-col items-start justify-between rounded-[14px] text-left text-sm font-medium transition-[scale,background-color,color] duration-150 select-none active:scale-[0.98] has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2",
              disabled ? "cursor-default" : "cursor-pointer",
              pad,
              on
                ? "text-foreground"
                : cn(
                    "text-muted-foreground bg-foreground/[0.045]",
                    disabled
                      ? "opacity-50"
                      : "hover:bg-foreground/[0.075] hover:text-foreground",
                  ),
            )}
          >
            {on && (
              <motion.span
                layoutId={`${name}-outline`}
                layoutDependency={selected}
                aria-hidden="true"
                style={{
                  borderRadius: 14,
                  boxShadow: "inset 0 0 0 1.5px var(--foreground)",
                }}
                className="bg-popover pointer-events-none absolute inset-0"
              />
            )}
            <input
              type="radio"
              name={name}
              value={tile.id}
              checked={on}
              onChange={() => onPick(tile.id)}
              disabled={disabled}
              className="sr-only"
            />
            <span className="relative flex h-[22px] items-center">
              {tile.icon ?? <CardIcon />}
            </span>
            <span className="relative w-full truncate">{tile.label}</span>
          </label>
        );
      })}
    </div>
  );
}

/**
 * Every method stays mounted. Only the picked one takes up room; the others
 * sit on top, invisible. The new one blurs in over 220ms, the old one fades
 * out over 120ms.
 */
export function Panel({
  active,
  children,
}: {
  active: boolean;
  children?: ReactNode;
}) {
  return (
    <motion.div
      inert={!active}
      initial={false}
      animate={
        active
          ? {
              opacity: 1,
              filter: "blur(0px)",
              visibility: "visible",
              transition: { duration: 0.22, ease: EASE },
            }
          : {
              opacity: 0,
              filter: "blur(4px)",
              transitionEnd: { visibility: "hidden" },
              transition: { duration: 0.12, ease: EASE },
            }
      }
      className={cn(!active && "absolute inset-x-0 top-0")}
    >
      {children}
    </motion.div>
  );
}

/** Overlapping coin logos for the crypto tile. They spread a little when picked. */
export function CryptoIcon({
  coins,
  on,
}: {
  coins: CheckoutCoin[];
  on: boolean;
}) {
  const reduced = useReducedMotion();
  return (
    <span className="flex">
      {coins.map((coin, i) => (
        <motion.span
          key={coin.id}
          initial={false}
          animate={{ "--spread": `${on ? i * 4 : 0}px` }}
          transition={reduced ? { duration: 0 } : MOVE}
          className={cn(
            "flex",
            i > 0 && "-ml-2 @[22rem]:translate-x-(--spread)",
          )}
        >
          <Logo
            src={coin.icon}
            name={coin.symbol}
            className={cn(
              "size-[22px] ring-2",
              on
                ? "ring-popover"
                : "ring-[color-mix(in_oklab,var(--foreground)_4.5%,var(--card))]",
            )}
          />
        </motion.span>
      ))}
    </span>
  );
}

/** The default tile icon: a card with a chip. */
export function CardIcon() {
  return (
    <svg width="33" height="22" viewBox="0 0 33 22" aria-hidden="true">
      <rect
        x=".6"
        y=".6"
        width="31.8"
        height="20.8"
        rx="3.6"
        strokeWidth="1.2"
        className="fill-neutral-800 stroke-neutral-800 dark:fill-neutral-700 dark:stroke-neutral-500"
      />
      <rect
        x="4"
        y="5"
        width="6.5"
        height="5"
        rx="1.4"
        className="fill-amber-400"
      />
      <path
        d="M7.25 5v5M4 7.5h6.5"
        className="stroke-amber-800"
        strokeWidth=".7"
      />
      <path
        d="M4 16.2h4M10 16.2h4M16 16.2h4"
        className="stroke-white"
        strokeWidth="1.6"
        strokeLinecap="round"
        opacity=".8"
      />
      <path
        d="M24.6 5.3a4 4 0 0 1 0 4.4M26.9 4a6.6 6.6 0 0 1 0 7"
        fill="none"
        className="stroke-white"
        strokeWidth="1.3"
        strokeLinecap="round"
        opacity=".8"
      />
    </svg>
  );
}

/** The paid status row and the green bar under it. Opens when `done` is true; `via` shows the method on the right. */
export function PaidRow({
  done,
  via,
  ref,
  onOpened,
}: {
  done: boolean;
  via?: string;
  ref?: Ref<HTMLDivElement>;
  onOpened?: () => void;
}) {
  return (
    <Fold open={done} onOpened={onOpened}>
      <div
        ref={ref}
        role="status"
        tabIndex={-1}
        className="border-border mt-4 flex flex-wrap items-center gap-x-2.5 gap-y-1 border-t px-1 pt-4 font-semibold outline-none"
      >
        <motion.span
          initial={false}
          animate={{ scale: done ? 1 : 0.9, opacity: done ? 1 : 0 }}
          transition={{ duration: 0.2, ease: "easeOut" }}
          className="grid size-6 shrink-0 place-items-center rounded-full bg-emerald-600 text-white dark:bg-emerald-400 dark:text-black"
        >
          <svg
            viewBox="0 0 16 16"
            aria-hidden="true"
            className="size-3.5 fill-none stroke-current stroke-[2.25] [stroke-linecap:round] [stroke-linejoin:round]"
          >
            <motion.path
              d="m3 8.5 3.3 3.3L13 4.7"
              initial={false}
              // A zero-length round-capped stroke would still paint a dot.
              animate={{ pathLength: done ? 1 : 0, opacity: done ? 1 : 0 }}
              transition={{
                pathLength: { duration: 0.3, delay: 0.3, ease: "easeOut" },
                opacity: { duration: 0, delay: done ? 0.3 : 0 },
              }}
            />
          </svg>
        </motion.span>
        <span className="shrink-0 whitespace-nowrap">Payment complete</span>
        <span className="text-muted-foreground ml-auto text-sm font-normal tabular-nums">
          {via}
        </span>
      </div>
      <div className="bg-foreground/85 mt-4 h-2 rounded-full shadow-[inset_0_1px_2px_rgb(0_0_0/0.5)] dark:bg-black" />
    </Fold>
  );
}
