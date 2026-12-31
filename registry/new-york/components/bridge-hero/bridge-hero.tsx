"use client";

import { type ReactNode, useEffect, useRef, useState } from "react";
import { Pause, Play } from "lucide-react";
import { cn } from "@/lib/utils";
import { BridgeHeroPhone } from "./bridge-hero-phone";
import type { BridgeHeroCoin, CoinScene } from "./bridge-hero-scene";

/** One coin in the ring. Brand colours are allowed here (chain brand palettes). */
export type { BridgeHeroCoin } from "./bridge-hero-scene";

export type BridgeHeroProps = {
  /** Headline inside the ring. */
  title: ReactNode;
  /** Heading level of the title. Use "h1" when this is the page's main headline. */
  titleAs?: "h1" | "h2" | "h3";
  /** Supporting text under the headline. */
  description?: ReactNode;
  /** Coins in the ring, clockwise from the top. Designed for 8 to 12; 10 looks best. */
  coins: BridgeHeroCoin[];
  /** App screen shown inside the phone (laid out at 402x865, scaled to fit). Omit for no phone. */
  children?: ReactNode;
  /** Called once the phone has finished building in, e.g. to start a scripted demo. */
  onPhoneReady?: () => void;
  /** Custom build-in for the phone. Called once the ring is ready with the phone element; resolve when it has finished. */
  reveal?: (phone: HTMLElement) => Promise<unknown> | void;
  /** Extra classes on the section; override the height here. */
  className?: string;
};

// Matches the canvas opacity transition.
const RING_FADE_MS = 500;

