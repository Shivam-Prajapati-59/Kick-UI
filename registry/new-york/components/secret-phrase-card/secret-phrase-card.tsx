"use client";

import {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type ComponentProps,
  type CSSProperties,
  type KeyboardEvent,
} from "react";
import { Copy, EyeOff } from "lucide-react";
import { cn } from "@/lib/utils";
import { SECRET_PHRASE_STILL } from "./secret-phrase-card-still";

/** Props for the secret phrase card. */
export type SecretPhraseCardProps = Omit<
  ComponentProps<"section">,
  "title" | "children"
> & {
  /** Runs once the hold completes. Do your password or passkey check here, then return the words. Reject to refuse. */
  onReveal: () => readonly string[] | Promise<readonly string[]>;
  /** How many slots to show before the words are known. @default 12 */
  wordCount?: 12 | 15 | 18 | 21 | 24;
  /** Card heading. @default "Secret phrase" */
  title?: string;
  /** Supporting copy. @default "These {wordCount} words control your wallet. Never share them." */
  description?: string;
  /** Milliseconds to hold. @default 700 */
  holdMs?: number;
  /** Seconds before the words hide again. `false` keeps them visible until hidden. @default 60 */
  hideAfter?: number | false;
  /** Shows the Copy button. @default true */
  allowCopy?: boolean;
  /** Any CSS colour. Tints the lock, its glow and the hold button. @default Kick UI purple */
  lockColor?: string;
  /** Turns the dots and button green on success and red on failure. @default true */
  resultColors?: boolean;
  /** Called with true when the words appear and false when they are cleared. */
  onVisibleChange?: (visible: boolean) => void;
};

type Mode =
  | "idle"
  | "holding"
  | "checking"
  | "revealing"
  | "revealed"
  | "hiding"
  | "failing"
  | "failed";
type LineKind = "default" | "failure" | "countdown";
type Ease = (value: number) => number;
type Channel = { raf: number; stop: () => void };

const COLUMNS = 10;
const ROWS = 7;
const CELL = 205.692;
// The last frames of the film hold each picture for three steps.
const cellOf = (frame: number) =>
  frame < 60 ? frame : 60 + Math.floor((frame - 59) / 3);

// Where the 12 dots around the keyhole sit in a cell, clockwise from the top.
const DOTS = [
  [65.3, 50.5],
  [72, 52.6],
  [76.4, 58.7],
  [77, 67.1],
  [73.8, 75.6],
  [67.5, 81.7],
  [60, 83.6],
  [53.4, 81],
  [49.5, 74.8],
  [49.1, 66.6],
  [52.2, 58.7],
  [58.1, 52.8],
] as const;

const LINEAR: Ease = (x) => x;
const OUT: Ease = (x) => 1 - (1 - x) ** 5;
const IN_OUT: Ease = (x) => (x < 0.5 ? 4 * x ** 3 : 1 - (2 - 2 * x) ** 3 / 2);
const BAR_WIDTHS = [56, 44, 68, 48, 72, 52, 64, 46, 60, 70, 50, 58];
const LABELS = [
  "Hold to reveal",
  "Checking…",
  "Unlocked",
  "Try again",
] as const;
const DEFAULT_LINE = "Only reveal this when nobody can see your screen.";

function formatRemaining(milliseconds: number) {
  const seconds = Math.max(0, Math.ceil(milliseconds / 1000));
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
}

// A touch of blur makes two shapes read as one that changes.
const SWAP =
  "transition-[scale,opacity,filter] duration-250 ease-[cubic-bezier(0.23,1,0.32,1)] motion-reduce:transition-opacity";
const SWAPPED_OUT = "opacity-0 blur-[2px] motion-safe:scale-[0.8]";

/** The copy icon softens away while a check draws itself in its place. */
function CopyIcon({ copied }: { copied: boolean }) {
  return (
    <span aria-hidden="true" className="grid shrink-0 *:[grid-area:1/1]">
      <Copy className={cn("size-4", SWAP, copied && SWAPPED_OUT)} />
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.25"
        strokeLinecap="round"
        strokeLinejoin="round"
        className={cn("size-4", SWAP, !copied && SWAPPED_OUT)}
      >
        <path
          d="m4 12.5 5 5L20 6.5"
          pathLength="1"
          strokeDasharray="1"
          className={cn(
            "ease-[cubic-bezier(0.23,1,0.32,1)] motion-safe:transition-[stroke-dashoffset]",
            copied
              ? "delay-75 duration-350 [stroke-dashoffset:0]"
              : // Rewinds once the check has faded out.
                "delay-250 duration-0 [stroke-dashoffset:1]",
          )}
        />
      </svg>
    </span>
  );
}

