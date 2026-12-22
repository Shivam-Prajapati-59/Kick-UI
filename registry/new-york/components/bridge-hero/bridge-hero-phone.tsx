"use client";

import { BatteryFull, Signal, Wifi } from "lucide-react";
import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from "react";
import { cn } from "@/lib/utils";

const UI_WIDTH = 402;
const UI_HEIGHT = 865;
const EASE = "cubic-bezier(0.23,1,0.32,1)";
const CLIP_HIDDEN = "inset(0 0 100% 0 round 14.4cqw)";
const CLIP_SHOWN = "inset(0 0 0 0 round 14.4cqw)";

const SIDE_KEY = "pointer-events-none absolute w-[1cqw]";

const sideKeyStyle: CSSProperties = {
  background:
    "linear-gradient(180deg, color-mix(in oklab, var(--primary) 38%, var(--foreground)) 0%, color-mix(in oklab, var(--primary) 18%, var(--background)) 100%)",
  boxShadow: "inset 0 0 0 1px rgb(255 255 255 / 0.35)",
};

const bandStyle: CSSProperties = {
  background:
    "linear-gradient(150deg, color-mix(in oklab, var(--primary) 35%, var(--background)) 0%, color-mix(in oklab, var(--primary) 72%, var(--foreground)) 22%, color-mix(in oklab, var(--primary) 55%, var(--background)) 55%, color-mix(in oklab, var(--primary) 45%, var(--foreground)) 85%, color-mix(in oklab, var(--primary) 70%, var(--background)) 100%)",
};

const cameraControlStyle: CSSProperties = {
  background:
    "linear-gradient(180deg, color-mix(in oklab, var(--foreground) 82%, var(--primary)) 0%, color-mix(in oklab, var(--foreground) 94%, var(--background)) 100%)",
};

const lensStyle: CSSProperties = {
  background:
    "radial-gradient(circle, color-mix(in oklab, var(--primary) 45%, black) 0%, black 100%)",
};

type BridgeHeroPhoneProps = {
  children: ReactNode;
  /** The ring has drawn; start the build-in reveal immediately. */
  ready: boolean;
  /** Called once after the reveal (or the reduced-motion fade) finishes. */
  onReady?: () => void;
  /** Custom build-in for the phone, replacing the built-in reveal. */
  reveal?: (phone: HTMLElement) => Promise<unknown> | void;
};

