#!/usr/bin/env node

/**
 * Capture a short looping WebM + MP4 and a poster WebP of each catalog
 * preview from /preview/<slug> in headless Chrome, per theme (light and dark).
 * File names carry a content hash, so caches refresh when a capture changes,
 * and preview-videos.ts records the generated file names for each slug.
 *
 * Run: bun run previews:capture [slug...]
 *      bun run previews:capture --debug <slug...>
 * Debug mode loads and measures each slug (light only) like a real capture,
 * then saves one clip screenshot with an fx/fy grid and the pointer actions
 * drawn on it to .preview-debug/<slug>.png. Nothing is recorded or published.
 * A slug publishes only when both themes succeed; failed slugs keep their
 * current files and entries, and the run exits 1.
 * A partial run (slug arguments) updates only those entries and keeps the
 * others; a full run rewrites the file, dropping entries that are gone.
 * Captures are configured in scripts/lib/preview-captures/*.mjs (entry shape
 * documented in trial.mjs).
 * Env: BASE_URL, PREVIEW_WAIT_MS, PREVIEW_TIMEOUT_MS, PREVIEW_CONCURRENCY
 * (parallel tabs, default 3), BROWSER_PATH, FFMPEG_PATH,
 * CAPTURE_MODE (`virtual` default, or `screencast` fallback).
 */

import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawn, spawnSync } from "node:child_process";
import { pathToFileURL } from "node:url";
import sharp from "sharp";
import { root } from "./lib/docs.mjs";
import cards from "./lib/preview-captures/cards.mjs";
import misc from "./lib/preview-captures/misc.mjs";
import trial from "./lib/preview-captures/trial.mjs";
import web3 from "./lib/preview-captures/web3.mjs";

const VIRTUAL_CLOCK_SOURCE = fs.readFileSync(
  path.join(root, "scripts", "lib", "virtual-clock.js"),
  "utf8",
);

const DEBUG = process.argv.includes("--debug");
const args = [
  ...new Set(process.argv.slice(2).filter((arg) => arg !== "--debug")),
];
const baseUrl = (process.env.BASE_URL ?? "http://localhost:3000").replace(
  /\/+$/,
  "",
);
const waitMs = Number(process.env.PREVIEW_WAIT_MS ?? 3000);
const timeoutOverride = process.env.PREVIEW_TIMEOUT_MS;
// Default: 2 min per round of parallel slug-theme jobs (scaled for tab
// contention) plus 1 min of setup; set once jobs are known.
let hardTimeoutMs =
  timeoutOverride != null ? Number(timeoutOverride) : Number.NaN;
const CAPTURE_MODE = process.env.CAPTURE_MODE ?? "virtual";

const VIEWPORT_WIDTH = 1000;
const VIEWPORT_HEIGHT = 750;
const CAPTURE_WIDTH = 1600;
const CAPTURE_HEIGHT = 1200;
const OUTPUT_WIDTH = 800;
const OUTPUT_HEIGHT = 600;
const THEMES = ["light", "dark"];
const DEFAULT_DURATION_MS = 4000;
const DEFAULT_POSTER_AT_MS = 2500;
const FPS = 60;
// The page renders at 2x; each screenshot crops a 4:3 clip around the widget.
const DEVICE_SCALE = 2;
const DEFAULT_CLIP_PADDING = 0.06;
// Docs-only controls that never belong in a capture: the demo state switcher
// (Ready / Loading / Failed) and the Next.js dev indicator.
// Output-time gap between typed characters, slow enough to read.
const TYPE_STEP_MS = 90;
const HIDE_CSS =
  '[aria-label="Preview state"],nextjs-portal{display:none!important}' +
  "html,body{scrollbar-width:none!important}::-webkit-scrollbar{display:none!important}" +
  // A blinking caret reads as flicker in a looping clip.
  "input,textarea,[contenteditable]{caret-color:transparent!important}";
// Card-stack fans out ~600ms after mount; measure after it settles.
const MEASURE_WAIT_MS = 1500;

const CAPTURES = mergeCaptures({ trial, web3, cards, misc });
const concurrency = Number(process.env.PREVIEW_CONCURRENCY ?? 3);

/** Merge the batch config files, refusing a slug defined twice. */
function mergeCaptures(batches) {
  const merged = {};
  for (const [batch, entries] of Object.entries(batches)) {
    for (const [slug, capture] of Object.entries(entries)) {
      if (slug in merged) {
        throw new Error(
          `Preview capture "${slug}" is defined twice (${batch}.mjs)`,
        );
      }
      merged[slug] = capture;
    }
  }
  return merged;
}

let browser;
let tempDir;
let hardTimer;
let cleaning;
// Set by the timeout and signal handlers; nothing is published after it.
let cancelled = false;
let ffmpeg;
let ffprobe;