export default function BridgeHero({
  title,
  titleAs: Title = "h2",
  description,
  coins,
  children,
  onPhoneReady,
  reveal,
  className,
}: BridgeHeroProps) {
  const containerRef = useRef<HTMLElement>(null);
  const coinsRef = useRef(coins);
  const coinsKey = JSON.stringify(coins);
  const [ringReady, setRingReady] = useState(false);
  const [paused, setPaused] = useState(false);
  // Bumped to draw the ring again: the motion setting changed, or the GPU came back after a reset.
  const [build, setBuild] = useState(0);
  const pausedRef = useRef(false);
  // Two rings at once while a new one is being drawn, so Pause must reach both.
  const syncRunningRef = useRef(new Set<() => void>());
  // Takes down the ring on screen. It stays until its replacement has drawn.
  const retireRef = useRef<((fade: boolean) => void) | undefined>(undefined);

  useEffect(() => {
    coinsRef.current = coins;
  }, [coins]);

  useEffect(() => {
    pausedRef.current = paused;
    syncRunningRef.current.forEach((sync) => sync());
  }, [paused]);

  useEffect(() => {
    const currentCoins = coinsRef.current;
    const container = containerRef.current;
    if (!container) return;

    const rings = syncRunningRef.current;
    let previous = retireRef.current;
    retireRef.current = undefined;
    const intro = !previous;

    const createCanvas = () => {
      const canvas = document.createElement("canvas");
      // Drawn at 1% opacity while hidden so the GPU's first frame happens before the fade, not during it.
      canvas.className =
        "absolute inset-y-0 left-1/2 h-full w-[min(100%,128cqh)] -translate-x-1/2 opacity-[0.01] transition-opacity duration-500 ease-[cubic-bezier(0.23,1,0.32,1)] data-ready:opacity-100 motion-reduce:duration-200";
      // 128cqh covers the 119cqh ring plus room for the lean.
      canvas.setAttribute("role", "img");
      canvas.setAttribute(
        "aria-label",
        `Crypto coins circling: ${currentCoins.map((coin) => coin.name).join(", ")}`,
      );
      return canvas;
    };
    const canvas = createCanvas();
    container.prepend(canvas);

    let disposed = false;
    let cleanup: (() => void) | undefined;
    let activeCanvas = canvas;
    let ready = false;
    const motionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
    const reduced = motionQuery.matches;
    const rebuild = () => setBuild((count) => count + 1);
    motionQuery.addEventListener("change", rebuild);
    const swap = () => {
      previous?.(true);
      previous = undefined;
    };

    (async () => {
      // Lean only follows a real mouse: on touch, a finger scrolling past
      // would tilt the ring.
      const finePointer = window.matchMedia(
        "(hover: hover) and (pointer: fine)",
      ).matches;
      const supportsWorker =
        typeof Worker !== "undefined" &&
        "transferControlToOffscreen" in HTMLCanvasElement.prototype;

      const markReady = () => {
        if (disposed) return;
        ready = true;
        activeCanvas.dataset.ready = "";
        setRingReady(true);
        swap();
      };
      const onRestored = () => {
        if (disposed) return;
        delete activeCanvas.dataset.ready;
        rebuild();
      };
      // WebGL is optional; without it the copy and the phone still show.
      const giveUp = () => {
        if (disposed) return;
        disposed = true;
        cleanup?.();
        activeCanvas.remove();
        setRingReady(false);
        swap();
      };

      // Start logo decoding alongside the worker and three imports.
      const logoLoads = currentCoins.map((coin) => {
        if (!coin.logo)
          return Promise.resolve<CanvasImageSource | undefined>(undefined);
        const image = new Image();
        image.crossOrigin = "anonymous";
        image.decoding = "async";
        image.src = coin.logo;
        return image.decode().then(
          () => image,
          () => undefined,
        );
      });
      let controls: CoinScene | undefined;
      let wired = false;
      let fallbackStarted = false;
      let worker: Worker | undefined;
      let visible = true;
      let hidden = document.hidden;
      const syncRunning = () =>
        controls?.setRunning(visible && !hidden && !pausedRef.current);
      const getCanvasSize = () => ({
        width: activeCanvas.clientWidth,
        height: activeCanvas.clientHeight,
      });

      const startMain = async (mainCanvas: HTMLCanvasElement) => {
        const [{ createCoinScene }, three] = await Promise.all([
          import("./bridge-hero-scene"),
          import("./bridge-hero-three"),
        ]);
        if (disposed) return;
        const scene = await createCoinScene({
          canvas: mainCanvas,
          three,
          coins: currentCoins,
          logos: logoLoads,
          createCanvas: (w, h) =>
            Object.assign(document.createElement("canvas"), {
              width: w,
              height: h,
            }),
          reduced,
          size: {
            ...getCanvasSize(),
            pixelRatio: window.devicePixelRatio || 1,
          },
          onReady: markReady,
          intro,
          onRestored,
          onError: giveUp,
          isCancelled: () => disposed,
        });
        if (!scene) {
          giveUp();
          return;
        }
        if (disposed) {
          scene.dispose();
          return;
        }
        controls = scene;
      };

      const wire = () => {
        if (!controls || disposed) return;
        const resize = () =>
          controls?.resize(
            getCanvasSize().width,
            getCanvasSize().height,
            window.devicePixelRatio || 1,
          );
        // The tab may have been hidden or shown while the scene was building.
        hidden = document.hidden;
        rings.add(syncRunning);
        syncRunning();
        resize();
        if (wired) return;
        wired = true;
        const onPointerMove = (event: PointerEvent) => {
          const rect = container.getBoundingClientRect();
          controls?.setLean(
            ((event.clientX - rect.left) / rect.width) * 2 - 1,
            ((event.clientY - rect.top) / rect.height) * 2 - 1,
          );
        };
        const onPointerLeave = () => controls?.setLean(0, 0);
        const onVisibility = () => {
          hidden = document.hidden;
          syncRunning();
        };
        const observer = new IntersectionObserver(([entry]) => {
          visible = entry.isIntersecting;
          syncRunning();
        });
        observer.observe(container);
        document.addEventListener("visibilitychange", onVisibility);
        if (!reduced && finePointer) {
          container.addEventListener("pointermove", onPointerMove);
          container.addEventListener("pointerleave", onPointerLeave);
        }
        const resizeObserver = new ResizeObserver(resize);
        resizeObserver.observe(container);
        cleanup = () => {
          rings.delete(syncRunning);
          observer.disconnect();
          resizeObserver.disconnect();
          document.removeEventListener("visibilitychange", onVisibility);
          container.removeEventListener("pointermove", onPointerMove);
          container.removeEventListener("pointerleave", onPointerLeave);
          controls?.dispose();
          controls = undefined;
        };
      };

      const fallback = async () => {
        if (disposed || fallbackStarted) return;
        fallbackStarted = true;
        controls = undefined;
        worker?.terminate();
        activeCanvas.remove();
        activeCanvas = createCanvas();
        container.prepend(activeCanvas);
        try {
          await startMain(activeCanvas);
          wire();
        } catch {
          giveUp();
        }
      };

      if (supportsWorker) {
        try {
          worker = new Worker(
            new URL("./bridge-hero-worker.ts", import.meta.url),
            { type: "module" },
          );
          const offscreen = activeCanvas.transferControlToOffscreen();
          worker.onmessage = (event: MessageEvent<{ type: string }>) => {
            if (event.data.type === "ready") markReady();
            else if (event.data.type === "error") void fallback();
            else if (event.data.type === "restored") onRestored();
          };
          worker.onerror = () => void fallback();
          worker.onmessageerror = () => void fallback();
          worker.postMessage(
            {
              type: "init",
              canvas: offscreen,
              ...getCanvasSize(),
              pixelRatio: window.devicePixelRatio || 1,
              reduced,
              intro,
              coins: currentCoins,
            },
            [offscreen],
          );
          void Promise.all(
            logoLoads.map(async (load, index) => {
              const image = await load;
              if (disposed || !worker || fallbackStarted) return;
              try {
                // Rasterizing through a canvas keeps viewBox-only SVG logos visible.
                const raster = new OffscreenCanvas(512, 512);
                const context = raster.getContext("2d");
                if (!context || !image) throw new Error("logo rasterization");
                context.imageSmoothingQuality = "high";
                context.drawImage(image, 0, 0, 512, 512);
                const bitmap = raster.transferToImageBitmap();
                worker.postMessage(
                  { type: "logo", index, bitmap },
                  bitmap ? [bitmap] : [],
                );
              } catch {
                if (!disposed && worker && !fallbackStarted)
                  worker.postMessage({ type: "logo", index });
              }
            }),
          );
          controls = {
            resize: (width, height, pixelRatio) =>
              worker?.postMessage({
                type: "resize",
                width,
                height,
                pixelRatio,
              }),
            setRunning: (running) =>
              worker?.postMessage({ type: "running", running }),
            setLean: (nx, ny) => worker?.postMessage({ type: "lean", nx, ny }),
            dispose: () => worker?.terminate(),
          };
          wire();
        } catch {
          void fallback();
        }
      } else {
        try {
          await startMain(activeCanvas);
          wire();
        } catch {
          giveUp();
        }
      }
    })();

    return () => {
      motionQuery.removeEventListener("change", rebuild);
      const dispose = () => {
        disposed = true;
        cleanup?.();
        activeCanvas.remove();
      };
      if (!ready) {
        dispose();
        retireRef.current = previous;
        return;
      }
      retireRef.current = (fade) => {
        if (!fade) {
          dispose();
          return;
        }
        delete activeCanvas.dataset.ready;
        window.setTimeout(dispose, RING_FADE_MS);
      };
    };
  }, [coinsKey, build]);

  // On unmount there is no replacement to wait for.
  useEffect(
    () => () => {
      retireRef.current?.(false);
      retireRef.current = undefined;
    },
    [],
  );

  return (
    <section
      ref={containerRef}
      className={cn(
        "@container/bridge-hero [container-type:size] relative h-[max(600px,min(1000px,200vw,100svh))] w-full overflow-hidden sm:h-[max(600px,min(1000px,150vw,100svh))]",
        className,
      )}
    >
      {/* Lets the browser fetch the logos from the HTML, before this component's JS has run. */}
      {coins.map((coin, index) =>
        coin.logo ? (
          <link
            key={index}
            rel="preload"
            as="image"
            href={coin.logo}
            crossOrigin="anonymous"
          />
        ) : null,
      )}
      {/* The copy sits at a percentage of the section height, clearing the
          top coins after the 12px ring lift. */}
      <div className="absolute inset-x-0 top-0 flex flex-col items-center px-6 pt-[110px] text-center sm:top-[27%] sm:pt-0 lg:top-[30%]">
        <div className="relative isolate flex w-full max-w-[40rem] flex-col items-center gap-3 sm:gap-4">
          {/* Tints the coins that gather behind the copy so it stays readable, and fades out before the ring. No blur: it would redraw on every frame of the ring. */}
          <div
            aria-hidden
            className="bg-background/80 absolute -inset-y-14 left-1/2 -z-10 w-[calc(100%_+_6rem)] -translate-x-1/2 [mask-image:linear-gradient(to_right,transparent,black_14%,black_86%,transparent),linear-gradient(to_bottom,transparent,black_20%,black_80%,transparent)] [mask-composite:intersect]"
          />
          {/* The lg sizes follow the screen height because the hero and its ring do, so short laptop screens keep the copy inside the ring. */}
          <Title className="text-foreground text-[1.625rem] leading-[1.04] font-bold tracking-[-0.035em] text-balance transition-[opacity,translate] duration-500 ease-[cubic-bezier(0.23,1,0.32,1)] sm:text-[2.5rem] lg:text-[clamp(2.25rem,6cqh,3.35rem)] starting:translate-y-3 starting:opacity-[0.01] motion-reduce:starting:translate-y-0">
            {title}
          </Title>
          {description ? (
            <p className="text-foreground/80 max-w-[17rem] text-[12.5px] leading-relaxed text-pretty transition-[opacity,translate] delay-[80ms] duration-500 ease-[cubic-bezier(0.23,1,0.32,1)] sm:max-w-[23rem] sm:text-sm lg:max-w-[min(36rem,64cqh)] lg:text-[clamp(14px,1.95cqh,17.5px)] starting:translate-y-3 starting:opacity-[0.01] motion-reduce:starting:translate-y-0">
              {description}
            </p>
          ) : null}
        </div>
        {children ? (
          <div className="mt-10 flex justify-center sm:mt-12 lg:mt-[min(3rem,4cqh)]">
            <BridgeHeroPhone
              ready={ringReady}
              onReady={onPhoneReady}
              reveal={reveal}
            >
              {children}
            </BridgeHeroPhone>
          </div>
        ) : null}
      </div>
      {/* Dissolves the ring and the phone into the page at the section's foot. */}
      <div
        aria-hidden
        className="from-background via-background/70 pointer-events-none absolute inset-x-0 bottom-0 h-[26%] bg-linear-to-t from-15% to-transparent lg:h-[22%]"
      />
      {ringReady ? (
        <button
          type="button"
          aria-label={paused ? "Play coin animation" : "Pause coin animation"}
          onClick={() => setPaused((value) => !value)}
          className="bg-muted/80 text-muted-foreground hover:text-foreground focus-visible:ring-ring absolute right-4 bottom-4 z-10 flex size-10 touch-manipulation items-center justify-center rounded-full transition-[color,opacity,scale] duration-150 ease-out outline-none focus-visible:ring-2 active:scale-[0.97] motion-reduce:hidden sm:right-6 sm:bottom-6 starting:opacity-0"
        >
          {paused ? (
            <Play aria-hidden className="size-4" />
          ) : (
            <Pause aria-hidden className="size-4" />
          )}
        </button>
      ) : null}
    </section>
  );
}