export function SecretPhraseCard({
  onReveal,
  wordCount = 12,
  title = "Secret phrase",
  description,
  holdMs = 700,
  lockColor,
  resultColors = true,
  hideAfter = 60,
  allowCopy = true,
  onVisibleChange,
  className,
  style,
  ref: forwardedRef,
  ...props
}: SecretPhraseCardProps) {
  const headingId = useId();
  const [mode, setMode] = useState<Mode>("idle");
  const [lineKindState, setLineKindState] = useState<LineKind>("default");
  const [actionsEntered, setActionsEntered] = useState(false);
  const [words, setWords] = useState<readonly string[] | null>(null);
  const [wordMotion, setWordMotion] = useState<
    "visible" | "entering" | "hiding"
  >("visible");
  const [barsVisible, setBarsVisible] = useState(true);
  const [footerSwapped, setFooterSwapped] = useState(false);
  const [line, setLine] = useState(DEFAULT_LINE);
  const [label, setLabel] = useState("Hold to reveal");
  const [copyLabel, setCopyLabel] = useState("Copy");
  const [live, setLive] = useState("");
  const [sheet, setSheet] = useState<string | null>(null);

  const rootRef = useRef<HTMLElement>(null);
  const holdRef = useRef<HTMLButtonElement>(null);
  const hideRef = useRef<HTMLButtonElement>(null);
  const lineRef = useRef<HTMLParagraphElement>(null);
  const lockWrapRef = useRef<HTMLDivElement>(null);
  const recoilRef = useRef<HTMLDivElement>(null);
  const lockBodyRef = useRef<HTMLDivElement>(null);
  const keyRef = useRef<HTMLSpanElement>(null);
  const stillRef = useRef<HTMLSpanElement>(null);

  const modeRef = useRef<Mode>("idle");
  const wordsRef = useRef<readonly string[] | null>(null);
  const sheetRef = useRef<string | null>(null);
  const pendingRef = useRef(false);
  const mountedRef = useRef(false);
  const generationRef = useRef(0);
  const visibleWaiterRef = useRef<(() => void) | null>(null);
  const frameRef = useRef(1);
  const keyOpacityRef = useRef(1);
  const fillRef = useRef<HTMLSpanElement>(null);
  const dotsRef = useRef<HTMLDivElement>(null);
  const fillValueRef = useRef(0);
  const reducedRef = useRef(false);
  const hoverRef = useRef(false);
  const pressedRef = useRef(false);
  const pointerRef = useRef<number | null>(null);
  const deadlineRef = useRef(0);
  const channelsRef = useRef(new Map<string, Channel>());
  const timersRef = useRef(new Map<string, ReturnType<typeof setTimeout>>());
  const delaysRef = useRef(new Map<string, () => void>());
  const groupAnimationRef = useRef<Animation | null>(null);
  const lineAnimationRef = useRef<Animation | null>(null);
  const copyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const wordRafRef = useRef(0);
  const focusHideRef = useRef(false);
  const onRevealRef = useRef(onReveal);
  const onVisibleChangeRef = useRef(onVisibleChange);
  const lineKindRef = useRef<LineKind>("default");

  useEffect(() => {
    onRevealRef.current = onReveal;
    onVisibleChangeRef.current = onVisibleChange;
  }, [onReveal, onVisibleChange]);

  const setRootRef = useCallback(
    (node: HTMLElement | null) => {
      rootRef.current = node;
      if (typeof forwardedRef === "function") forwardedRef(node);
      else if (forwardedRef) {
        (forwardedRef as { current: HTMLElement | null }).current = node;
      }
    },
    [forwardedRef],
  );

  const setModeNow = useCallback((next: Mode) => {
    modeRef.current = next;
    if (mountedRef.current) setMode(next);
  }, []);

  const clearTimer = useCallback((name: string) => {
    const timer = timersRef.current.get(name);
    if (timer) clearTimeout(timer);
    timersRef.current.delete(name);
    const resolve = delaysRef.current.get(name);
    if (resolve) {
      delaysRef.current.delete(name);
      resolve();
    }
  }, []);

  const schedule = useCallback(
    (name: string, delay: number, callback: () => void) => {
      clearTimer(name);
      timersRef.current.set(
        name,
        setTimeout(() => {
          timersRef.current.delete(name);
          callback();
        }, delay),
      );
    },
    [clearTimer],
  );

  const wait = useCallback(
    (name: string, duration: number) =>
      new Promise<void>((resolve) => {
        clearTimer(name);
        timersRef.current.set(
          name,
          setTimeout(() => {
            timersRef.current.delete(name);
            delaysRef.current.delete(name);
            resolve();
          }, duration),
        );
        delaysRef.current.set(name, resolve);
      }),
    [clearTimer],
  );

  const cancelChannel = useCallback((name: string) => {
    const channel = channelsRef.current.get(name);
    if (!channel) return;
    channelsRef.current.delete(name);
    channel.stop();
  }, []);

  const animateNumber = useCallback(
    (
      name: string,
      from: number,
      to: number,
      duration: number,
      ease: Ease,
      update: (value: number) => void,
    ) => {
      cancelChannel(name);
      return new Promise<boolean>((resolve) => {
        let done = false;
        const finish = (complete: boolean) => {
          if (done) return;
          done = true;
          cancelAnimationFrame(channel.raf);
          if (channelsRef.current.get(name) === channel) {
            channelsRef.current.delete(name);
          }
          resolve(complete);
        };
        const channel: Channel = {
          raf: 0,
          stop: () => finish(false),
        };
        channelsRef.current.set(name, channel);
        if (duration <= 0) {
          update(to);
          finish(true);
          return;
        }
        let start = 0;
        const step = (now: number) => {
          if (done) return;
          if (!start) start = now;
          const progress = Math.min(1, (now - start) / duration);
          update(from + (to - from) * ease(progress));
          if (progress >= 1) finish(true);
          else channel.raf = requestAnimationFrame(step);
        };
        channel.raf = requestAnimationFrame(step);
      });
    },
    [cancelChannel],
  );

  const paintFrame = useCallback((value: number) => {
    const frame = Math.max(0, Math.min(77, value));
    frameRef.current = frame;
    if (keyRef.current && sheetRef.current) {
      const cell = cellOf(Math.round(frame));
      const position = `${((cell % COLUMNS) / (COLUMNS - 1)) * 100}% ${(Math.floor(cell / COLUMNS) / (ROWS - 1)) * 100}%`;
      keyRef.current.style.backgroundPosition = position;
      keyRef.current.style.maskPosition = position;
    }
    const time = Math.max(0, Math.round(frame) - 24) * (1000 / 60);
    const lift =
      time < 500
        ? 0
        : time < 640
          ? 0.7 * (1 - (1 - (time - 500) / 140) ** 3)
          : time < 750
            ? 0.7 - 0.1 * ((time - 640) / 110)
            : time < 900
              ? 0.6 + 0.01 * (1 - Math.cos((Math.PI * (time - 750)) / 150))
              : 0.62;
    if (lockBodyRef.current) {
      // The lock and key meet in the middle, so the pair stays centred.
      const x = reducedRef.current
        ? 0
        : -22 * Math.min(1, Math.max(0, (frame - 1) / 12));
      lockBodyRef.current.style.transform = `translate(${x.toFixed(2)}px, ${((lift / 0.7) * 4).toFixed(2)}px)`;
    }
  }, []);

  const setKeyOpacity = useCallback((value: number) => {
    keyOpacityRef.current = Math.max(0, Math.min(1, value));
    if (keyRef.current)
      keyRef.current.style.opacity = String(keyOpacityRef.current);
    if (stillRef.current) {
      stillRef.current.style.visibility =
        sheetRef.current && keyOpacityRef.current >= 0.999
          ? "hidden"
          : "visible";
    }
  }, []);

  const setFill = useCallback((value: number) => {
    fillValueRef.current = value;
    const lit = Math.floor(value * DOTS.length + 0.001);
    Array.from(dotsRef.current?.children ?? []).forEach((dot, index) =>
      dot.toggleAttribute("data-lit", index < lit),
    );
    const node = fillRef.current;
    if (!node) return;
    if (reducedRef.current) {
      node.style.clipPath = "none";
      node.style.opacity = String(value);
    } else {
      node.style.opacity = "1";
      node.style.clipPath = `inset(0 ${(1 - value) * 100}% 0 0)`;
    }
  }, []);

  const moveFrame = useCallback(
    (to: number, duration: number, ease: Ease = OUT) =>
      animateNumber("frame", frameRef.current, to, duration, ease, paintFrame),
    [animateNumber, paintFrame],
  );

  const animateLockGroup = useCallback((hidden: boolean, duration: number) => {
    const node = lockWrapRef.current;
    if (!node) return Promise.resolve(false);
    const computed = getComputedStyle(node);
    const from = {
      opacity: computed.opacity,
      transform: computed.transform,
      filter: computed.filter,
    };
    groupAnimationRef.current?.cancel();
    const reduce = reducedRef.current;
    const to = hidden
      ? {
          opacity: "0",
          transform: reduce ? "none" : "translateY(-12px) scale(.94)",
          filter: reduce ? "none" : "blur(4px)",
        }
      : {
          opacity: "1",
          transform: reduce ? "none" : "scale(1)",
          filter: "none",
        };
    const animation = node.animate([from, to], {
      duration: reduce ? 150 : duration,
      easing: "cubic-bezier(0.23, 1, 0.32, 1)",
      fill: "both",
    });
    groupAnimationRef.current = animation;
    return new Promise<boolean>((resolve) => {
      animation.onfinish = () => {
        if (groupAnimationRef.current === animation) {
          animation.commitStyles();
          animation.cancel();
          groupAnimationRef.current = null;
        }
        resolve(true);
      };
      animation.oncancel = () => resolve(false);
    });
  }, []);

  const setMessage = useCallback(
    (next: string, kind: LineKind, immediate = false) => {
      const node = lineRef.current;
      const meaningChanged = lineKindRef.current !== kind;
      lineKindRef.current = kind;
      const applyLine = () => {
        setLine(next);
        setLineKindState(kind);
      };
      if (immediate) {
        lineAnimationRef.current?.cancel();
        lineAnimationRef.current = null;
      }
      if (immediate || !node || !meaningChanged) {
        applyLine();
        return;
      }
      const currentOpacity = getComputedStyle(node).opacity;
      lineAnimationRef.current?.cancel();
      const fadeOut = node.animate(
        [{ opacity: currentOpacity }, { opacity: 0 }],
        { duration: 75, easing: "ease-out", fill: "forwards" },
      );
      lineAnimationRef.current = fadeOut;
      fadeOut.onfinish = () => {
        if (lineAnimationRef.current !== fadeOut) return;
        fadeOut.commitStyles();
        fadeOut.cancel();
        applyLine();
        const fadeIn = node.animate([{ opacity: 0 }, { opacity: 1 }], {
          duration: 75,
          easing: "ease-out",
          fill: "forwards",
        });
        lineAnimationRef.current = fadeIn;
        fadeIn.onfinish = () => {
          if (lineAnimationRef.current !== fadeIn) return;
          fadeIn.commitStyles();
          fadeIn.cancel();
          lineAnimationRef.current = null;
        };
      };
    },
    [],
  );

  const clearWords = useCallback(
    async (immediate = false, announce = true) => {
      const current = wordsRef.current;
      if (!current) return;
      if (immediate) {
        wordsRef.current = null;
        setWords(null);
        setWordMotion("visible");
        setBarsVisible(true);
        onVisibleChangeRef.current?.(false);
        if (announce && mountedRef.current) setLive("Phrase hidden");
        return;
      }
      setWordMotion("hiding");
      await wait("word-hide", reducedRef.current ? 150 : 140);
      if (wordsRef.current !== current) return;
      wordsRef.current = null;
      setWords(null);
      setWordMotion("visible");
      setBarsVisible(true);
      onVisibleChangeRef.current?.(false);
      if (announce && mountedRef.current) setLive("Phrase hidden");
    },
    [wait],
  );

  useLayoutEffect(() => {
    if (!words || wordMotion !== "entering") return;
    let innerRaf = 0;
    cancelAnimationFrame(wordRafRef.current);
    wordRafRef.current = requestAnimationFrame(() => {
      innerRaf = requestAnimationFrame(() => setWordMotion("visible"));
    });
    return () => {
      cancelAnimationFrame(wordRafRef.current);
      cancelAnimationFrame(innerRaf);
    };
  }, [wordMotion, words]);

  const waitForVisible = useCallback(() => {
    if (!document.hidden) return Promise.resolve(true);
    return new Promise<boolean>((resolve) => {
      visibleWaiterRef.current = () => resolve(!document.hidden);
    });
  }, []);

  const setWordsForEntry = useCallback((result: readonly string[]) => {
    const copy = [...result];
    wordsRef.current = copy;
    setBarsVisible(false);
    setWordMotion("entering");
    setWords(copy);
    onVisibleChangeRef.current?.(true);
  }, []);

  const startRock = useCallback(() => {
    cancelChannel("rock");
    let start = 0;
    let stopped = false;
    const channel: Channel = {
      raf: 0,
      stop: () => {
        stopped = true;
        cancelAnimationFrame(channel.raf);
      },
    };
    channelsRef.current.set("rock", channel);
    const step = (now: number) => {
      if (stopped) return;
      if (!start) start = now;
      paintFrame(21 + Math.sin((((now - start) % 700) / 700) * Math.PI * 2));
      channel.raf = requestAnimationFrame(step);
    };
    channel.raf = requestAnimationFrame(step);
  }, [cancelChannel, paintFrame]);

  const slideOut = useCallback(
    async (generation: number, restFrame = 1) => {
      const stillValid = () =>
        mountedRef.current && generationRef.current === generation;
      if (reducedRef.current) {
        const faded = await animateNumber(
          "key",
          keyOpacityRef.current,
          0,
          150,
          OUT,
          setKeyOpacity,
        );
        if (!faded || !stillValid()) return false;
        paintFrame(1);
        return stillValid();
      }
      if (frameRef.current >= 14 && frameRef.current <= 23) {
        const tension = await moveFrame(17, 80);
        if (!tension || !stillValid()) return false;
        paintFrame(13);
      }
      const slid = await moveFrame(restFrame, 200, OUT);
      return slid && stillValid();
    },
    [animateNumber, moveFrame, paintFrame, setKeyOpacity],
  );

  const hideFlowRef = useRef<() => void>(() => {});
  const noteFocusForHide = useCallback(() => {
    const active = document.activeElement;
    focusHideRef.current =
      active === holdRef.current || active === document.body;
  }, []);
  const revealFlow = useCallback(
    async (generation: number, result: readonly string[]) => {
      const stillValid = () =>
        mountedRef.current && generationRef.current === generation;
      if (!stillValid()) return;
      if (!(await waitForVisible()) || !stillValid()) return;
      setModeNow("revealing");
      setLabel("Unlocked");
      if (frameRef.current < 13) paintFrame(17);
      if (reducedRef.current) {
        paintFrame(77);
        const leaving = animateLockGroup(true, 150);
        await wait("reduced-word-entry", 150);
        if (!stillValid()) return;
        noteFocusForHide();
        setActionsEntered(false);
        setFooterSwapped(true);
        setWordsForEntry(result);
        await leaving;
        await wait("reduced-footer-fade", 160);
      } else {
        let complete = await moveFrame(21, 80);
        if (!complete || !stillValid()) return;
        paintFrame(24);
        const film = await animateNumber(
          "frame",
          24,
          78,
          600,
          LINEAR,
          (value) => paintFrame(Math.floor(value)),
        );
        if (!film || !stillValid()) return;
        await wait("reveal-settle", 120);
        if (!stillValid()) return;
        const leaving = animateLockGroup(true, 200);
        await wait("word-entry-delay", 110);
        if (!stillValid()) return;
        noteFocusForHide();
        setActionsEntered(false);
        setFooterSwapped(true);
        setWordsForEntry(result);
        complete = await leaving;
        if (!complete || !stillValid()) return;
      }
      if (!stillValid()) return;
      setModeNow("revealed");
      setLive("Phrase revealed");
      if (hideAfter !== false) {
        deadlineRef.current = Date.now() + Math.max(0, hideAfter) * 1000;
        setMessage(
          `Hides in ${formatRemaining(Math.max(0, hideAfter) * 1000)}`,
          "countdown",
        );
        const tick = () => {
          if (modeRef.current !== "revealed" || !deadlineRef.current) return;
          const remaining = deadlineRef.current - Date.now();
          if (remaining <= 0) {
            hideFlowRef.current();
            return;
          }
          setMessage(`Hides in ${formatRemaining(remaining)}`, "countdown");
          schedule("countdown", Math.min(1000, remaining), tick);
        };
        schedule(
          "countdown",
          Math.min(1000, Math.max(0, deadlineRef.current - Date.now())),
          tick,
        );
      } else {
        deadlineRef.current = 0;
        setMessage(DEFAULT_LINE, "default");
      }
    },
    [
      animateLockGroup,
      animateNumber,
      hideAfter,
      moveFrame,
      noteFocusForHide,
      paintFrame,
      schedule,
      setActionsEntered,
      setMessage,
      setModeNow,
      setWordsForEntry,
      wait,
      waitForVisible,
    ],
  );

  const hideFlow = useCallback(async () => {
    if (modeRef.current !== "revealed") return;
    const generation = ++generationRef.current;
    const active = document.activeElement;
    const returnFocus =
      rootRef.current?.contains(active) || active === document.body;
    clearTimer("countdown");
    setModeNow("hiding");
    setActionsEntered(false);
    setFooterSwapped(false);
    setFill(0);
    setLabel("Hold to reveal");
    setMessage(DEFAULT_LINE, "default");
    if (returnFocus) {
      requestAnimationFrame(() =>
        holdRef.current?.focus({ preventScroll: true }),
      );
    }
    await clearWords(false, true);
    if (!mountedRef.current || generationRef.current !== generation) return;
    setBarsVisible(true);
    if (reducedRef.current) {
      paintFrame(77);
      setKeyOpacity(1);
      await animateLockGroup(false, 150);
      if (generationRef.current !== generation) return;
      await animateNumber("key", 1, 0, 150, OUT, setKeyOpacity);
    } else {
      paintFrame(77);
      const returned = animateLockGroup(false, 180);
      const turned = await moveFrame(36, 300, IN_OUT);
      if (!turned || generationRef.current !== generation) return;
      paintFrame(13);
      const slid = await slideOut(generation, 1);
      if (!slid || generationRef.current !== generation) return;
      await returned;
    }
    paintFrame(1);
    setModeNow("idle");
  }, [
    animateLockGroup,
    animateNumber,
    clearTimer,
    clearWords,
    moveFrame,
    paintFrame,
    setActionsEntered,
    setFill,
    setKeyOpacity,
    setMessage,
    setModeNow,
    slideOut,
  ]);
  useEffect(() => {
    if (mode !== "revealed" || !focusHideRef.current) return;
    focusHideRef.current = false;
    const active = document.activeElement;
    if (active === holdRef.current || active === document.body) {
      hideRef.current?.focus({ preventScroll: true });
    }
  }, [mode]);
  useEffect(() => {
    hideFlowRef.current = hideFlow;
  }, [hideFlow]);
  useEffect(() => {
    if (!footerSwapped) return;
    let innerRaf = 0;
    const outerRaf = requestAnimationFrame(() => {
      innerRaf = requestAnimationFrame(() => setActionsEntered(true));
    });
    return () => {
      cancelAnimationFrame(outerRaf);
      cancelAnimationFrame(innerRaf);
    };
  }, [footerSwapped]);

  const fail = useCallback(
    async (generation: number) => {
      const stillValid = () =>
        mountedRef.current && generationRef.current === generation;
      if (!stillValid()) return;
      setModeNow("failing");
      setLabel("Try again");
      setMessage("That didn't work. Nothing was revealed.", "failure");
      setLive("Check failed");
      cancelChannel("rock");
      void animateNumber("fill", fillValueRef.current, 0, 500, IN_OUT, setFill);
      if (!reducedRef.current) {
        recoilRef.current?.animate(
          [
            { transform: "translateX(0)" },
            { transform: "translateX(-4px)" },
            { transform: "translateX(4px)" },
            { transform: "translateX(-2px)" },
            { transform: "translateX(0)" },
          ],
          { duration: 280, easing: "linear" },
        );
        for (const frame of [23, 19, 23, 21, 17]) {
          const complete = await moveFrame(frame, 45);
          if (!complete || !stillValid()) return;
        }
        paintFrame(13);
      }
      const closed = await slideOut(generation, 1);
      if (!closed || !stillValid()) return;
      setModeNow("failed");
      schedule("failure-reset", 2500, () => {
        if (!stillValid()) return;
        setModeNow("idle");
        setLabel("Hold to reveal");
        setMessage(DEFAULT_LINE, "default");
      });
    },
    [
      animateNumber,
      cancelChannel,
      moveFrame,
      paintFrame,
      schedule,
      setFill,
      setMessage,
      setModeNow,
      slideOut,
    ],
  );

  const beginCheck = useCallback(
    (duration: number, quick = false) => {
      if (!["idle", "failed", "failing"].includes(modeRef.current)) return;
      clearTimer("failure-reset");
      const generation = ++generationRef.current;
      cancelChannel("rock");
      cancelChannel("frame");
      cancelChannel("key");
      setModeNow("holding");
      setLabel("Hold to reveal");
      setLive("");
      setMessage(DEFAULT_LINE, "default");
      setFill(0);
      if (reducedRef.current) {
        paintFrame(77);
        void animateNumber(
          "key",
          keyOpacityRef.current,
          1,
          150,
          OUT,
          setKeyOpacity,
        );
      } else {
        void (async () => {
          if (quick) {
            await moveFrame(21, duration);
            return;
          }
          const opened = await moveFrame(13, Math.min(220, duration));
          if (!opened || generationRef.current !== generation) return;
          paintFrame(17);
          if (duration > 220) await moveFrame(21, duration - 220);
        })();
      }
      void animateNumber(
        "fill",
        fillValueRef.current,
        1,
        duration,
        LINEAR,
        setFill,
      );
      schedule("hold-complete", duration, async () => {
        if (
          generationRef.current !== generation ||
          modeRef.current !== "holding"
        )
          return;
        setModeNow("checking");
        setLabel("Checking…");
        schedule("rock-start", 400, () => {
          if (
            generationRef.current === generation &&
            modeRef.current === "checking" &&
            !reducedRef.current
          ) {
            startRock();
          }
        });
        pendingRef.current = true;
        try {
          const result = await onRevealRef.current();
          if (!Array.isArray(result) || result.length === 0)
            throw new Error("Empty phrase result");
          if (!mountedRef.current || generationRef.current !== generation)
            return;
          pendingRef.current = false;
          cancelChannel("rock");
          await revealFlow(generation, result);
        } catch {
          if (!mountedRef.current || generationRef.current !== generation)
            return;
          pendingRef.current = false;
          cancelChannel("rock");
          await waitForVisible();
          if (mountedRef.current && generationRef.current === generation)
            await fail(generation);
        }
      });
    },
    [
      animateNumber,
      cancelChannel,
      clearTimer,
      fail,
      moveFrame,
      onRevealRef,
      paintFrame,
      revealFlow,
      schedule,
      setFill,
      setKeyOpacity,
      setMessage,
      setModeNow,
      startRock,
      waitForVisible,
    ],
  );

  const cancelHold = useCallback(() => {
    if (modeRef.current !== "holding") return;
    const generation = ++generationRef.current;
    clearTimer("hold-complete");
    cancelChannel("frame");
    cancelChannel("key");
    setModeNow("idle");
    setLabel("Hold to reveal");
    void animateNumber("fill", fillValueRef.current, 0, 200, OUT, setFill);
    void slideOut(generation, hoverRef.current && !reducedRef.current ? 4 : 1);
  }, [animateNumber, cancelChannel, clearTimer, setFill, setModeNow, slideOut]);

  const onKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
    if (event.key === "Escape") {
      if (modeRef.current === "holding") {
        event.preventDefault();
        cancelHold();
      }
      return;
    }
    if (event.key !== " " && event.key !== "Enter") return;
    event.preventDefault();
    if (event.repeat) return;
    pressedRef.current = true;
    if (["idle", "failed", "failing"].includes(modeRef.current)) {
      beginCheck(Math.max(0, holdMs));
    }
  };

  const onKeyUp = (event: KeyboardEvent<HTMLButtonElement>) => {
    if (event.key !== " " && event.key !== "Enter") return;
    event.preventDefault();
    pressedRef.current = false;
    cancelHold();
  };

  const copyWords = async () => {
    const current = wordsRef.current;
    if (!current) return;
    try {
      if (!navigator.clipboard?.writeText)
        throw new Error("Clipboard unavailable");
      await navigator.clipboard.writeText([...current].join(" "));
      setCopyLabel("Copied");
      setLive("Phrase copied");
    } catch {
      setCopyLabel("Blocked");
      setLive("Copy blocked");
    }
    if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
    copyTimerRef.current = setTimeout(() => {
      setCopyLabel("Copy");
      setLive((text) =>
        text === "Phrase copied" || text === "Copy blocked" ? "" : text,
      );
    }, 1600);
  };

  useEffect(() => {
    let active = true;
    mountedRef.current = true;
    const query = window.matchMedia("(prefers-reduced-motion: reduce)");
    const timers = timersRef.current;
    const delays = delaysRef.current;
    reducedRef.current = query.matches;
    setKeyOpacity(reducedRef.current ? 0 : 1);
    const onMotionChange = () => {
      reducedRef.current = query.matches;
    };
    query.addEventListener("change", onMotionChange);
    const loadFrames = () =>
      void import("./secret-phrase-card-frames")
        .then(async ({ SECRET_PHRASE_FRAMES }) => {
          const image = new Image();
          image.src = SECRET_PHRASE_FRAMES;
          await image.decode();
          if (!active) return;
          sheetRef.current = SECRET_PHRASE_FRAMES;
          setSheet(SECRET_PHRASE_FRAMES);
          paintFrame(frameRef.current);
          setKeyOpacity(keyOpacityRef.current);
        })
        .catch(() => {});
    // The frames are the heavy part, so wait until the card is nearly in view.
    const observer = new IntersectionObserver(
      (entries) => {
        if (!entries.some((entry) => entry.isIntersecting)) return;
        observer.disconnect();
        loadFrames();
      },
      { rootMargin: "300px" },
    );
    if (rootRef.current) observer.observe(rootRef.current);

    const cancelMotion = () => {
      channelsRef.current.forEach((channel) => channel.stop());
      channelsRef.current.clear();
      groupAnimationRef.current?.cancel();
      groupAnimationRef.current = null;
    };
    const reset = () => {
      if (!pendingRef.current) generationRef.current += 1;
      pointerRef.current = null;
      pressedRef.current = false;
      timersRef.current.forEach(clearTimeout);
      timersRef.current.clear();
      delaysRef.current.forEach((resolve) => resolve());
      delaysRef.current.clear();
      cancelMotion();
      clearWords(true, true);
      paintFrame(1);
      setKeyOpacity(reducedRef.current ? 0 : 1);
      setFill(0);
      if (lockWrapRef.current) {
        lockWrapRef.current.style.opacity = "";
        lockWrapRef.current.style.transform = "";
        lockWrapRef.current.style.filter = "";
      }
      setActionsEntered(false);
      setFooterSwapped(false);
      if (!pendingRef.current) {
        setModeNow("idle");
        setLabel("Hold to reveal");
        setMessage(DEFAULT_LINE, "default", true);
      }
      visibleWaiterRef.current?.();
      visibleWaiterRef.current = null;
    };
    const onVisibilityChange = () => {
      if (document.hidden) {
        reset();
        return;
      }
      visibleWaiterRef.current?.();
      visibleWaiterRef.current = null;
      if (pendingRef.current && modeRef.current === "checking") {
        paintFrame(reducedRef.current ? 77 : 21);
        if (reducedRef.current) {
          void animateNumber(
            "key",
            keyOpacityRef.current,
            1,
            150,
            OUT,
            setKeyOpacity,
          );
        }
      }
    };
    const onPageHide = () => {
      pendingRef.current = false;
      reset();
    };
    document.addEventListener("visibilitychange", onVisibilityChange);
    window.addEventListener("pagehide", onPageHide);
    return () => {
      active = false;
      observer.disconnect();
      mountedRef.current = false;
      generationRef.current += 1;
      query.removeEventListener("change", onMotionChange);
      document.removeEventListener("visibilitychange", onVisibilityChange);
      window.removeEventListener("pagehide", onPageHide);
      if (wordsRef.current) onVisibleChangeRef.current?.(false);
      wordsRef.current = null;
      cancelMotion();
      timers.forEach(clearTimeout);
      timers.clear();
      delays.forEach((resolve) => resolve());
      delays.clear();
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
      if (wordRafRef.current) cancelAnimationFrame(wordRafRef.current);
      lineAnimationRef.current?.cancel();
      visibleWaiterRef.current?.();
      visibleWaiterRef.current = null;
    };
  }, [
    animateNumber,
    cancelChannel,
    clearWords,
    paintFrame,
    setActionsEntered,
    setFill,
    setKeyOpacity,
    setMessage,
    setModeNow,
  ]);

  const count = words?.length ?? wordCount;
  const wideRows = Math.ceil(count / 3);
  const narrowRows = Math.ceil(count / 2);
  const stageStyle = {
    "--stage-height-wide": `${wideRows * 44 + (wideRows - 1) * 8}px`,
    "--stage-height-narrow": `${narrowRows * 44 + (narrowRows - 1) * 8}px`,
    "--wide-rows": `repeat(${wideRows}, 44px)`,
    "--narrow-rows": `repeat(${narrowRows}, 44px)`,
  } as CSSProperties;
  const shownDescription =
    description ??
    `These ${wordCount} words control your wallet. Never share them.`;
  const stageHidden = mode !== "revealed";
  // Keeps the picture's light and shadow, and takes the colour from lockColor.
  const tint = (image: string, size: string): CSSProperties =>
    lockColor
      ? {
          backgroundColor: lockColor,
          backgroundBlendMode: "luminosity",
          maskImage: image,
          maskSize: size,
          maskRepeat: "no-repeat",
        }
      : {};

  return (
    <section
      {...props}
      ref={setRootRef}
      data-state={mode}
      data-result-colors={resultColors || undefined}
      aria-labelledby={headingId}
      style={{
        boxShadow:
          "inset 0 1px 0 color-mix(in oklab, white 8%, transparent), 0 1px 2px rgb(0 0 0/.06), 0 12px 32px -16px rgb(0 0 0/.25)",
        ...(lockColor && { "--spc-lock": lockColor }),
        ...style,
      }}
      className={cn(
        "spc-card border-border bg-card text-foreground @container w-full max-w-[420px] rounded-[28px] border",
        className,
      )}
    >
      <style>{`
        .spc-card{--spc-ease:cubic-bezier(0.23,1,0.32,1)}
        .spc-primary{box-shadow:inset 0 1px 0 color-mix(in oklab,var(--background) 28%,transparent),inset 0 -1px 0 color-mix(in oklab,var(--background) 10%,transparent),0 1px 2px rgb(0 0 0/.18),0 6px 16px -8px rgb(0 0 0/.35)}
        .spc-dot,.spc-hold-fill{--lock:var(--spc-lock,oklch(0.49 0.2 302));--pass:var(--secret-phrase-pass,oklch(0.5 0.11 168));--fail:var(--secret-phrase-fail,oklch(0.5 0.2 12))}
        .spc-dot{--dot:#fff;--halo:oklch(from var(--lock) .8 calc(c*.75) h/.85);position:absolute;width:5px;height:6px;margin:-3px 0 0 -2.5px;border-radius:50%;background:var(--dot);box-shadow:0 0 4px 1px var(--dot),0 0 10px 4px var(--halo);opacity:0;transform:scale(.5);transition:opacity 220ms var(--spc-ease),transform 220ms var(--spc-ease),background-color 160ms ease,box-shadow 160ms ease}
        .spc-dot[data-lit],.spc-card:is([data-state="failing"],[data-state="failed"]) .spc-dot{opacity:1;transform:none}
        .spc-card[data-state="checking"] .spc-dot{animation:spc-chase 720ms linear calc(var(--i)*60ms - 720ms) infinite}
        .spc-card[data-result-colors][data-state="revealing"] .spc-dot{--dot:oklch(from var(--pass) .94 .1 h);--halo:oklch(from var(--pass) .82 .17 h);transition-delay:0ms,0ms,calc(var(--i)*20ms),calc(var(--i)*20ms)}
        .spc-card[data-result-colors]:is([data-state="failing"],[data-state="failed"]) .spc-dot{--dot:oklch(from var(--fail) .9 .07 h);--halo:oklch(from var(--fail) .64 .25 h)}
        .spc-card[data-state="failing"] .spc-dot{animation:spc-blink 180ms ease-in-out 3 alternate}
        @keyframes spc-chase{from{opacity:1}60%,to{opacity:.25}}
        @keyframes spc-blink{from{opacity:1}to{opacity:.3}}
        .spc-hold-fill{background-color:var(--secret-phrase-accent,oklch(from var(--lock) min(l,.52) c h));transition:background-color 200ms ease}
        .spc-card[data-result-colors]:is([data-state="revealing"],[data-state="revealed"]) .spc-hold-fill{background-color:var(--pass)}
        .spc-card[data-result-colors]:is([data-state="failing"],[data-state="failed"]) .spc-hold-fill{background-color:var(--fail)}
        .spc-hold-fill{box-shadow:inset 0 1px 0 rgb(255 255 255/.18)}
        .spc-secondary{background-color:color-mix(in oklab,var(--foreground) 6%,transparent);box-shadow:inset 0 0 0 1px color-mix(in oklab,var(--foreground) 10%,transparent)}
        @media (hover:hover) and (pointer:fine){
          .spc-primary:not(:disabled):hover{background-color:color-mix(in oklab,var(--foreground) 90%,transparent)}
          .spc-secondary:not(:disabled):hover{background-color:color-mix(in oklab,var(--foreground) 10%,transparent)}
        }
        .spc-label{opacity:0;filter:blur(2px);transition:opacity 150ms ease,filter 150ms ease}
        .spc-label-active{opacity:1;filter:blur(0)}
        .spc-hold{opacity:1;transform:scale(1);filter:blur(0);transition:opacity 160ms var(--spc-ease),transform 160ms var(--spc-ease),filter 160ms var(--spc-ease),background-color 150ms ease}
        .spc-card[data-state="holding"] .spc-hold{transform:scale(.97)}
        .spc-hold-hidden{opacity:0;transform:scale(.98);filter:blur(2px);pointer-events:none;transition-duration:180ms;transition-delay:60ms}
        .spc-actions{position:absolute;inset:0;display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;height:52px}
        .spc-action{transition:transform 150ms var(--spc-ease),opacity 200ms var(--spc-ease),background-color 150ms ease,scale 150ms var(--spc-ease)}
        .spc-actions-hidden{opacity:0;filter:blur(2px);pointer-events:none;transition:opacity 120ms var(--spc-ease),filter 120ms var(--spc-ease)}
        .spc-actions-hidden .spc-action{transform:scale(.98);transition:transform 120ms var(--spc-ease)}
        .spc-actions-enter,.spc-actions-enter .spc-action{transition:none}
        .spc-actions-enter .spc-action{opacity:0;transform:scale(.98)}
        .spc-actions-shown .spc-action{opacity:1;transform:scale(1);transition:opacity 200ms var(--spc-ease),transform 200ms var(--spc-ease),background-color 150ms ease,scale 150ms var(--spc-ease)}
        .spc-actions-shown .spc-action-delayed{transition-delay:40ms,40ms,0ms,0ms}
        @media (prefers-reduced-motion:reduce){
          .spc-hold,.spc-hold-hidden,.spc-card[data-state="holding"] .spc-hold,.spc-actions-hidden .spc-action,.spc-actions-enter .spc-action,.spc-actions-shown .spc-action{transform:none;transition-property:opacity}
          .spc-hold,.spc-hold-hidden,.spc-actions-hidden,.spc-label{filter:none}
          .spc-label{transition-property:opacity}
          .spc-card .spc-dot{transform:none;animation:none;transition-property:opacity,background-color,box-shadow;transition-delay:0ms}
        }
      `}</style>
      <div className="p-5 @min-[400px]:p-6">
        <header>
          <h2
            id={headingId}
            className="m-0 text-xl leading-7 font-semibold tracking-tight"
          >
            {title}
          </h2>
          <p className="text-muted-foreground mt-1 mb-0 text-sm leading-5">
            {shownDescription}
          </p>
        </header>

        <div
          className="relative mt-5 h-[var(--stage-height-wide)] @max-[350px]:h-[var(--stage-height-narrow)]"
          style={stageStyle}
        >
          <ol
            aria-hidden={stageHidden}
            translate="no"
            className="notranslate ph-no-capture m-0 grid h-full list-none grid-cols-3 grid-rows-[var(--wide-rows)] gap-2 p-0 @max-[350px]:grid-cols-2 @max-[350px]:grid-rows-[var(--narrow-rows)]"
            data-private
            data-sentry-mask
          >
            {Array.from({ length: count }, (_, index) => {
              const word = words?.[index];
              const entrancePending = wordMotion === "entering";
              const wordHiding = wordMotion === "hiding";
              const delay = `${Math.min(35, 400 / count) * index}ms`;
              return (
                <li
                  key={index}
                  className="bg-muted flex h-11 min-w-0 items-center gap-2 overflow-hidden rounded-xl px-2.5 @max-[350px]:gap-1.5 @max-[350px]:px-2"
                  style={{
                    boxShadow:
                      "inset 0 0 0 1px color-mix(in oklab, var(--foreground) 6%, transparent)",
                  }}
                >
                  <span className="text-foreground/70 w-4 shrink-0 text-xs leading-4 tabular-nums">
                    {index + 1}
                  </span>
                  <span className="grid h-5 min-w-0 flex-1 items-center justify-items-start [&>*]:col-start-1 [&>*]:row-start-1">
                    <span
                      aria-hidden="true"
                      className={cn(
                        "bg-muted-foreground/30 h-2.5 shrink-0 rounded-full blur-[4px] transition-opacity duration-[220ms] motion-reduce:duration-150",
                        barsVisible ? "opacity-100" : "opacity-0",
                      )}
                      style={{
                        width: `${BAR_WIDTHS[index % BAR_WIDTHS.length]}px`,
                        transitionDelay: barsVisible ? "0ms" : delay,
                      }}
                    />
                    {word !== undefined && (
                      <span
                        className={cn(
                          "text-foreground text-[15px] leading-5 font-medium whitespace-nowrap transition-[opacity,filter] duration-[220ms] ease-[cubic-bezier(0.23,1,0.32,1)] motion-reduce:blur-none motion-reduce:transition-opacity motion-reduce:duration-150",
                          entrancePending && "opacity-0 blur-[4px]",
                          wordHiding &&
                            "opacity-0 transition-opacity duration-[140ms]",
                        )}
                        style={{
                          transitionDelay: wordHiding ? "0ms" : delay,
                        }}
                      >
                        {word}
                      </span>
                    )}
                  </span>
                </li>
              );
            })}
          </ol>
          <div
            ref={lockWrapRef}
            aria-hidden="true"
            className="pointer-events-none absolute top-1/2 left-1/2 z-10"
            style={{
              width: CELL,
              height: CELL,
              // The lock outweighs the key, so it looks centred a little to the left.
              marginLeft: -CELL / 2 - 12,
              marginTop: -CELL / 2,
            }}
          >
            <span className="absolute top-1/2 left-1/2 -mt-[88px] -ml-[118px] h-[176px] w-[236px] rounded-full bg-[radial-gradient(closest-side,var(--card)_60%,transparent_100%)]" />
            <div className="absolute -top-[16px] left-0 size-full">
              <div ref={recoilRef} className="absolute inset-0">
                <div ref={lockBodyRef} className="absolute inset-0">
                  <span
                    ref={stillRef}
                    className="absolute inset-0 bg-no-repeat"
                    style={{
                      backgroundImage: `url("${SECRET_PHRASE_STILL}")`,
                      backgroundSize: "100% 100%",
                      ...tint(`url("${SECRET_PHRASE_STILL}")`, "100% 100%"),
                    }}
                  />
                  <span
                    ref={keyRef}
                    className="absolute inset-0 bg-no-repeat"
                    style={{
                      opacity: 1,
                      backgroundImage: sheet ? `url("${sheet}")` : "none",
                      backgroundSize: `${COLUMNS * 100}% ${ROWS * 100}%`,
                      backgroundPosition: "0 0",
                      ...(sheet &&
                        tint(
                          `url("${sheet}")`,
                          `${COLUMNS * 100}% ${ROWS * 100}%`,
                        )),
                    }}
                  />
                  <div ref={dotsRef}>
                    {DOTS.map(([x, y], index) => (
                      <span
                        key={x}
                        className="spc-dot"
                        style={
                          {
                            "--i": index,
                            left: `${x}%`,
                            top: `${y}%`,
                          } as CSSProperties
                        }
                      />
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        <p
          ref={lineRef}
          aria-hidden="true"
          className={cn(
            "text-muted-foreground mt-4 min-h-[18px] text-center text-[13px] leading-[18px] @max-[350px]:min-h-[36px]",
            lineKindState === "failure" && "text-foreground font-medium",
          )}
        >
          {lineKindState === "countdown" ? (
            <>
              Hides in{" "}
              {line
                .slice("Hides in ".length)
                .split("")
                .map((char, index) =>
                  char === ":" ? (
                    <span key={index}>{char}</span>
                  ) : (
                    <span
                      key={index}
                      className="inline-block w-[0.65em] text-center"
                    >
                      {char}
                    </span>
                  ),
                )}
            </>
          ) : (
            line
          )}
        </p>

        <div className="relative mt-4 h-[52px]">
          <button
            ref={holdRef}
            type="button"
            aria-busy={mode === "checking" || undefined}
            aria-label={label}
            disabled={footerSwapped}
            className={cn(
              "spc-hold spc-primary bg-foreground text-background focus-visible:ring-ring focus-visible:ring-offset-card absolute inset-0 isolate flex h-[52px] w-full cursor-pointer touch-manipulation items-center justify-center overflow-hidden rounded-full border-0 text-[15px] leading-5 font-medium outline-none select-none [-webkit-tap-highlight-color:transparent] [-webkit-touch-callout:none] focus-visible:ring-2 focus-visible:ring-offset-2",
              footerSwapped && "spc-hold-hidden",
            )}
            onPointerDown={(event) => {
              if (event.button !== 0 || pointerRef.current !== null) return;
              pointerRef.current = event.pointerId;
              pressedRef.current = true;
              if (event.currentTarget.hasPointerCapture(event.pointerId)) {
                event.currentTarget.releasePointerCapture(event.pointerId);
              }
              beginCheck(Math.max(0, holdMs));
            }}
            onPointerUp={(event) => {
              if (pointerRef.current !== event.pointerId) return;
              pointerRef.current = null;
              pressedRef.current = false;
              cancelHold();
            }}
            onPointerLeave={(event) => {
              if (pointerRef.current === event.pointerId) {
                pointerRef.current = null;
                pressedRef.current = false;
                cancelHold();
              }
              hoverRef.current = false;
              if (modeRef.current === "idle" && !reducedRef.current) {
                void moveFrame(1, 160, OUT);
              }
            }}
            onPointerCancel={() => {
              pointerRef.current = null;
              pressedRef.current = false;
              cancelHold();
            }}
            onPointerEnter={(event) => {
              if (
                event.pointerType !== "touch" &&
                window.matchMedia("(hover: hover) and (pointer: fine)").matches
              ) {
                hoverRef.current = true;
                if (modeRef.current === "idle" && !reducedRef.current) {
                  void moveFrame(4, 200, OUT);
                }
              }
            }}
            onBlur={() => {
              pointerRef.current = null;
              pressedRef.current = false;
              cancelHold();
            }}
            onContextMenu={(event) => {
              if (pressedRef.current || modeRef.current === "holding")
                event.preventDefault();
            }}
            onDragStart={(event) => event.preventDefault()}
            onKeyDown={onKeyDown}
            onKeyUp={onKeyUp}
            onClick={(event) => {
              if (event.detail === 0 && !pressedRef.current)
                beginCheck(300, true);
            }}
          >
            <span
              ref={fillRef}
              aria-hidden="true"
              className="spc-hold-fill pointer-events-none absolute inset-0 z-20 flex items-center justify-center rounded-full text-white"
              style={{ clipPath: "inset(0 100% 0 0)" }}
            >
              <span className="relative grid [&>*]:col-start-1 [&>*]:row-start-1">
                {LABELS.map((text) => (
                  <span
                    key={text}
                    className={cn(
                      "spc-label",
                      label === text && "spc-label-active",
                    )}
                  >
                    {text}
                  </span>
                ))}
              </span>
            </span>
            <span
              className="relative grid [&>*]:col-start-1 [&>*]:row-start-1"
              aria-hidden="true"
            >
              {LABELS.map((text) => (
                <span
                  key={text}
                  className={cn(
                    "spc-label",
                    label === text && "spc-label-active",
                  )}
                >
                  {text}
                </span>
              ))}
            </span>
          </button>
          <div
            aria-hidden={!footerSwapped || mode !== "revealed"}
            className={cn(
              "spc-actions",
              footerSwapped
                ? actionsEntered
                  ? "spc-actions-shown"
                  : "spc-actions-enter"
                : "spc-actions-hidden",
            )}
          >
            {allowCopy && (
              <button
                type="button"
                aria-label={copyLabel}
                disabled={mode !== "revealed"}
                className="spc-action spc-primary bg-foreground text-background focus-visible:ring-ring focus-visible:ring-offset-card flex h-[52px] cursor-pointer items-center justify-center gap-2 rounded-full text-[15px] leading-5 font-medium whitespace-nowrap outline-none focus-visible:ring-2 focus-visible:ring-offset-2 active:scale-[0.97] motion-reduce:active:scale-100"
                onClick={() => void copyWords()}
              >
                <CopyIcon copied={copyLabel === "Copied"} />
                <span className="relative">
                  <span
                    className={cn(
                      SWAP,
                      "block origin-left",
                      copyLabel !== "Copy" && SWAPPED_OUT,
                    )}
                  >
                    Copy
                  </span>
                  <span
                    className={cn(
                      SWAP,
                      "absolute top-0 left-0 origin-left",
                      copyLabel !== "Copied" && SWAPPED_OUT,
                    )}
                  >
                    Copied
                  </span>
                  <span
                    className={cn(
                      SWAP,
                      "absolute top-0 left-0 origin-left",
                      copyLabel !== "Blocked" && SWAPPED_OUT,
                    )}
                  >
                    Blocked
                  </span>
                </span>
              </button>
            )}
            <button
              ref={hideRef}
              type="button"
              disabled={mode !== "revealed"}
              className={cn(
                "spc-action spc-action-delayed spc-secondary text-foreground focus-visible:ring-ring focus-visible:ring-offset-card flex h-[52px] cursor-pointer items-center justify-center gap-2 rounded-full border-0 text-[15px] leading-5 font-medium whitespace-nowrap outline-none focus-visible:ring-2 focus-visible:ring-offset-2 active:scale-[0.97] motion-reduce:active:scale-100",
                !allowCopy && "col-span-2",
              )}
              onClick={() => void hideFlow()}
            >
              <EyeOff size={16} strokeWidth={2} aria-hidden="true" />
              <span>Hide</span>
            </button>
          </div>
        </div>
      </div>
      <span className="sr-only" aria-live="polite">
        {live}
      </span>
    </section>
  );
}