function delay(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function validateConfig() {
  if (!baseUrl.startsWith("http://") && !baseUrl.startsWith("https://")) {
    throw new Error(`BASE_URL must be an http(s) URL, got: ${baseUrl}`);
  }
  if (!Number.isFinite(waitMs) || waitMs < 0) {
    throw new Error(
      `PREVIEW_WAIT_MS must be a non-negative number, got: ${process.env.PREVIEW_WAIT_MS}`,
    );
  }
  if (
    timeoutOverride != null &&
    (!Number.isFinite(hardTimeoutMs) || hardTimeoutMs <= 0)
  ) {
    throw new Error(
      `PREVIEW_TIMEOUT_MS must be a positive number, got: ${process.env.PREVIEW_TIMEOUT_MS}`,
    );
  }
  if (!Number.isInteger(concurrency) || concurrency < 1) {
    throw new Error(
      `PREVIEW_CONCURRENCY must be a positive integer, got: ${process.env.PREVIEW_CONCURRENCY}`,
    );
  }
  if (CAPTURE_MODE !== "virtual" && CAPTURE_MODE !== "screencast") {
    throw new Error(
      `CAPTURE_MODE must be "virtual" or "screencast", got: ${CAPTURE_MODE}`,
    );
  }
}

function frameCountFor(durationMs) {
  return Math.round((durationMs / 1000) * FPS);
}

/** Slugs to capture in this run, with defaults resolved. */
function collectJobs() {
  const known = Object.keys(CAPTURES);
  for (const slug of known) {
    if (!/^[a-z0-9-]+$/.test(slug)) {
      throw new Error(`Invalid preview slug: ${JSON.stringify(slug)}`);
    }
  }
  const slugs = args.length === 0 ? known : args;
  return slugs.map((slug) => {
    const configured = CAPTURES[slug];
    if (!configured) {
      throw new Error(
        `No preview capture configured for "${slug}". Available slugs: ${known.join(", ") || "(none)"}`,
      );
    }
    const capture = { ...configured };
    capture.durationMs = capture.durationMs ?? DEFAULT_DURATION_MS;
    capture.posterAtMs = capture.posterAtMs ?? DEFAULT_POSTER_AT_MS;
    capture.waitMs = capture.waitMs ?? waitMs;
    if (!Number.isFinite(capture.durationMs) || capture.durationMs <= 0) {
      throw new Error(
        `Invalid durationMs for "${slug}": ${capture.durationMs}`,
      );
    }
    if (
      !Number.isFinite(capture.posterAtMs) ||
      capture.posterAtMs < 0 ||
      capture.posterAtMs > capture.durationMs
    ) {
      throw new Error(
        `Invalid posterAtMs for "${slug}": ${capture.posterAtMs}`,
      );
    }
    if (!Number.isFinite(capture.waitMs) || capture.waitMs < 0) {
      throw new Error(`Invalid waitMs for "${slug}": ${capture.waitMs}`);
    }
    capture.clipPadding = capture.clipPadding ?? DEFAULT_CLIP_PADDING;
    if (!Number.isFinite(capture.clipPadding) || capture.clipPadding < 0) {
      throw new Error(
        `Invalid clipPadding for "${slug}": ${capture.clipPadding}`,
      );
    }
    capture.viewport = capture.viewport ?? {
      width: VIEWPORT_WIDTH,
      height: VIEWPORT_HEIGHT,
    };
    if (
      !Number.isFinite(capture.viewport.width) ||
      !Number.isFinite(capture.viewport.height) ||
      capture.viewport.width < 320 ||
      capture.viewport.height < 240
    ) {
      throw new Error(
        `Invalid viewport for "${slug}": ${JSON.stringify(capture.viewport)}`,
      );
    }
    if (
      capture.measureSelector != null &&
      (typeof capture.measureSelector !== "string" ||
        !capture.measureSelector.trim())
    ) {
      throw new Error(
        `Invalid measureSelector for "${slug}": ${JSON.stringify(capture.measureSelector)}`,
      );
    }
    if (capture.css != null && typeof capture.css !== "string") {
      throw new Error(
        `Invalid css for "${slug}": ${JSON.stringify(capture.css)}`,
      );
    }
    capture.speed = capture.speed ?? 1;
    if (!Number.isFinite(capture.speed) || capture.speed <= 0) {
      throw new Error(`Invalid speed for "${slug}": ${capture.speed}`);
    }
    capture.setupWaitMs = capture.setupWaitMs ?? 800;
    if (!Number.isFinite(capture.setupWaitMs) || capture.setupWaitMs < 0) {
      throw new Error(
        `Invalid setupWaitMs for "${slug}": ${capture.setupWaitMs}`,
      );
    }
    for (const step of capture.setup ?? []) {
      const at =
        typeof step.selector === "string" ||
        (Number.isFinite(step.x) && Number.isFinite(step.y)) ||
        (Number.isFinite(step.fx) && Number.isFinite(step.fy));
      if (!at || !["move", "click"].includes(step.type ?? "click")) {
        throw new Error(
          `Invalid setup step for "${slug}": ${JSON.stringify(step)}`,
        );
      }
    }
    for (const action of capture.actions ?? []) {
      if (action.path != null) {
        const ok =
          Array.isArray(action.path) &&
          action.path.length >= 2 &&
          action.path.every(
            (point) =>
              Array.isArray(point) &&
              point.length === 2 &&
              point.every(Number.isFinite),
          ) &&
          Number.isFinite(action.atMs) &&
          action.atMs >= 0 &&
          Number.isFinite(action.durationMs) &&
          action.durationMs > 0 &&
          ["inOut", "linear", undefined].includes(action.ease);
        if (!ok) {
          throw new Error(
            `Invalid path action for "${slug}": ${JSON.stringify(action)}`,
          );
        }
        continue;
      }
      if (action.text != null) {
        const ok =
          typeof action.text === "string" &&
          action.text.length > 0 &&
          Number.isFinite(action.atMs) &&
          action.atMs >= 0 &&
          Object.keys(action).every((key) => key === "atMs" || key === "text");
        if (!ok) {
          throw new Error(
            `Invalid text action for "${slug}": ${JSON.stringify(action)}`,
          );
        }
        continue;
      }
      const absolute = Number.isFinite(action.x) && Number.isFinite(action.y);
      const relative = Number.isFinite(action.fx) && Number.isFinite(action.fy);
      const wheel =
        action.wheel != null && Number.isFinite(action.wheel.deltaY);
      const type = action.type ?? "move";
      const valid =
        Number.isFinite(action.atMs) &&
        action.atMs >= 0 &&
        ["move", "down", "up", "click"].includes(type) &&
        (action.leave === true || wheel || absolute || relative) &&
        !(action.leave === true && (wheel || action.type));
      if (!valid) {
        throw new Error(
          `Invalid action for "${slug}": ${JSON.stringify(action)}`,
        );
      }
    }
    return { slug, capture };
  });
}

async function assertServer() {
  try {
    const response = await fetch(baseUrl, {
      signal: AbortSignal.timeout(5000),
    });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
  } catch (error) {
    throw new Error(
      `Cannot reach ${baseUrl} (${error.message}). Start the docs site with \`bun dev\` or set BASE_URL.`,
    );
  }
}

/** Locate a Chromium-based browser, honouring BROWSER_PATH. */
function findBrowser() {
  if (process.env.BROWSER_PATH) {
    if (!fs.existsSync(process.env.BROWSER_PATH)) {
      throw new Error(
        `BROWSER_PATH does not exist: ${process.env.BROWSER_PATH}`,
      );
    }
    return process.env.BROWSER_PATH;
  }

  const {
    PROGRAMFILES,
    "PROGRAMFILES(X86)": PROGRAMFILES_X86,
    LOCALAPPDATA,
  } = process.env;
  const candidates = [
    PROGRAMFILES &&
      path.join(PROGRAMFILES, "Google/Chrome/Application/chrome.exe"),
    PROGRAMFILES_X86 &&
      path.join(PROGRAMFILES_X86, "Google/Chrome/Application/chrome.exe"),
    LOCALAPPDATA &&
      path.join(LOCALAPPDATA, "Google/Chrome/Application/chrome.exe"),
    PROGRAMFILES_X86 &&
      path.join(PROGRAMFILES_X86, "Microsoft/Edge/Application/msedge.exe"),
    PROGRAMFILES &&
      path.join(PROGRAMFILES, "Microsoft/Edge/Application/msedge.exe"),
    LOCALAPPDATA &&
      path.join(LOCALAPPDATA, "Microsoft/Edge/Application/msedge.exe"),
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
    "/Applications/Chromium.app/Contents/MacOS/Chromium",
    "/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge",
  ].filter(Boolean);

  for (const name of [
    "google-chrome",
    "google-chrome-stable",
    "chromium",
    "chromium-browser",
    "microsoft-edge",
  ]) {
    for (const dir of (process.env.PATH ?? "").split(path.delimiter)) {
      candidates.push(path.join(dir, name), path.join(dir, `${name}.exe`));
    }
  }

  const found = candidates.find((candidate) => fs.existsSync(candidate));
  if (!found) {
    throw new Error(
      "No Chrome, Edge or Chromium found. Set BROWSER_PATH to a Chromium-based browser.",
    );
  }
  return found;
}

/** Locate a working ffmpeg, honouring FFMPEG_PATH then the WinGet link then PATH. */
function findFfmpeg() {
  const candidates = [];
  if (process.env.FFMPEG_PATH) {
    const configured = process.env.FFMPEG_PATH;
    if (!fs.existsSync(configured)) {
      throw new Error(`FFMPEG_PATH does not exist: ${configured}`);
    }
    candidates.push(configured);
  }
  if (process.platform === "win32" && process.env.LOCALAPPDATA) {
    candidates.push(
      path.join(
        process.env.LOCALAPPDATA,
        "Microsoft",
        "WinGet",
        "Links",
        "ffmpeg.exe",
      ),
    );
  }
  const binary = process.platform === "win32" ? "ffmpeg.exe" : "ffmpeg";
  for (const dir of (process.env.PATH ?? "").split(path.delimiter)) {
    if (dir) candidates.push(path.join(dir, binary));
  }
  for (const candidate of candidates) {
    if (!fs.existsSync(candidate)) continue;
    const probe = spawnSync(candidate, ["-version"], {
      stdio: "ignore",
      windowsHide: true,
    });
    if (probe.status === 0) return candidate;
  }
  throw new Error(
    "No working ffmpeg found. Install ffmpeg or set FFMPEG_PATH to the executable.",
  );
}

/** Locate ffprobe beside ffmpeg (WinGet links share one folder) or on PATH. */
function findFfprobe(ffmpegPath) {
  const binary = process.platform === "win32" ? "ffprobe.exe" : "ffprobe";
  const candidates = [path.join(path.dirname(ffmpegPath), binary)];
  if (process.platform === "win32" && process.env.LOCALAPPDATA) {
    candidates.push(
      path.join(
        process.env.LOCALAPPDATA,
        "Microsoft",
        "WinGet",
        "Links",
        binary,
      ),
    );
  }
  for (const dir of (process.env.PATH ?? "").split(path.delimiter)) {
    if (dir) candidates.push(path.join(dir, binary));
  }
  for (const candidate of candidates) {
    if (!fs.existsSync(candidate)) continue;
    const probe = spawnSync(candidate, ["-version"], {
      stdio: "ignore",
      windowsHide: true,
    });
    if (probe.status === 0) return candidate;
  }
  throw new Error(
    "No working ffprobe found beside ffmpeg or on PATH. Install ffmpeg (with ffprobe).",
  );
}

/** Launch headless Chromium and return its DevTools port. */
async function startBrowser(profileDir) {
  const executable = findBrowser();
  fs.mkdirSync(profileDir, { recursive: true });
  browser = spawn(
    executable,
    [
      "--headless=new",
      "--remote-debugging-port=0",
      `--user-data-dir=${profileDir}`,
      "--no-first-run",
      "--no-default-browser-check",
      "--enable-unsafe-swiftshader",
      // Parallel tabs are background tabs; keep their timers and rendering
      // running at full speed during the real-time waits.
      "--disable-background-timer-throttling",
      "--disable-renderer-backgrounding",
      "--disable-backgrounding-occluded-windows",
      // Real GPU (ANGLE D3D11) so WebGL demos render like a normal browser;
      // PREVIEW_GPU=0 turns it off.
      ...(process.platform === "win32" && process.env.PREVIEW_GPU !== "0"
        ? [
            "--use-angle=d3d11",
            "--enable-gpu",
            "--ignore-gpu-blocklist",
            "--enable-gpu-rasterization",
          ]
        : []),
    ],
    { stdio: "ignore", detached: process.platform !== "win32" },
  );

  let spawnFailed = false;
  const spawnError = new Promise((_, reject) => {
    browser.once("error", (error) => {
      spawnFailed = true;
      reject(
        new Error(`Failed to launch browser ${executable}: ${error.message}`),
      );
    });
  });
  spawnError.catch(() => {});

  const portFile = path.join(profileDir, "DevToolsActivePort");
  const ready = (async () => {
    const deadline = Date.now() + 30000;
    let port;
    while (Date.now() < deadline && !spawnFailed) {
      if (browser.exitCode !== null) {
        throw new Error(
          `Browser exited during startup (exit ${browser.exitCode}): ${executable}`,
        );
      }
      if (fs.existsSync(portFile)) {
        port = Number(fs.readFileSync(portFile, "utf8").split(/\r?\n/)[0]);
        if (port > 0) break;
      }
      await delay(100);
    }
    if (!port) {
      throw new Error(
        `Timed out waiting for browser DevTools port: ${executable}`,
      );
    }

    const version = await fetch(`http://127.0.0.1:${port}/json/version`, {
      signal: AbortSignal.timeout(15000),
    });
    if (!version.ok) {
      throw new Error(
        `Browser DevTools did not respond: HTTP ${version.status}`,
      );
    }
    return port;
  })();
  ready.catch(() => {});
  return Promise.race([ready, spawnError]);
}

/** Minimal CDP client over one page target's websocket. */
class Cdp {
  static async connect(url) {
    const cdp = new Cdp();
    cdp.ws = new WebSocket(url);
    cdp.ws.addEventListener("message", (event) => cdp.receive(event.data));
    cdp.ws.addEventListener("close", () =>
      cdp.rejectAll(new Error("CDP connection closed")),
    );
    cdp.ws.addEventListener("error", () =>
      cdp.rejectAll(new Error("CDP connection error")),
    );
    await new Promise((resolve, reject) => {
      const timer = setTimeout(
        () => reject(new Error(`CDP connection timed out: ${url}`)),
        15000,
      );
      cdp.ws.addEventListener(
        "open",
        () => {
          clearTimeout(timer);
          resolve();
        },
        { once: true },
      );
      cdp.ws.addEventListener(
        "error",
        () => {
          clearTimeout(timer);
          reject(new Error(`CDP connection failed: ${url}`));
        },
        { once: true },
      );
    });
    return cdp;
  }

  constructor() {
    this.nextId = 1;
    this.pending = new Map();
    this.listeners = new Set();
  }

  on(listener) {
    this.listeners.add(listener);
  }

  off(listener) {
    this.listeners.delete(listener);
  }

  receive(raw) {
    const message = JSON.parse(raw);
    if (!message.id) {
      for (const listener of this.listeners) listener(message);
      return;
    }
    const pending = this.pending.get(message.id);
    if (!pending) return;
    this.pending.delete(message.id);
    clearTimeout(pending.timer);
    if (message.error) {
      pending.reject(
        new Error(`${message.error.message} (${message.error.code})`),
      );
    } else {
      pending.resolve(message.result);
    }
  }

  rejectAll(error) {
    for (const pending of this.pending.values()) {
      clearTimeout(pending.timer);
      pending.reject(error);
    }
    this.pending.clear();
  }

  send(method, params = {}, timeout = 30000) {
    if (this.ws.readyState !== WebSocket.OPEN) {
      return Promise.reject(new Error(`CDP socket not open (${method})`));
    }
    const id = this.nextId++;
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        this.pending.delete(id);
        reject(new Error(`CDP command timed out: ${method}`));
      }, timeout);
      this.pending.set(id, { resolve, reject, timer });
      try {
        this.ws.send(JSON.stringify({ id, method, params }));
      } catch (error) {
        clearTimeout(timer);
        this.pending.delete(id);
        reject(error);
      }
    });
  }

  close() {
    this.ws.close();
  }
}

