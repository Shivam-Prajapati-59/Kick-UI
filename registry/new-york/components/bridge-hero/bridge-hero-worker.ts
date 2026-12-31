import {
  createCoinScene,
  type BridgeHeroCoin,
  type CoinScene,
} from "./bridge-hero-scene";
import * as three from "./bridge-hero-three";

// The worker features used here, typed by hand: the shadcn CLI strips a leading
// `/// <reference lib="webworker" />`, so the worker lib types are not available.
const scope = self as unknown as {
  requestAnimationFrame: (callback: FrameRequestCallback) => number;
  cancelAnimationFrame: (id: number) => void;
  postMessage: (message: { type: "ready" | "error" | "restored" }) => void;
  onmessage: (event: MessageEvent<MainMessage>) => void;
};

// Some browsers have no rAF in workers; fall back to ~60fps timers.
if (typeof scope.requestAnimationFrame !== "function") {
  scope.requestAnimationFrame = (callback) =>
    setTimeout(() => callback(performance.now()), 16) as unknown as number;
  scope.cancelAnimationFrame = (id) => clearTimeout(id);
}

type MainMessage =
  | {
      type: "init";
      canvas: OffscreenCanvas;
      width: number;
      height: number;
      pixelRatio: number;
      reduced: boolean;
      intro: boolean;
      coins: BridgeHeroCoin[];
    }
  | { type: "logo"; index: number; bitmap?: ImageBitmap }
  | { type: "resize"; width: number; height: number; pixelRatio: number }
  | { type: "running"; running: boolean }
  | { type: "lean"; nx: number; ny: number };

let scene: CoinScene | undefined;
// Latest control messages that arrived while the scene was still building.
let pendingResize:
  { width: number; height: number; pixelRatio: number } | undefined;
let pendingRunning: boolean | undefined;
let pendingLean: { nx: number; ny: number } | undefined;
let logoResolvers: ((bitmap: ImageBitmap | undefined) => void)[] = [];

scope.onmessage = (event: MessageEvent<MainMessage>) => {
  const message = event.data;
  if (message.type === "init") {
    logoResolvers = message.coins.map(() => (bitmap) => bitmap?.close());
    const logos = message.coins.map((coin, index) => {
      if (!coin.logo) return Promise.resolve(undefined);
      return new Promise<ImageBitmap | undefined>((resolve) => {
        logoResolvers[index] = resolve;
      });
    });
    void createCoinScene({
      canvas: message.canvas,
      three,
      coins: message.coins,
      logos,
      createCanvas: (w, h) => new OffscreenCanvas(w, h),
      reduced: message.reduced,
      size: {
        width: message.width,
        height: message.height,
        pixelRatio: message.pixelRatio,
      },
      onReady: () => scope.postMessage({ type: "ready" }),
      intro: message.intro,
      onRestored: () => scope.postMessage({ type: "restored" }),
      onError: () => scope.postMessage({ type: "error" }),
      isCancelled: () => false,
    }).then(
      (created) => {
        if (!created) {
          scope.postMessage({ type: "error" });
          return;
        }
        scene = created;
        if (pendingResize)
          scene.resize(
            pendingResize.width,
            pendingResize.height,
            pendingResize.pixelRatio,
          );
        if (pendingRunning !== undefined) scene.setRunning(pendingRunning);
        if (pendingLean) scene.setLean(pendingLean.nx, pendingLean.ny);
      },
      () => scope.postMessage({ type: "error" }),
    );
    return;
  }
  if (message.type === "logo") {
    logoResolvers[message.index]?.(message.bitmap);
    logoResolvers[message.index] = (bitmap) => bitmap?.close();
    return;
  }
  if (!scene) {
    if (message.type === "resize")
      pendingResize = {
        width: message.width,
        height: message.height,
        pixelRatio: message.pixelRatio,
      };
    else if (message.type === "running") pendingRunning = message.running;
    else pendingLean = { nx: message.nx, ny: message.ny };
    return;
  }
  if (message.type === "resize")
    scene.resize(message.width, message.height, message.pixelRatio);
  else if (message.type === "running") scene.setRunning(message.running);
  else scene.setLean(message.nx, message.ny);
};