export function BridgeHeroPhone({
  children,
  ready,
  onReady,
  reveal,
}: BridgeHeroPhoneProps) {
  const phoneRef = useRef<HTMLDivElement>(null);
  const bodyRef = useRef<HTMLDivElement>(null);
  const screenRef = useRef<HTMLDivElement>(null);
  const revealRef = useRef<HTMLDivElement>(null);
  const outlineRef = useRef<SVGSVGElement>(null);
  const outlineRectRef = useRef<SVGRectElement>(null);
  const edgeRef = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState<number | null>(null);
  const onReadyRef = useRef(onReady);
  const revealCallbackRef = useRef(reveal);
  const startRef = useRef<() => void>(() => {});

  useEffect(() => {
    onReadyRef.current = onReady;
    revealCallbackRef.current = reveal;
  });

  useEffect(() => {
    const screen = screenRef.current;
    if (!screen) return;
    const update = () => setScale(screen.clientWidth / UI_WIDTH);
    update();
    const observer = new ResizeObserver(update);
    observer.observe(screen);
    return () => observer.disconnect();
  }, []);

  // Reveal builds in once the ring is ready, or after the 1200ms fallback.
  useEffect(() => {
    let cancelled = false;
    let started = false;
    let fallbackTimer = 0;
    let finishTimer = 0;
    const animations: Animation[] = [];
    const body = bodyRef.current;
    const revealElement = revealRef.current;
    const outline = outlineRef.current;
    const outlineRect = outlineRectRef.current;
    const edge = edgeRef.current;
    const screen = screenRef.current;

    const notify = () => {
      if (!cancelled) onReadyRef.current?.();
    };

    const start = () => {
      if (cancelled || started) return;
      started = true;
      window.clearTimeout(fallbackTimer);
      const reduced = window.matchMedia(
        "(prefers-reduced-motion: reduce)",
      ).matches;

      const customReveal = revealCallbackRef.current;
      if (customReveal && body) {
        body.style.opacity = "1";
        if (revealElement) revealElement.style.clipPath = "none";
        if (edge) edge.style.opacity = "0";
        if (outline) outline.style.opacity = "0";
        let result: Promise<unknown> | void;
        try {
          result = customReveal(body);
        } catch {
          notify();
          return;
        }
        Promise.resolve(result).then(notify, () => {
          if (!cancelled) body.style.opacity = "1";
          notify();
        });
        return;
      }

      if (reduced) {
        if (revealElement) revealElement.style.clipPath = "none";
        if (edge) edge.style.opacity = "0";
        if (outline) outline.style.opacity = "0";
        if (body) {
          animations.push(
            body.animate([{ opacity: 0.01 }, { opacity: 1 }], {
              duration: 200,
              easing: EASE,
              fill: "both",
            }),
          );
        }
        finishTimer = window.setTimeout(notify, 200);
        return;
      }

      if (body) {
        animations.push(
          body.animate([{ opacity: 0.01 }, { opacity: 1 }], {
            duration: 700,
            delay: 350,
            easing: EASE,
            fill: "both",
          }),
        );
      }

      if (outline && outlineRect) {
        const length = outlineRect.getTotalLength();
        outlineRect.style.strokeDasharray = `${length} ${length}`;
        outlineRect.style.strokeDashoffset = `${length}`;
        animations.push(
          outlineRect.animate(
            [{ strokeDashoffset: length }, { strokeDashoffset: 0 }],
            { duration: 700, easing: EASE, fill: "both" },
          ),
          outline.animate(
            [
              { opacity: 1, offset: 0 },
              { opacity: 1, offset: 0.75 },
              { opacity: 0, offset: 1 },
            ],
            { duration: 1200, easing: "linear", fill: "both" },
          ),
        );
      }

      if (revealElement) {
        animations.push(
          revealElement.animate(
            [{ clipPath: CLIP_HIDDEN }, { clipPath: CLIP_SHOWN }],
            { duration: 700, delay: 350, easing: EASE, fill: "both" },
          ),
        );
      }

      if (edge && screen) {
        const height = screen.clientHeight;
        animations.push(
          edge.animate(
            [
              { transform: "translateY(0px)" },
              { transform: `translateY(${height}px)` },
            ],
            { duration: 700, delay: 350, easing: EASE, fill: "both" },
          ),
          edge.animate(
            [
              { opacity: 0, offset: 0 },
              { opacity: 1, offset: 0.05 },
              { opacity: 1, offset: 0.85 },
              { opacity: 0, offset: 1 },
            ],
            {
              duration: 700,
              delay: 350,
              easing: "linear",
              fill: "both",
            },
          ),
        );
      }

      finishTimer = window.setTimeout(notify, 1200);
    };

    startRef.current = start;
    fallbackTimer = window.setTimeout(start, 1200);

    return () => {
      cancelled = true;
      window.clearTimeout(fallbackTimer);
      window.clearTimeout(finishTimer);
      animations.forEach((animation) => animation.cancel());
      startRef.current = () => {};
    };
  }, []);

  useEffect(() => {
    if (ready) startRef.current();
  }, [ready]);

  return (
    <div className="w-[clamp(200px,40cqh,256px)] shrink-0 text-start sm:w-[clamp(220px,40cqh,360px)]">
      <div
        ref={phoneRef}
        className="@container relative w-full [--phone-scale:0.60115] sm:[--phone-scale:0.84537]"
      >
        <div
          ref={bodyRef}
          className="relative"
          style={{ opacity: reveal ? 0 : 0.01 }}
        >
          {/* iPhone 17 Pro buttons: action + volume on the left, power and the
            flush Camera Control on the right. */}
          <div
            aria-hidden
            className={cn(
              SIDE_KEY,
              "top-[17%] -left-[0.6cqw] h-[5.5%] rounded-l-[0.6cqw]",
            )}
            style={sideKeyStyle}
          />
          <div
            aria-hidden
            className={cn(
              SIDE_KEY,
              "top-[25%] -left-[0.6cqw] h-[9%] rounded-l-[0.6cqw]",
            )}
            style={sideKeyStyle}
          />
          <div
            aria-hidden
            className={cn(
              SIDE_KEY,
              "top-[36%] -left-[0.6cqw] h-[9%] rounded-l-[0.6cqw]",
            )}
            style={sideKeyStyle}
          />
          <div
            aria-hidden
            className={cn(
              SIDE_KEY,
              "top-[27%] -right-[0.6cqw] h-[13%] rounded-r-[0.6cqw]",
            )}
            style={sideKeyStyle}
          />
          <div
            aria-hidden
            className="pointer-events-none absolute top-[56%] -right-[0.3cqw] h-[8%] w-[0.9cqw] rounded-r-[0.5cqw] shadow-[inset_0_0_0_1px_rgb(255_255_255/0.18)]"
            style={cameraControlStyle}
          />
          {/* Aluminium band, a hairline black border and an edge-to-edge screen:
            the thin, even bezels are what make it read as a current iPhone. */}
          <div
            className="relative aspect-[71.9/150] w-full rounded-[17cqw] p-[0.9cqw] shadow-[inset_0_0_0_1px_rgb(255_255_255/0.3),inset_0_1px_0_rgb(255_255_255/0.55),0_2px_6px_rgb(0_0_0/0.25),0_24px_48px_-16px_rgb(0_0_0/0.45),0_56px_110px_-28px_rgb(0_0_0/0.5)]"
            style={bandStyle}
          >
            <div className="size-full rounded-[16.1cqw] bg-black p-[1.9cqw] shadow-[inset_0_0_0_1px_rgb(255_255_255/0.08)]">
              <div
                ref={screenRef}
                className="bg-background relative h-full w-full overflow-hidden rounded-[14.4cqw]"
              >
                <div
                  ref={revealRef}
                  className="relative h-full w-full"
                  style={{ clipPath: CLIP_HIDDEN }}
                >
                  {/* The app is laid out at 402pt (iPhone 17 Pro) and scaled down to
                    the screen width, so every phone size shows the same layout. */}
                  <div
                    className="relative flex origin-top-left flex-col"
                    style={{
                      width: UI_WIDTH,
                      height: UI_HEIGHT,
                      transform: `scale(${scale ?? "var(--phone-scale)"})`,
                    }}
                  >
                    {/* Dynamic Island: 126 x 37pt, 11pt from the top. */}
                    <div
                      aria-hidden
                      className="pointer-events-none absolute top-[11px] left-1/2 z-20 flex h-[37px] w-[126px] -translate-x-1/2 items-center justify-end rounded-full bg-black pr-[14.5px]"
                    >
                      <span
                        className="relative size-[11px] rounded-full"
                        style={lensStyle}
                      >
                        <span className="bg-primary/60 absolute top-[2px] left-[2px] size-[1.5px] rounded-full" />
                      </span>
                    </div>
                    {/* Status bar content is centred in the two ears either side of
                      the island, level with its centre (y = 29.5pt). */}
                    <div
                      aria-hidden
                      className="text-foreground grid h-[59px] shrink-0 grid-cols-[1fr_126px_1fr] items-center text-[15px] leading-none font-semibold tabular-nums"
                    >
                      <span className="justify-self-center">9:41</span>
                      <span />
                      <span className="flex items-center gap-1.5 justify-self-center">
                        <Signal className="size-[18px]" strokeWidth={2.5} />
                        <Wifi className="size-[18px]" strokeWidth={2.5} />
                        <BatteryFull className="size-[22px]" strokeWidth={2} />
                      </span>
                    </div>
                    <div className="relative flex min-h-0 flex-1 flex-col overflow-hidden">
                      {children}
                    </div>
                    <div
                      aria-hidden
                      className="bg-foreground/35 pointer-events-none absolute bottom-[8px] left-1/2 z-20 h-[5px] w-[139px] -translate-x-1/2 rounded-full"
                    />
                  </div>
                </div>
                {/* Reveal edge line; it rides the clip edge from the top. */}
                <div
                  ref={edgeRef}
                  aria-hidden
                  className="bg-primary/50 pointer-events-none absolute inset-x-0 top-0 h-px opacity-0"
                />
              </div>
            </div>
          </div>
        </div>
        {/* Outline drawn over the phone as the build-in starts. */}
        <svg
          ref={outlineRef}
          aria-hidden
          viewBox="0 0 71.9 150"
          preserveAspectRatio="none"
          className="pointer-events-none absolute inset-0 h-full w-full overflow-visible"
          style={{ opacity: 0 }}
        >
          <rect
            ref={outlineRectRef}
            x="0"
            y="0"
            width="71.9"
            height="150"
            rx="12.223"
            ry="12.223"
            fill="none"
            stroke="var(--primary)"
            strokeOpacity={0.5}
            strokeWidth={0.35}
          />
        </svg>
      </div>
    </div>
  );
}