/** Evaluate an expression in the page and return its value. */
async function evaluate(cdp, expression) {
  const { result, exceptionDetails } = await cdp.send("Runtime.evaluate", {
    expression,
    returnByValue: true,
    awaitPromise: true,
  });
  if (exceptionDetails) {
    throw new Error(
      exceptionDetails.exception?.description ?? exceptionDetails.text,
    );
  }
  return result.value;
}

/** Wait for the page's load event while running a navigation or reload. */
async function withLoadEvent(cdp, timeoutMs, action) {
  let listener;
  const loaded = new Promise((resolve) => {
    listener = (message) => {
      if (message.method !== "Page.loadEventFired") return;
      cdp.off(listener);
      resolve();
    };
    cdp.on(listener);
  });
  try {
    const result = await action();
    let timer;
    await Promise.race([
      loaded,
      new Promise((resolve) => {
        timer = setTimeout(resolve, timeoutMs);
      }),
    ]);
    clearTimeout(timer);
    return result;
  } finally {
    cdp.off(listener);
  }
}

/**
 * 4:3 clip around the measured content: pad each side, grow the short side to
 * 4:3, then shift it inside the viewport. Content too big for the viewport
 * falls back to the full viewport.
 */
function clipFor(bbox, padding, viewport) {
  const { width: viewportWidth, height: viewportHeight } = viewport;
  let width = bbox.width * (1 + 2 * padding);
  let height = bbox.height * (1 + 2 * padding);
  if (width / height > 4 / 3) height = (width * 3) / 4;
  else width = (height * 4) / 3;
  if (width > viewportWidth || height > viewportHeight) {
    return { x: 0, y: 0, width: viewportWidth, height: viewportHeight };
  }
  const centerX = bbox.left + bbox.width / 2;
  const centerY = bbox.top + bbox.height / 2;
  return {
    x: Math.min(Math.max(0, centerX - width / 2), viewportWidth - width),
    y: Math.min(Math.max(0, centerY - height / 2), viewportHeight - height),
    width,
    height,
  };
}

/**
 * Resolve pointer actions to viewport CSS px: fx/fy are fractions of the clip,
 * `leave` goes to (5, 5) and a wheel without a position uses the clip centre.
 */
