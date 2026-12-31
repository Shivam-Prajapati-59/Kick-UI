"use client";

import {
  ArrowDownUp,
  Check,
  ChevronDown,
  LoaderCircle,
  Settings2,
} from "lucide-react";
import { motion } from "motion/react";
import Image from "next/image";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";

import BridgeHero, {
  type BridgeHeroCoin,
} from "@registry/new-york/components/bridge-hero/bridge-hero";
import type { GenerationRun } from "./shared/transitions-dev/ui-generation";
import "./shared/transitions-dev/ui-generation.css";

// Preview-only data.
const COINS: BridgeHeroCoin[] = [
  {
    name: "Bitcoin",
    logo: "/assets/chains/bitcoin.png",
    color: "#f7931a",
  },
  {
    name: "Optimism",
    logo: "/assets/chains/optimism.png",
    color: "#ff0420",
    face: "#ffffff",
  },
  {
    name: "Ethereum",
    logo: "/assets/chains/ethereum.png",
    color: "#627eea",
    markScale: 0.62,
    whiteMark: true,
  },
  {
    name: "Solana",
    logo: "/assets/chains/solana.png",
    color: "#9945ff",
    face: "#101014",
    markScale: 0.6,
    whiteMark: false,
  },
  {
    name: "Avalanche",
    logo: "/assets/chains/avalanche.png",
    color: "#e84142",
  },
  {
    name: "Base",
    logo: "/assets/chains/base-mark.png",
    color: "#0052ff",
    face: "#0000ff",
  },
  { name: "BNB", logo: "/assets/chains/bnb.png", color: "#f3ba2f" },
  { name: "Polygon", logo: "/assets/chains/polygon.png", color: "#8247e5" },
  {
    name: "Arbitrum",
    logo: "/assets/chains/arbitrum.png",
    color: "#28a0f0",
    face: "#2d374b",
    markScale: 0.86,
    whiteMark: false,
  },
  {
    name: "USDC",
    logo: "/assets/chains/usdc.png",
    color: "#2775ca",
    face: "#2775ca",
    markScale: 0.72,
  },
];

// Fake quote: amounts typed in turn at a fixed ETH price.
const ETH_PRICE = 3447.3;
const AMOUNTS = ["1.25", "0.5", "2.8"];
const EASE: [number, number, number, number] = [0.23, 1, 0.32, 1];

type Phase = "idle" | "typing" | "quoted" | "swapping" | "done";

const REDUCED_QUERY = "(prefers-reduced-motion: reduce)";

function subscribeReducedMotion(onChange: () => void) {
  const media = window.matchMedia(REDUCED_QUERY);
  media.addEventListener("change", onChange);
  return () => media.removeEventListener("change", onChange);
}

const getReducedMotion = () => window.matchMedia(REDUCED_QUERY).matches;
const getReducedMotionServer = () => false;

/** Hydrates as false like the server, then follows the media query. */
function useReducedMotion() {
  return useSyncExternalStore(
    subscribeReducedMotion,
    getReducedMotion,
    getReducedMotionServer,
  );
}

const usd = (value: number) =>
  value.toLocaleString("en-US", { style: "currency", currency: "USD" });
const usdc = (value: number) =>
  value.toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

/** Each changed character rolls in; unchanged ones stay still. */
function Digits({ value, reduce }: { value: string; reduce: boolean }) {
  const chars = [...value];
  return (
    <span className="inline-flex tabular-nums">
      {chars.map((char, index) => (
        <motion.span
          key={`${chars.length - index}-${char}`}
          className="inline-block"
          initial={reduce ? false : { opacity: 0, y: "0.52em", scale: 0.7 }}
          animate={
            reduce
              ? { opacity: 1, y: 0, scale: 1 }
              : {
                  opacity: [0, 1, 1],
                  y: ["0.52em", "-0.04em", "0em"],
                  scale: [0.7, 1.03, 1],
                }
          }
          transition={
            reduce
              ? { duration: 0 }
              : { duration: 0.6, times: [0, 0.45, 1], ease: "linear" }
          }
        >
          {char}
        </motion.span>
      ))}
    </span>
  );
}