function resolveActions(actions, clip) {
  return (actions ?? []).flatMap((action) => {
    if (action.path != null) {
      return pathMoves(
        action.path.map(([fx, fy]) => [
          clip.x + fx * clip.width,
          clip.y + fy * clip.height,
        ]),
        action.atMs,
        action.durationMs,
        action.ease ?? "inOut",
      );
    }
    // Typing: one character every TYPE_STEP_MS from atMs into the focused element.
    if (action.text != null) {
      return Array.from(action.text, (char, index) => ({
        atMs: action.atMs + index * TYPE_STEP_MS,
        char,
      }));
    }
    let x = action.x;
    let y = action.y;
    if (action.leave === true) {
      x = 5;
      y = 5;
    } else if (Number.isFinite(action.fx)) {
      x = clip.x + action.fx * clip.width;
      y = clip.y + action.fy * clip.height;
    } else if (!Number.isFinite(x)) {
      x = clip.x + clip.width / 2;
      y = clip.y + clip.height / 2;
    }
    return {
      atMs: action.atMs,
      x,
      y,
      type: action.leave === true ? "move" : (action.type ?? "move"),
      wheel: action.wheel,
      leave: action.leave === true,
    };
  });
}

/**
 * One pointer move per output frame along a Catmull-Rom curve through
 * `points`, spaced by arc length so the speed only follows the easing.
 */
function pathMoves(points, atMs, durationMs, ease) {
  const ends = [points[0], ...points, points[points.length - 1]];
  const curve = [];
  for (let i = 1; i < ends.length - 2; i++) {
    const [p0, p1, p2, p3] = ends.slice(i - 1, i + 3);
    for (let step = 0; step < 48; step++) {
      const t = step / 48;
      const t2 = t * t;
      const t3 = t2 * t;
      curve.push(
        [0, 1].map(
          (k) =>
            0.5 *
            (2 * p1[k] +
              (p2[k] - p0[k]) * t +
              (2 * p0[k] - 5 * p1[k] + 4 * p2[k] - p3[k]) * t2 +
              (3 * p1[k] - p0[k] - 3 * p2[k] + p3[k]) * t3),
        ),
      );
    }
  }
  curve.push(points[points.length - 1]);
  const lengths = [0];
  for (let i = 1; i < curve.length; i++) {
    lengths.push(
      lengths[i - 1] +
        Math.hypot(
          curve[i][0] - curve[i - 1][0],
          curve[i][1] - curve[i - 1][1],
        ),
    );
  }
  const total = lengths[lengths.length - 1];
  const frames = Math.max(1, Math.round((durationMs * FPS) / 1000));
  const moves = [];
  let segment = 1;
  for (let frame = 0; frame <= frames; frame++) {
    const t = frame / frames;
    const eased = ease === "linear" ? t : (1 - Math.cos(Math.PI * t)) / 2;
    const target = eased * total;
    while (segment < curve.length - 1 && lengths[segment] < target) segment++;
    const span = lengths[segment] - lengths[segment - 1] || 1;
    const f = Math.min(1, Math.max(0, (target - lengths[segment - 1]) / span));
    const [ax, ay] = curve[segment - 1];
    const [bx, by] = curve[segment];
    moves.push({
      atMs: atMs + (frame * 1000) / FPS,
      x: ax + (bx - ax) * f,
      y: ay + (by - ay) * f,
      type: "move",
      leave: false,
      // Only the ends are labelled in debug shots.
      pathStep: frame > 0 && frame < frames,
    });
  }
  return moves;
}

/** Dispatch one resolved action through CDP Input. */
async function dispatchAction(cdp, action) {
  if (action.char != null) {
    await cdp.send("Input.insertText", { text: action.char });
    return;
  }
  const { x, y } = action;
  if (action.wheel) {
    await cdp.send("Input.dispatchMouseEvent", {
      type: "mouseWheel",
      x,
      y,
      deltaX: action.wheel.deltaX ?? 0,
      deltaY: action.wheel.deltaY,
    });
    return;
  }
  await cdp.send("Input.dispatchMouseEvent", { type: "mouseMoved", x, y });
  const press = { x, y, button: "left", clickCount: 1 };
  if (action.type === "down" || action.type === "click") {
    await cdp.send("Input.dispatchMouseEvent", {
      ...press,
      type: "mousePressed",
    });
  }
  if (action.type === "up" || action.type === "click") {
    await cdp.send("Input.dispatchMouseEvent", {
      ...press,
      type: "mouseReleased",
    });
  }
}

/**
 * Screenshot scale that makes a clip come out CAPTURE_WIDTH px wide. Probed
 * once, since Chrome may or may not multiply clip.scale by the device scale.
 */
async function clipScaleFor(cdp, clip, targetWidth = CAPTURE_WIDTH) {
  const guess = targetWidth / clip.width;
  const { data } = await cdp.send("Page.captureScreenshot", {
    format: "png",
    clip: { ...clip, scale: guess },
  });
  const { width } = await sharp(Buffer.from(data, "base64")).metadata();
  return width ? guess * (targetWidth / width) : guess;
}

/**
 * Union of the visible preview content's rects: descendants of the demo's
 * root element inside the page wrapper, skipping the full-size wrapper and
 * zero-size nodes.
 */
async function measurePreview(cdp, slug, selector) {
  if (selector) {
    const box = await evaluate(
      cdp,
      `(() => {
        const el = document.querySelector(${JSON.stringify(selector)});
        if (!el) return null;
        const r = el.getBoundingClientRect();
        return { width: r.width, height: r.height, left: r.left, top: r.top, right: r.right, bottom: r.bottom };
      })()`,
    );
    if (!box || !(box.width > 0) || !(box.height > 0)) {
      throw new Error(
        `measureSelector ${JSON.stringify(selector)} matched nothing visible on /preview/${slug}`,
      );
    }
    return box;
  }
  const box = await evaluate(
    cdp,
    `(() => {
      const page = document.querySelector(".component-preview");
      if (!page) return null;
      const root = Array.from(page.children).find(
        (el) => !["BUTTON", "STYLE", "SCRIPT"].includes(el.tagName),
      );
      if (!root) return null;
      const style = getComputedStyle(page);
      const contentWidth =
        page.clientWidth -
        parseFloat(style.paddingLeft) -
        parseFloat(style.paddingRight);
      const contentHeight =
        page.clientHeight -
        parseFloat(style.paddingTop) -
        parseFloat(style.paddingBottom);
      const elements = [root, ...root.querySelectorAll("*")];
      const bounds = (list) => {
        let left = Infinity;
        let top = Infinity;
        let right = -Infinity;
        let bottom = -Infinity;
        for (const el of list) {
          const rect = el.getBoundingClientRect();
          if (rect.width <= 0 || rect.height <= 0) continue;
          if (rect.left < left) left = rect.left;
          if (rect.top < top) top = rect.top;
          if (rect.right > right) right = rect.right;
          if (rect.bottom > bottom) bottom = rect.bottom;
        }
        if (!(right > left) || !(bottom > top)) return null;
        return {
          width: right - left,
          height: bottom - top,
          left,
          top,
          right,
          bottom,
        };
      };
      // Boxes spanning the page's content width or height are layout wrappers
      // (for example the w-full demo shell around the nft carousel and the
      // card stack); measure the visible content inside them instead.
      const content = elements.filter((el) => {
        if (el.matches(".sr-only")) return false;
        const rect = el.getBoundingClientRect();
        if (rect.width <= 0 || rect.height <= 0) return false;
        const fullWidth = rect.width >= contentWidth - 1;
        const fullHeight = rect.height >= contentHeight - 1;
        return !fullWidth && !fullHeight;
      });
      return bounds(content) ?? bounds(elements);
    })()`,
  );
  if (
    !box ||
    !Number.isFinite(box.width) ||
    !Number.isFinite(box.height) ||
    box.width <= 0 ||
    box.height <= 0
  ) {
    throw new Error(`Could not measure preview content on /preview/${slug}`);
  }
  return box;
}

/**
 * Delete preview files this slug's new metadata does not reference. Runs only
 * after every capture and the metadata write succeed, so a failed run keeps
 * the old, still-referenced files.
 */
function pruneStalePreviews(slug, preview) {
  const dir = path.join(root, "public", "previews", slug);
  if (!fs.existsSync(dir)) return;
  const keep = new Set();
  for (const theme of THEMES) {
    keep.add(preview[theme].poster);
    keep.add(preview[theme].webm);
    keep.add(preview[theme].mp4);
  }
  for (const name of fs.readdirSync(dir)) {
    if (!/\.(webp|webm|mp4)$/.test(name) || keep.has(name)) continue;
    const stale = path.join(dir, name);
    fs.unlinkSync(stale);
    console.log(
      `✓ Removed stale ${path.relative(root, stale).replaceAll(path.sep, "/")}`,
    );
  }
}

/**
 * Open a fresh CDP target for one theme pass, in its own window: with parallel
 * jobs, a background tab may stop rendering and stall its screenshots.
 */
async function openTarget(browserPort) {
  const version = await fetch(`http://127.0.0.1:${browserPort}/json/version`, {
    signal: AbortSignal.timeout(10000),
  });
  if (!version.ok) {
    throw new Error(`Could not reach Chrome: HTTP ${version.status}`);
  }
  const browserCdp = await Cdp.connect(
    (await version.json()).webSocketDebuggerUrl,
  );
  let targetId;
  try {
    ({ targetId } = await browserCdp.send("Target.createTarget", {
      url: "about:blank",
      newWindow: true,
    }));
  } finally {
    browserCdp.close();
  }
  const target = {
    id: targetId,
    webSocketDebuggerUrl: `ws://127.0.0.1:${browserPort}/devtools/page/${targetId}`,
  };
  try {
    return { cdp: await Cdp.connect(target.webSocketDebuggerUrl), target };
  } catch (error) {
    await fetch(`http://127.0.0.1:${browserPort}/json/close/${target.id}`, {
      signal: AbortSignal.timeout(10000),
    }).catch(() => {});
    throw error;
  }
}

async function closeTarget(browserPort, cdp, target) {
  cdp.close();
  await fetch(`http://127.0.0.1:${browserPort}/json/close/${target.id}`, {
    signal: AbortSignal.timeout(10000),
  }).catch(() => {});
}

/** Run a child process to completion, returning stdout. */
function runProcess(command, args, options = {}) {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, {
      ...options,
      stdio: ["ignore", "pipe", "pipe"],
      windowsHide: true,
    });
    let stdout = "";
    let stderr = "";
    child.stdout.on("data", (chunk) => {
      stdout = `${stdout}${chunk}`.slice(-4000);
    });
    child.stderr.on("data", (chunk) => {
      stderr = `${stderr}${chunk}`.slice(-4000);
    });
    child.once("error", reject);
    child.once("close", (code) => {
      if (code === 0) {
        resolve(stdout);
        return;
      }
      const tail = stderr.trim().split(/\r?\n/).slice(-3).join(" | ");
      reject(
        new Error(
          `${path.basename(command)} exited with code ${code}${tail ? `: ${tail}` : ""}`,
        ),
      );
    });
  });
}

/** Read an encoded video's duration, pixel format, colour range and frame rate. */
async function probeVideo(filePath) {
  const output = await runProcess(ffprobe, [
    "-v",
    "error",
    "-select_streams",
    "v:0",
    "-show_entries",
    "stream=pix_fmt,color_range,r_frame_rate:format=duration",
    "-of",
    "json",
    filePath,
  ]);
  let parsed;
  try {
    parsed = JSON.parse(output);
  } catch {
    throw new Error(
      `Could not parse ffprobe output for ${path.basename(filePath)}: ${JSON.stringify(output.trim())}`,
    );
  }
  const stream = parsed.streams?.[0];
  const duration = Number(parsed.format?.duration);
  if (!Number.isFinite(duration)) {
    throw new Error(
      `Could not probe duration of ${path.basename(filePath)}: ${JSON.stringify(parsed.format?.duration)}`,
    );
  }
  return {
    duration,
    pixFmt: stream?.pix_fmt,
    colorRange: stream?.color_range,
    rFrameRate: stream?.r_frame_rate,
  };
}

function frameName(index) {
  return `frame-${String(index).padStart(6, "0")}.png`;
}

/** Hash one output file's bytes into `<theme>.<hash8>.<ext>`. */
function hashedName(theme, extension, bytes) {
  const hash = crypto
    .createHash("sha1")
    .update(bytes)
    .digest("hex")
    .slice(0, 8);
  return `${theme}.${hash}.${extension}`;
}

/**
 * Capture 60fps frames by stepping the injected clock (lib/virtual-clock.js)
 * one frame at a time. Timers, rAF and WAAPI/CSS animations only move on each
 * tick, so the frames stay evenly spaced however slow the screenshots are.
 * (Chrome's own Emulation.setVirtualTimePolicy hangs captureScreenshot.)
 */
async function captureVirtualFrames(cdp, slug, theme, capture, workDir, clip) {
  const frameCount = frameCountFor(capture.durationMs);
  const actions = [...(capture.actions ?? [])].sort((a, b) => a.atMs - b.atMs);
  let nextAction = 0;
  let previousHash = null;
  let identicalPairs = 0;

  const hasClock = await evaluate(cdp, `typeof window.__vclock === "object"`);
  if (hasClock !== true) {
    throw new Error(
      `${slug} (${theme}): virtual clock was not injected (window.__vclock missing)`,
    );
  }
  await evaluate(cdp, "window.__vclock.start()");
  for (let index = 0; index < frameCount; index++) {
    const frameEndMs = ((index + 1) * 1000) / FPS;
    while (
      nextAction < actions.length &&
      actions[nextAction].atMs < frameEndMs
    ) {
      await dispatchAction(cdp, actions[nextAction++]);
    }
    await evaluate(
      cdp,
      `window.__vclock.tick(${(1000 / FPS) * capture.speed})`,
    );
    const { data } = await cdp.send("Page.captureScreenshot", {
      format: "png",
      captureBeyondViewport: false,
      clip,
    });
    const bytes = Buffer.from(data, "base64");
    fs.writeFileSync(path.join(workDir, frameName(index)), bytes);
    const hash = crypto.createHash("sha1").update(bytes).digest("hex");
    if (previousHash !== null && hash === previousHash) identicalPairs++;
    previousHash = hash;
  }

  if (
    !capture.static &&
    frameCount > 1 &&
    identicalPairs / (frameCount - 1) > 0.9
  ) {
    throw new Error(
      `${slug} (${theme}): animation did not advance under the virtual clock (${identicalPairs}/${frameCount - 1} consecutive frames identical)`,
    );
  }
  return frameCount;
}

/**
 * Fallback real-time screencast capture, resampled to the fixed frame count.
 * It records the whole viewport (no clip crop).
 */
async function captureScreencastFrames(cdp, slug, theme, capture, workDir) {
  const frames = [];
  const onEvent = (message) => {
    if (message.method !== "Page.screencastFrame") return;
    const { data, metadata, sessionId } = message.params;
    frames.push({ data, timestamp: metadata.timestamp });
    cdp.send("Page.screencastFrameAck", { sessionId }).catch(() => {});
  };
  cdp.on(onEvent);
  await cdp.send("Page.startScreencast", {
    format: "png",
    maxWidth: CAPTURE_WIDTH,
    maxHeight: CAPTURE_HEIGHT,
    everyNthFrame: 1,
  });

  const startedAt = Date.now();
  const actions = [...(capture.actions ?? [])].sort((a, b) => a.atMs - b.atMs);
  let nextAction = 0;
  try {
    for (;;) {
      const elapsed = Date.now() - startedAt;
      if (elapsed >= capture.durationMs) break;
      while (
        nextAction < actions.length &&
        elapsed >= actions[nextAction].atMs
      ) {
        await dispatchAction(cdp, actions[nextAction++]);
      }
      await delay(10);
    }
    await cdp.send("Page.stopScreencast");
  } finally {
    cdp.off(onEvent);
  }
  if (frames.length === 0) {
    throw new Error(`No screencast frames captured for ${slug} (${theme})`);
  }

  const frameCount = frameCountFor(capture.durationMs);
  const recordStart = frames[0].timestamp;
  let cursor = 0;
  for (let index = 0; index < frameCount; index++) {
    const at = recordStart + index / FPS;
    while (cursor + 1 < frames.length && frames[cursor + 1].timestamp <= at) {
      cursor++;
    }
    fs.writeFileSync(
      path.join(workDir, frameName(index)),
      Buffer.from(frames[cursor].data, "base64"),
    );
  }
  return frameCount;
}