export default function BridgeHeroDemo() {
  const reduce = useReducedMotion();
  const screenRef = useRef<HTMLDivElement>(null);
  const generationRef = useRef<
    Promise<typeof import("./shared/transitions-dev/ui-generation")> | undefined
  >(undefined);
  const revealRunRef = useRef<GenerationRun | undefined>(undefined);
  const revealTimerRef = useRef<number | undefined>(undefined);
  const revealCancelledRef = useRef(false);
  const startedRef = useRef(false);
  const round = useRef(0);
  const [visible, setVisible] = useState(true);
  const [amount, setAmount] = useState("");
  const [phase, setPhase] = useState<Phase>("idle");

  // The phone builds itself in the component; its loop starts once it is ready.
  const handlePhoneReady = useCallback(() => {
    if (startedRef.current) return;
    startedRef.current = true;
    setPhase("typing");
  }, []);

  const revealPhone = useCallback(async (phone: HTMLElement) => {
    const [{ generate }] = await Promise.all([
      generationRef.current ?? import("./shared/transitions-dev/ui-generation"),
      document.fonts.ready,
    ]);
    if (revealCancelledRef.current) return;
    const section = phone.closest<HTMLElement>("section");
    const run = generate(phone, {
      mode: "skeleton",
      duration: 2200,
      delay: 0,
      maxParts: 24,
      keys: 4,
      rain: 0,
      fieldGap: 20,
      container: section ?? undefined,
    });
    revealRunRef.current = run;

    revealTimerRef.current = window.setTimeout(() => {
      const layer = (phone as { __tGenLayer?: HTMLElement }).__tGenLayer;
      if (!layer || !section) return;
      const bottom = section.getBoundingClientRect().bottom;
      const cut = bottom - phone.getBoundingClientRect().top;
      const fade = section.clientHeight * 0.22;
      const mask = `linear-gradient(to bottom, black ${cut - fade}px, transparent ${cut - fade * 0.35}px)`;
      layer.style.maskImage = mask;
      layer.style.webkitMaskImage = mask;
    }, 360);

    return run.finished;
  }, []);

  useEffect(() => {
    revealCancelledRef.current = false;
    const generation = import("./shared/transitions-dev/ui-generation");
    // revealPhone still awaits it, but a failure before the ring is ready must not go unhandled.
    generation.catch(() => {});
    generationRef.current = generation;
    return () => {
      revealCancelledRef.current = true;
      if (revealTimerRef.current !== undefined)
        window.clearTimeout(revealTimerRef.current);
      revealRunRef.current?.cancel();
    };
  }, []);

  // Pause the scripted loop while the hero is off screen or the tab is hidden.
  useEffect(() => {
    const screen = screenRef.current;
    if (!screen) return;
    let inView = true;
    const update = () => setVisible(inView && !document.hidden);
    const observer = new IntersectionObserver(([entry]) => {
      inView = entry.isIntersecting;
      update();
    });
    observer.observe(screen);
    document.addEventListener("visibilitychange", update);
    return () => {
      observer.disconnect();
      document.removeEventListener("visibilitychange", update);
    };
  }, []);

  // Type an amount, quote it, swap, done, then start the next amount.
  useEffect(() => {
    if (!visible || reduce || phase === "idle") return;
    const target = AMOUNTS[round.current % AMOUNTS.length];
    let timer = 0;
    if (phase === "typing") {
      timer = window.setTimeout(
        () => {
          if (amount.length < target.length)
            setAmount(target.slice(0, amount.length + 1));
          else setPhase("quoted");
        },
        amount.length === 0 ? 500 : 170,
      );
    } else if (phase === "quoted") {
      timer = window.setTimeout(() => setPhase("swapping"), 1500);
    } else if (phase === "swapping") {
      timer = window.setTimeout(() => setPhase("done"), 1300);
    } else if (phase === "done") {
      timer = window.setTimeout(() => {
        round.current += 1;
        setAmount("");
        setPhase("typing");
      }, 1800);
    }
    return () => window.clearTimeout(timer);
  }, [phase, amount, visible, reduce]);

  const shownAmount = reduce ? AMOUNTS[0] : amount;
  const shownPhase: Phase = reduce ? "quoted" : phase;
  const value = Number(shownAmount || 0);
  const quoted =
    shownPhase === "quoted" ||
    shownPhase === "swapping" ||
    shownPhase === "done";
  const receive = quoted ? usdc(value * ETH_PRICE * 0.9995) : "0";
  const label =
    shownPhase === "swapping"
      ? "Swapping"
      : shownPhase === "done"
        ? "Swapped"
        : quoted
          ? "Swap"
          : "Enter an amount";

  return (
    <BridgeHero
      title={
        <>
          <span className="text-foreground block">Bridge any token</span>
          <span className="block bg-linear-to-r from-[color-mix(in_oklab,var(--color-primary)_90%,black)] via-[color-mix(in_oklab,var(--color-primary)_82%,#4f46e5)] to-[color-mix(in_oklab,var(--color-primary)_72%,#2563eb)] box-decoration-clone bg-clip-text pb-[0.08em] text-transparent dark:from-[color-mix(in_oklab,var(--color-primary)_80%,white)] dark:via-[color-mix(in_oklab,var(--color-primary)_45%,white)] dark:to-[color-mix(in_oklab,var(--color-primary)_25%,#9ec5ff)]">
            to any chain in seconds.
          </span>
        </>
      }
      description="Pick a token and where it should land. We find the fastest, cheapest route across 16 networks, you approve once in your wallet, and it arrives on the other side."
      coins={COINS}
      onPhoneReady={handlePhoneReady}
      reveal={revealPhone}
    >
      <div ref={screenRef} aria-hidden className="flex flex-1 flex-col">
        <div className="flex h-12 shrink-0 items-center justify-between px-6">
          <span className="text-[28px] leading-none font-bold tracking-[-0.02em]">
            Swap
          </span>
          <span className="bg-muted text-muted-foreground flex size-9 items-center justify-center rounded-full">
            <Settings2 className="size-[18px]" />
          </span>
        </div>
        <div className="flex flex-col gap-1 px-4 pt-4">
          <div className="bg-muted/60 border-border/60 rounded-[26px] border p-5">
            <div className="text-muted-foreground flex justify-between text-[13px] font-medium">
              <span>You pay</span>
              <span>Balance 3.42 ETH</span>
            </div>
            <div className="mt-3 flex items-center justify-between gap-3">
              <span className="flex h-11 items-center text-[38px] leading-none font-semibold tracking-[-0.02em]">
                {shownAmount ? (
                  <Digits value={shownAmount} reduce={reduce} />
                ) : (
                  <span className="text-muted-foreground/60">0</span>
                )}
                {shownPhase === "typing" && visible && (
                  <motion.span
                    className="bg-primary ml-0.5 h-9 w-[2.5px] rounded-full"
                    animate={{ opacity: [1, 1, 0, 0] }}
                    transition={{
                      duration: 1,
                      times: [0, 0.5, 0.5, 1],
                      ease: "linear",
                      repeat: Infinity,
                    }}
                  />
                )}
              </span>
              <span className="bg-background border-border/60 flex h-10 shrink-0 items-center gap-2 rounded-full border pr-3 pl-1.5 text-[15px] font-semibold">
                <Image
                  src="/assets/chains/ethereum.png"
                  alt=""
                  width={28}
                  height={28}
                  loading="eager"
                  className="size-7 rounded-full"
                />
                ETH
                <ChevronDown className="text-muted-foreground size-4" />
              </span>
            </div>
            <div className="text-muted-foreground mt-2 text-[13px] tabular-nums">
              <Digits value={usd(value * ETH_PRICE)} reduce={reduce} />
            </div>
          </div>
          <div className="relative z-10 -my-4 flex justify-center">
            <span className="bg-background border-border flex size-11 items-center justify-center rounded-2xl border">
              <ArrowDownUp className="size-[18px]" />
            </span>
          </div>
          <div className="bg-muted/60 border-border/60 rounded-[26px] border p-5">
            <div className="text-muted-foreground flex justify-between text-[13px] font-medium">
              <span>You receive</span>
              <span>Balance 1,204.50</span>
            </div>
            <div className="mt-3 flex items-center justify-between gap-3">
              <span
                className={`flex h-11 items-center text-[38px] leading-none font-semibold tracking-[-0.02em] ${quoted ? "" : "text-muted-foreground/60"}`}
              >
                <Digits value={receive} reduce={reduce} />
              </span>
              <span className="bg-background border-border/60 flex h-10 shrink-0 items-center gap-2 rounded-full border pr-3 pl-1.5 text-[15px] font-semibold">
                <span className="flex size-7 items-center justify-center rounded-full bg-[#2775ca] text-[15px] font-bold text-white">
                  $
                </span>
                USDC
                <ChevronDown className="text-muted-foreground size-4" />
              </span>
            </div>
            <div className="text-muted-foreground mt-2 text-[13px] tabular-nums">
              <Digits
                value={usd(quoted ? value * ETH_PRICE * 0.9995 : 0)}
                reduce={reduce}
              />
            </div>
          </div>
          <motion.div
            className="text-muted-foreground mt-3 flex flex-col gap-2.5 px-2 text-[13px]"
            initial={false}
            animate={
              quoted
                ? { opacity: 1, y: 0, filter: "blur(0px)" }
                : { opacity: 0, y: 8, filter: "blur(2px)" }
            }
            transition={{ duration: reduce ? 0 : 0.35, ease: EASE }}
          >
            <div className="flex justify-between">
              <span>Rate</span>
              <span className="text-foreground">1 ETH = 3,447.30 USDC</span>
            </div>
            <div className="flex justify-between">
              <span>Network fee</span>
              <span className="text-foreground">~$0.42</span>
            </div>
            <div className="flex justify-between">
              <span>Route</span>
              <span className="text-foreground">Uniswap via Base</span>
            </div>
          </motion.div>
          <div
            className={`mt-5 flex h-14 items-center justify-center rounded-[20px] text-[17px] font-semibold transition-[background-color,color,scale] duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] ${
              shownPhase === "done"
                ? "bg-emerald-500 text-white"
                : quoted
                  ? "bg-primary text-primary-foreground"
                  : "bg-muted text-muted-foreground"
            } ${shownPhase === "swapping" ? "scale-[0.98]" : ""}`}
          >
            <motion.span
              key={label}
              className="flex items-center gap-2"
              initial={
                reduce ? false : { opacity: 0, y: 4, filter: "blur(2px)" }
              }
              animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
              transition={{ duration: reduce ? 0 : 0.18, ease: EASE }}
            >
              {shownPhase === "swapping" && (
                <LoaderCircle className="size-5 animate-spin" />
              )}
              {shownPhase === "done" && (
                <Check className="size-5" strokeWidth={3} />
              )}
              {label}
            </motion.span>
          </div>
        </div>
      </div>
    </BridgeHero>
  );
}