/** Encode the numbered PNG frames, verify the outputs and stage them. */
async function encodeAndStage(slug, theme, workDir, capture, frameCount) {
  const posterIndex = Math.min(
    frameCount - 1,
    Math.max(0, Math.round((capture.posterAtMs / 1000) * FPS)),
  );
  const posterBytes = await sharp(path.join(workDir, frameName(posterIndex)))
    .resize(OUTPUT_WIDTH, OUTPUT_HEIGHT, { kernel: "lanczos3" })
    .webp({ quality: 85 })
    .toBuffer();

  const expectedDuration = frameCount / FPS;
  const ffmpegArgs = [
    "-y",
    "-framerate",
    String(FPS),
    "-start_number",
    "0",
    "-i",
    "frame-%06d.png",
    "-an",
    "-vf",
    `scale=${OUTPUT_WIDTH}:${OUTPUT_HEIGHT}:flags=lanczos:in_range=pc:out_range=tv:out_color_matrix=bt709,format=yuv420p`,
    "-color_range",
    "tv",
    "-colorspace",
    "bt709",
    "-color_primaries",
    "bt709",
    "-color_trc",
    "bt709",
  ];
  const webmPath = path.join(workDir, "output.webm");
  await runProcess(
    ffmpeg,
    [
      ...ffmpegArgs,
      "-c:v",
      "libvpx-vp9",
      "-crf",
      "30",
      "-b:v",
      "0",
      "-row-mt",
      "1",
      "-deadline",
      "good",
      "-cpu-used",
      "1",
      webmPath,
    ],
    { cwd: workDir },
  );
  const mp4Path = path.join(workDir, "output.mp4");
  await runProcess(
    ffmpeg,
    [
      ...ffmpegArgs,
      "-c:v",
      "libx264",
      "-crf",
      "22",
      "-preset",
      "slow",
      "-tune",
      "animation",
      "-movflags",
      "+faststart",
      mp4Path,
    ],
    { cwd: workDir },
  );

  const webm = await probeVideo(webmPath);
  const mp4 = await probeVideo(mp4Path);
  for (const [format, probe] of [
    ["webm", webm],
    ["mp4", mp4],
  ]) {
    if (Math.abs(probe.duration - expectedDuration) > 0.1) {
      throw new Error(
        `${format} duration for ${slug} (${theme}) is ${probe.duration.toFixed(3)}s, expected ${expectedDuration.toFixed(3)}s within 0.1s`,
      );
    }
    if (probe.colorRange !== "tv" || probe.pixFmt !== "yuv420p") {
      throw new Error(
        `${format} colour for ${slug} (${theme}) is color_range=${probe.colorRange}, pix_fmt=${probe.pixFmt}; expected tv / yuv420p`,
      );
    }
    if (probe.rFrameRate !== `${FPS}/1`) {
      throw new Error(
        `${format} frame rate for ${slug} (${theme}) is ${probe.rFrameRate}, expected ${FPS}/1`,
      );
    }
  }

  const webmBytes = fs.readFileSync(webmPath);
  const mp4Bytes = fs.readFileSync(mp4Path);
  if (cancelled) throw new Error("Cancelled before publishing previews.");

  const files = {
    poster: hashedName(theme, "webp", posterBytes),
    webm: hashedName(theme, "webm", webmBytes),
    mp4: hashedName(theme, "mp4", mp4Bytes),
  };
  // Stage outputs in the temp dir; public/previews is touched only after
  // every slug finishes, so a failed theme/slug cannot leave orphan files.
  const stagedDir = path.join(tempDir, "staged", slug);
  fs.mkdirSync(stagedDir, { recursive: true });
  fs.writeFileSync(path.join(stagedDir, files.poster), posterBytes);
  fs.writeFileSync(path.join(stagedDir, files.webm), webmBytes);
  fs.writeFileSync(path.join(stagedDir, files.mp4), mp4Bytes);

  const kb = (bytes) => `${(bytes / 1024).toFixed(1)} KB`;
  const total = posterBytes.length + webmBytes.length + mp4Bytes.length;
  console.log(
    `✓ ${slug} ${theme}: ${frameCount} frames @ ${FPS}fps, duration webm ${webm.duration.toFixed(2)}s / mp4 ${mp4.duration.toFixed(2)}s (${webm.colorRange}/${webm.pixFmt}), poster ${kb(posterBytes.length)}, webm ${kb(webmBytes.length)}, mp4 ${kb(mp4Bytes.length)} (total ${kb(total)})`,
  );
  return files;
}

/**
 * Debug mode: one clip screenshot at 2x with an fx/fy grid and the resolved
 * pointer actions drawn on it, plus the element under each action.
 */
async function debugShot(cdp, slug, area, actions) {
  const scale = await clipScaleFor(cdp, area, Math.round(area.width * 2));
  const { data } = await cdp.send("Page.captureScreenshot", {
    format: "png",
    clip: { ...area, scale },
  });
  const image = Buffer.from(data, "base64");
  const { width, height } = await sharp(image).metadata();
  const step = width >= 1000 ? 0.1 : 0.2;
  const parts = [];
  for (let i = 0; i <= Math.round(1 / step); i += 1) {
    const f = Math.min(1, i * step);
    const x = f * width;
    const y = f * height;
    const label = f.toFixed(1);
    parts.push(
      `<line x1="${x}" y1="0" x2="${x}" y2="${height}" stroke="#ff2d95" stroke-opacity="0.55" stroke-width="1"/>`,
      `<line x1="0" y1="${y}" x2="${width}" y2="${y}" stroke="#ff2d95" stroke-opacity="0.55" stroke-width="1"/>`,
      `<text x="${Math.min(x + 3, width - 28)}" y="14" fill="#ff2d95" font-size="13" font-family="monospace">fx ${label}</text>`,
      `<text x="3" y="${Math.max(y - 3, 28)}" fill="#ff2d95" font-size="13" font-family="monospace">fy ${label}</text>`,
    );
  }
  const toImage = (value, start, size, pixels) =>
    ((value - start) / size) * pixels;
  for (const [index, action] of actions.entries()) {
    if (action.char != null) {
      console.log(
        `  ${index + 1}. ${Math.round(action.atMs)}ms type ${JSON.stringify(action.char)}`,
      );
      continue;
    }
    const x = toImage(action.x, area.x, area.width, width);
    const y = toImage(action.y, area.y, area.height, height);
    if (action.pathStep) {
      parts.push(`<circle cx="${x}" cy="${y}" r="2" fill="#00e5ff"/>`);
      continue;
    }
    const kind = action.wheel
      ? `wheel ${action.wheel.deltaY}`
      : action.leave
        ? "leave"
        : action.type;
    parts.push(
      `<circle cx="${x}" cy="${y}" r="9" fill="#00e5ff" stroke="#000" stroke-width="2"/>`,
      `<text x="${x}" y="${y + 4}" text-anchor="middle" fill="#000" font-size="11" font-weight="700" font-family="monospace">${index + 1}</text>`,
      `<text x="${x + 12}" y="${y - 10}" fill="#00e5ff" stroke="#000" stroke-width="3" paint-order="stroke" font-size="13" font-family="monospace">${action.atMs}ms ${kind}</text>`,
    );
    const hit = await evaluate(
      cdp,
      `(() => {
        const el = document.elementFromPoint(${action.x}, ${action.y});
        if (!el) return "(nothing)";
        const label = el.getAttribute("aria-label") ||
          (el.textContent || "").trim().replace(/\\s+/g, " ").slice(0, 30);
        return el.tagName.toLowerCase() + (label ? " \\"" + label + "\\"" : "");
      })()`,
    );
    console.log(
      `  ${index + 1}. ${action.atMs}ms ${kind} at fx ${((action.x - area.x) / area.width).toFixed(2)}, fy ${((action.y - area.y) / area.height).toFixed(2)} → ${hit}`,
    );
  }
  const overlay = Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}">${parts.join("")}</svg>`,
  );
  const outDir = path.join(root, ".preview-debug");
  fs.mkdirSync(outDir, { recursive: true });
  const outPath = path.join(outDir, `${slug}.png`);
  await sharp(image)
    .composite([{ input: overlay, top: 0, left: 0 }])
    .png()
    .toFile(outPath);
  console.log(`✓ ${slug}: ${path.relative(root, outPath)}`);
}

/**
 * Real-time steps before measuring (e.g. open a modal): click a selector's
 * centre, an x/y point or an fx/fy viewport fraction, 300ms apart, then wait
 * setupWaitMs for the result to settle.
 */
async function runSetup(cdp, capture) {
  if (!capture.setup?.length) return;
  for (const step of capture.setup) {
    let { x, y } = step;
    if (typeof step.selector === "string") {
      const point = await evaluate(
        cdp,
        `(() => {
          const el = document.querySelector(${JSON.stringify(step.selector)});
          if (!el) return null;
          const r = el.getBoundingClientRect();
          return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
        })()`,
      );
      if (!point) {
        throw new Error(
          `Setup selector ${JSON.stringify(step.selector)} matched nothing`,
        );
      }
      ({ x, y } = point);
    } else if (Number.isFinite(step.fx)) {
      x = step.fx * capture.viewport.width;
      y = step.fy * capture.viewport.height;
    }
    await dispatchAction(cdp, { x, y, type: step.type ?? "click" });
    await delay(300);
  }
  await delay(capture.setupWaitMs);
}

/** Record, encode and publish one slug for one theme (or debug-shoot it). */
async function captureTheme(browserPort, slug, capture, theme, debug = false) {
  const { cdp, target } = await openTarget(browserPort);
  try {
    await cdp.send("Page.enable");
    await cdp.send("Runtime.enable");
    await cdp.send("Page.addScriptToEvaluateOnNewDocument", {
      // Block cross-tab storage events first: next-themes would otherwise sync
      // a parallel tab's theme into this one.
      source: `window.addEventListener("storage", (e) => e.stopImmediatePropagation(), true);
try { localStorage.setItem("theme", ${JSON.stringify(theme)}); } catch {}
(() => {
  const add = () => {
    const style = document.createElement("style");
    style.textContent = ${JSON.stringify(HIDE_CSS + (capture.css ?? ""))};
    (document.head ?? document.documentElement).appendChild(style);
  };
  if (document.documentElement) add();
  else document.addEventListener("DOMContentLoaded", add, { once: true });
})();`,
    });
    if (CAPTURE_MODE === "virtual") {
      await cdp.send("Page.addScriptToEvaluateOnNewDocument", {
        source: VIRTUAL_CLOCK_SOURCE,
      });
    }

    const url = `${baseUrl}/preview/${encodeURIComponent(slug)}?t=${theme}`;
    const navigate = async () => {
      const navigation = await withLoadEvent(cdp, 30000, () =>
        cdp.send("Page.navigate", { url }),
      );
      if (navigation.errorText) {
        throw new Error(
          `Could not load /preview/${slug}: ${navigation.errorText}`,
        );
      }
    };

    await cdp.send("Emulation.setDeviceMetricsOverride", {
      width: capture.viewport.width,
      height: capture.viewport.height,
      deviceScaleFactor: DEVICE_SCALE,
      mobile: false,
    });
    await navigate();
    let bbox;
    if (capture.waitMs < MEASURE_WAIT_MS) {
      // Short pre-roll (card-stack): measure the settled layout, then reload
      // and record from the start.
      await delay(MEASURE_WAIT_MS);
      await runSetup(cdp, capture);
      bbox = await measurePreview(cdp, slug, capture.measureSelector);
      await withLoadEvent(cdp, 30000, () => cdp.send("Page.reload"));
      await delay(capture.waitMs);
      await runSetup(cdp, capture);
    } else {
      await delay(capture.waitMs);
      await runSetup(cdp, capture);
      bbox = await measurePreview(cdp, slug, capture.measureSelector);
    }
    const area = clipFor(bbox, capture.clipPadding, capture.viewport);
    const run = { ...capture, actions: resolveActions(capture.actions, area) };
    console.log(
      `· ${slug} ${theme}: clip ${Math.round(area.width)}x${Math.round(area.height)} at ${Math.round(area.x)},${Math.round(area.y)} (bbox ${Math.round(bbox.width)}x${Math.round(bbox.height)}), ${CAPTURE_MODE}`,
    );

    if (debug) {
      console.log(
        `  viewport ${capture.viewport.width}x${capture.viewport.height}, measure ${capture.measureSelector ? JSON.stringify(capture.measureSelector) + ` → ${Math.round(bbox.width)}x${Math.round(bbox.height)} at ${Math.round(bbox.left)},${Math.round(bbox.top)}` : "(whole preview)"}, speed ${capture.speed}`,
      );
      // List the clickable targets in the clip with their fx/fy centres.
      const targets = await evaluate(
        cdp,
        `Array.from(document.querySelectorAll("button,input,a,[role=tab]")).flatMap((el) => {
          const r = el.getBoundingClientRect();
          if (r.width <= 0 || r.height <= 0) return [];
          const fx = (r.left + r.width / 2 - ${area.x}) / ${area.width};
          const fy = (r.top + r.height / 2 - ${area.y}) / ${area.height};
          if (fx < 0 || fx > 1 || fy < 0 || fy > 1) return [];
          const label = (el.getAttribute("aria-label") || el.textContent || el.placeholder || el.tagName).trim().replace(/\\s+/g, " ").slice(0, 40);
          return [fx.toFixed(3) + ", " + fy.toFixed(3) + "  " + el.tagName.toLowerCase() + " " + label];
        })`,
      );
      for (const line of targets ?? []) console.log(`  target ${line}`);
      return await debugShot(cdp, slug, area, run.actions);
    }
    const clip = { ...area, scale: await clipScaleFor(cdp, area) };

    if (theme === "dark") {
      const isDark = await evaluate(
        cdp,
        `document.documentElement.classList.contains("dark")`,
      );
      if (isDark !== true) {
        throw new Error(`Dark theme did not apply on /preview/${slug}?t=dark`);
      }
    }

    const workDir = path.join(tempDir, `${slug}-${theme}`);
    fs.mkdirSync(workDir, { recursive: true });
    const frameCount =
      CAPTURE_MODE === "screencast"
        ? await captureScreencastFrames(cdp, slug, theme, run, workDir)
        : await captureVirtualFrames(cdp, slug, theme, run, workDir, clip);
    return await encodeAndStage(slug, theme, workDir, run, frameCount);
  } finally {
    await closeTarget(browserPort, cdp, target);
  }
}

/**
 * Capture every slug and theme, `concurrency` jobs at a time, each in its own
 * tab. Themes run in separate phases (all light, then all dark) because tabs
 * share localStorage, so parallel tabs never hold different themes. A failed
 * job marks its slug failed and the run carries on (a light failure skips the
 * dark job); only slugs with both themes captured are returned. A cancel or a
 * dead browser aborts the whole run instead, so nothing is published.
 */
async function captureAll(browserPort, jobs) {
  const byJob = {};
  const failed = new Map();
  for (const theme of THEMES) {
    const queue = jobs.filter(({ slug }) => !failed.has(slug));
    const worker = async () => {
      while (queue.length > 0 && !cancelled) {
        const { slug, capture } = queue.shift();
        if (failed.has(slug)) continue;
        try {
          (byJob[slug] ??= {})[theme] = await captureTheme(
            browserPort,
            slug,
            capture,
            theme,
          );
        } catch (error) {
          if (cancelled || browser?.exitCode !== null) throw error;
          failed.set(slug, `${theme}: ${error.message}`);
          console.error(`✗ ${slug} ${theme}: ${error.message}`);
        }
      }
    };
    await Promise.all(
      Array.from({ length: Math.min(concurrency, queue.length) }, worker),
    );
    if (cancelled) throw new Error("Cancelled before publishing.");
  }
  const results = {};
  for (const { slug } of jobs) {
    if (failed.has(slug)) continue;
    results[slug] = {
      width: OUTPUT_WIDTH,
      height: OUTPUT_HEIGHT,
      light: byJob[slug].light,
      dark: byJob[slug].dark,
    };
  }
  return { results, failed };
}

/** Debug mode: measure each slug (light only) and save its overlay shot. */
async function debugAll(browserPort, jobs) {
  const failed = new Map();
  const queue = [...jobs];
  const worker = async () => {
    while (queue.length > 0 && !cancelled) {
      const { slug, capture } = queue.shift();
      try {
        await captureTheme(browserPort, slug, capture, "light", true);
      } catch (error) {
        if (cancelled || browser?.exitCode !== null) throw error;
        failed.set(slug, error.message);
        console.error(`✗ ${slug}: ${error.message}`);
      }
    }
  };
  // One at a time, so each slug's action list prints together.
  await worker();
  return failed;
}

/** Kill a child process and its descendants. */
function stopChild(child) {
  if (!child || child.exitCode !== null) return Promise.resolve();
  return new Promise((resolve) => {
    const fallback = setTimeout(resolve, 5000);
    child.once("close", () => {
      clearTimeout(fallback);
      resolve();
    });
    if (process.platform === "win32") {
      spawn("taskkill", ["/pid", `${child.pid}`, "/T", "/F"], {
        stdio: "ignore",
      });
    } else {
      try {
        process.kill(-child.pid, "SIGKILL");
      } catch {
        child.kill("SIGKILL");
      }
    }
  });
}

/** Stop everything we started. Idempotent: later calls share the first run. */
function cleanup() {
  cleaning ??= (async () => {
    await stopChild(browser);
    if (tempDir) {
      try {
        fs.rmSync(tempDir, {
          recursive: true,
          force: true,
          maxRetries: 10,
          retryDelay: 500,
        });
      } catch (error) {
        console.warn(`Could not remove ${tempDir}: ${error.message}`);
      }
    }
  })();
  return cleaning;
}

for (const [signal, code] of [
  ["SIGINT", 130],
  ["SIGTERM", 143],
]) {
  process.once(signal, async () => {
    cancelled = true;
    await cleanup();
    process.exit(code);
  });
}

try {
  validateConfig();
  const jobs = collectJobs();
  if (DEBUG && args.length === 0) {
    throw new Error("--debug needs at least one slug.");
  }
  console.log(
    DEBUG
      ? `✓ Debugging ${jobs.length} preview(s)`
      : `✓ Capturing ${jobs.length} preview(s)`,
  );
  if (timeoutOverride == null) {
    // Parallel tabs share one CPU, so allow some slowdown per extra tab.
    // Each theme is its own phase, so rounds are counted per theme.
    const rounds = THEMES.length * Math.ceil(jobs.length / concurrency);
    hardTimeoutMs = rounds * 120000 * (1 + 0.25 * (concurrency - 1)) + 60000;
  }
  if (!DEBUG) {
    ffmpeg = findFfmpeg();
    ffprobe = findFfprobe(ffmpeg);
  }

  await assertServer();
  tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "kickui-previews-"));
  hardTimer = setTimeout(() => {
    console.error(`✗ Timed out after ${hardTimeoutMs / 1000}s.`);
    cancelled = true;
    void cleanup().finally(() => process.exit(1));
  }, hardTimeoutMs);

  const browserPort = await startBrowser(path.join(tempDir, "browser-profile"));
  if (DEBUG) {
    const failed = await debugAll(browserPort, jobs);
    if (failed.size > 0) process.exitCode = 1;
    throw Object.assign(new Error("debug done"), { earlyExit: true });
  }
  // Partial runs start from the existing metadata so other slugs survive.
  const generatedPath = path.join(
    root,
    "src",
    "generated",
    "preview-videos.ts",
  );
  let existing = {};
  if (fs.existsSync(generatedPath)) {
    existing = (await import(pathToFileURL(generatedPath).href)).previewVideos;
  }
  const { results, failed } = await captureAll(browserPort, jobs);
  const succeeded = Object.keys(results);
  const summarize = () => {
    console.log(
      `✓ Captured ${succeeded.length} of ${jobs.length} preview(s)${succeeded.length ? `: ${succeeded.join(", ")}` : ""}`,
    );
    if (failed.size > 0) {
      console.error(`✗ Failed ${failed.size} preview(s), existing files kept:`);
      for (const [slug, reason] of failed) {
        console.error(`  - ${slug} (${reason})`);
      }
      process.exitCode = 1;
    }
  };
  if (args.length === 0) {
    // A full run drops entries that are gone, but keeps failed slugs' entries.
    existing = Object.fromEntries(
      Object.entries(existing).filter(([slug]) => failed.has(slug)),
    );
  }
  if (succeeded.length === 0) {
    summarize();
    throw Object.assign(new Error("nothing to publish"), { earlyExit: true });
  }

  const generated = `// Generated by \`bun run previews:capture\`. Do not edit by hand.

/** One preview's poster and looping videos per theme: output px size and
 *  file names under public/previews/<slug>/. */
export type PreviewVideo = {
  width: number;
  height: number;
  light: { poster: string; webm: string; mp4: string };
  dark: { poster: string; webm: string; mp4: string };
};

export const previewVideos: Record<string, PreviewVideo> = ${JSON.stringify({ ...existing, ...results }, null, 2)};
`;
  if (cancelled) throw new Error("Cancelled before publishing metadata.");
  // Stage the metadata beside its target and publish the captured files first.
  // Only after every file is in place is the manifest renamed into place; any
  // failure removes files this run created and the temp manifest, leaving the
  // current manifest and public files intact.
  const tempPath = `${generatedPath}.${process.pid}.tmp`;
  const published = [];
  let committed = false;
  try {
    fs.writeFileSync(tempPath, generated);
    for (const [slug, preview] of Object.entries(results)) {
      const outDir = path.join(root, "public", "previews", slug);
      fs.mkdirSync(outDir, { recursive: true });
      const stagedDir = path.join(tempDir, "staged", slug);
      for (const theme of THEMES) {
        for (const key of ["poster", "webm", "mp4"]) {
          const name = preview[theme][key];
          const dest = path.join(outDir, name);
          const existed = fs.existsSync(dest);
          fs.copyFileSync(path.join(stagedDir, name), dest);
          if (!existed) published.push(dest);
        }
      }
    }
    if (cancelled) throw new Error("Cancelled before publishing metadata.");
    fs.renameSync(tempPath, generatedPath);
    committed = true;
    published.length = 0;
  } catch (error) {
    if (!committed) {
      for (const file of published) {
        try {
          fs.unlinkSync(file);
        } catch {}
      }
    }
    try {
      fs.unlinkSync(tempPath);
    } catch {}
    throw error;
  }
  // Prune only once the metadata points at the new files, and never after
  // a cancel.
  if (cancelled) throw new Error("Cancelled before pruning old previews.");
  for (const [slug, preview] of Object.entries(results)) {
    pruneStalePreviews(slug, preview);
  }
  summarize();
} catch (error) {
  if (!error.earlyExit) {
    console.error(`✗ Preview capture failed: ${error.message}`);
    process.exitCode = 1;
  }
} finally {
  clearTimeout(hardTimer);
  await cleanup();
}
