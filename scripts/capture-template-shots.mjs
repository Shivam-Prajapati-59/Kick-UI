#!/usr/bin/env node

/**
 * Capture one small WebP crop per section, per theme (light and dark) and
 * per view (desktop 1280px, mobile 390px) from /preview/<slug> in headless
 * Chrome. Each crop starts at the section's top (the first one at y=0, so
 * the nav stays in frame) and is exactly the size its catalog card shows:
 * 16/11 on desktop (880px tall), 3/4 on phones (520px tall). A card then
 * loads one tiny image instead of a whole page. File names carry a content
 * hash (hero-light.<hash>.webp) so image caches refresh whenever a capture
 * changes, and template-shots.ts records each crop's CSS-pixel size.
 *
 * Run: bun run templates:shots [slug...]
 * A partial run (slug arguments) updates only those entries and keeps the
 * others; a full run rewrites the file, dropping templates that are gone.
 * Env: BASE_URL, SHOT_WAIT_MS, SHOT_TIMEOUT_MS, BROWSER_PATH.
 */

import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawn } from "node:child_process";
import { pathToFileURL } from "node:url";
import matter from "gray-matter";
import { getDocFiles, root } from "./lib/docs.mjs";

const args = process.argv.slice(2);
const baseUrl = (process.env.BASE_URL ?? "http://localhost:3000").replace(
  /\/+$/,
  "",
);
const waitMs = Number(process.env.SHOT_WAIT_MS ?? 8000);
const hardTimeoutMs = Number(process.env.SHOT_TIMEOUT_MS ?? 180000);

// Render at 2x so text and strokes stay crisp on retina screens.
const PIXEL_RATIO = 2;
// `aspect` is the catalog card's aspect ratio; the crop height follows it.
const VIEWS = {
  desktop: {
    suffix: "",
    width: 1280,
    height: 800,
    aspect: 16 / 11,
    mobile: false,
  },
  mobile: {
    suffix: "-mobile",
    width: 390,
    height: 844,
    aspect: 3 / 4,
    mobile: true,
  },
};
const MAX_WEBP_DIMENSION = 16383;
const THEMES = ["light", "dark"];

let browser;
let tempDir;
let hardTimer;
let cleaning;
// Set by the timeout and signal handlers; nothing is published after it.
let cancelled = false;

function delay(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function validateConfig() {
  if (!baseUrl.startsWith("http://") && !baseUrl.startsWith("https://")) {
    throw new Error(`BASE_URL must be an http(s) URL, got: ${baseUrl}`);
  }
  if (!Number.isFinite(waitMs) || waitMs < 0) {
    throw new Error(
      `SHOT_WAIT_MS must be a non-negative number, got: ${process.env.SHOT_WAIT_MS}`,
    );
  }
  if (!Number.isFinite(hardTimeoutMs) || hardTimeoutMs <= 0) {
    throw new Error(
      `SHOT_TIMEOUT_MS must be a positive number, got: ${process.env.SHOT_TIMEOUT_MS}`,
    );
  }
}

/** Template docs whose frontmatter declares at least one screenshot. */
function collectJobs() {
  const jobs = getDocFiles()
    .map((filePath) => ({
      slug: path.basename(filePath, ".mdx"),
      data: matter(fs.readFileSync(filePath, "utf8")).data,
      filePath,
    }))
    .filter(
      ({ data }) =>
        data.category === "templates" &&
        Array.isArray(data.screenshots) &&
        data.screenshots.length > 0,
    )
    .map(({ slug, data, filePath }) => {
      const sections = data.screenshots.map((entry) => {
        const section = entry?.section;
        if (typeof section !== "string" || !/^[a-z0-9-]+$/.test(section)) {
          throw new Error(
            `Invalid screenshots.section in ${filePath}: ${JSON.stringify(section)}`,
          );
        }
        return section;
      });
      // Each section is one crop, one metadata entry and one React key.
      const duplicate = sections.find((id, i) => sections.indexOf(id) !== i);
      if (duplicate) {
        throw new Error(
          `Duplicate screenshots.section "${duplicate}" in ${filePath}`,
        );
      }
      return { slug, sections };
    });

  if (args.length === 0) return jobs;

  return args.map((slug) => {
    const job = jobs.find((entry) => entry.slug === slug);
    if (!job) {
      const known = jobs.map((entry) => entry.slug).join(", ") || "(none)";
      throw new Error(
        `No template screenshots found for "${slug}". Available slugs: ${known}`,
      );
    }
    return job;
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

/**
 * Delete .webp files this slug's new metadata does not reference. Runs only
 * after every capture and the metadata write succeed, so a failed run keeps
 * the old, still-referenced files.
 */
function pruneStaleCrops(slug, shot) {
  const dir = path.join(root, "public", "templates", slug);
  if (!fs.existsSync(dir)) return;
  const keep = new Set();
  for (const section of shot.sections) {
    keep.add(section.desktop.light);
    keep.add(section.desktop.dark);
    keep.add(section.mobile.light);
    keep.add(section.mobile.dark);
  }
  for (const name of fs.readdirSync(dir)) {
    if (!name.endsWith(".webp") || keep.has(name)) continue;
    const stale = path.join(dir, name);
    fs.unlinkSync(stale);
    console.log(
      `✓ Removed stale ${path.relative(root, stale).replaceAll(path.sep, "/")}`,
    );
  }
}

/** Open a fresh CDP target for one theme pass. */
async function openTarget(browserPort) {
  const response = await fetch(
    `http://127.0.0.1:${browserPort}/json/new?about:blank`,
    { method: "PUT" },
  );
  if (!response.ok) {
    throw new Error(`Could not open a Chrome target: HTTP ${response.status}`);
  }
  const target = await response.json();
  try {
    return { cdp: await Cdp.connect(target.webSocketDebuggerUrl), target };
  } catch (error) {
    await fetch(
      `http://127.0.0.1:${browserPort}/json/close/${target.id}`,
    ).catch(() => {});
    throw error;
  }
}

async function closeTarget(browserPort, cdp, target) {
  cdp.close();
  await fetch(`http://127.0.0.1:${browserPort}/json/close/${target.id}`).catch(
    () => {},
  );
}

/** Capture one section-sized WebP per section for one theme and view. */
async function captureTheme(browserPort, job, theme, view) {
  const { cdp, target } = await openTarget(browserPort);
  try {
    await cdp.send("Page.enable");
    await cdp.send("Runtime.enable");
    await cdp.send("Emulation.setDeviceMetricsOverride", {
      width: view.width,
      height: view.height,
      deviceScaleFactor: PIXEL_RATIO,
      mobile: view.mobile,
    });
    await cdp.send("Emulation.setEmulatedMedia", {
      features: [{ name: "prefers-reduced-motion", value: "reduce" }],
    });
    await cdp.send("Page.addScriptToEvaluateOnNewDocument", {
      source: `try { localStorage.setItem("theme", ${JSON.stringify(theme)}); } catch {}`,
    });

    const loaded = new Promise((resolve) => {
      const listener = (message) => {
        if (message.method !== "Page.loadEventFired") return;
        cdp.off(listener);
        resolve();
      };
      cdp.on(listener);
    });
    const navigation = await cdp.send("Page.navigate", {
      url: `${baseUrl}/preview/${encodeURIComponent(job.slug)}?t=${theme}`,
    });
    if (navigation.errorText) {
      throw new Error(
        `Could not load /preview/${job.slug}: ${navigation.errorText}`,
      );
    }
    // Fall back after 30s if the load event never fires; clear the timer
    // either way so it cannot outlive this capture.
    let loadTimer;
    await Promise.race([
      loaded,
      new Promise((resolve) => {
        loadTimer = setTimeout(resolve, 30000);
      }),
    ]);
    clearTimeout(loadTimer);
    await delay(waitMs);

    if (theme === "dark") {
      const isDark = await evaluate(
        cdp,
        `document.documentElement.classList.contains("dark")`,
      );
      if (isDark !== true) {
        throw new Error(
          `Dark theme did not apply on /preview/${job.slug}?t=dark`,
        );
      }
    }

    // Hide the Next.js dev indicator so it never lands in a capture.
    await evaluate(
      cdp,
      `document.head.insertAdjacentHTML("beforeend", "<style>nextjs-portal{display:none!important}</style>")`,
    );

    const pageHeight = await evaluate(
      cdp,
      `document.documentElement.scrollHeight`,
    );
    if (!Number.isFinite(pageHeight) || pageHeight <= 0) {
      throw new Error(
        `Invalid page height on /preview/${job.slug}: ${pageHeight}`,
      );
    }

    // Walk the page so whileInView sections reach their final state.
    for (let y = 0; y <= pageHeight; y += 500) {
      await evaluate(cdp, `window.scrollTo(0, ${y})`);
      await delay(100);
    }
    await evaluate(cdp, `window.scrollTo({ top: 0, behavior: "instant" })`);
    await delay(200);

    const rects = await evaluate(
      cdp,
      `(() => {
      const found = {};
      for (const id of ${JSON.stringify(job.sections)}) {
        const el = document.getElementById(id);
        if (el) {
          const r = el.getBoundingClientRect();
          found[id] = {
            x: Math.round(r.x),
            y: Math.round(r.top + window.scrollY),
            width: Math.round(r.width),
            height: Math.round(r.height),
          };
        }
      }
      return found;
    })()`,
    );
    const sections = job.sections.map((id) => {
      const rect = rects?.[id];
      if (
        !rect ||
        !Number.isFinite(rect.x) ||
        !Number.isFinite(rect.y) ||
        !Number.isFinite(rect.width) ||
        !Number.isFinite(rect.height)
      ) {
        throw new Error(`Missing element #${id} on /preview/${job.slug}`);
      }
      return { id, rect };
    });

    // One crop per section, following the element's own box.
    const captures = [];
    for (const [index, section] of sections.entries()) {
      const rect = section.rect;
      const cropW = Math.min(
        view.width,
        Math.max(rect.width, rect.height * view.aspect),
      );
      const cropH = Math.round(cropW / view.aspect);
      const x = Math.max(
        0,
        Math.min(rect.x + rect.width / 2 - cropW / 2, view.width - cropW),
      );
      // The first section starts at the very top only for a full-width band,
      // so the nav stays in frame; otherwise follow the section's own box.
      const y = index === 0 && cropW === view.width ? 0 : rect.y;
      const height = Math.min(cropH, pageHeight - y);
      if (height < 1) {
        throw new Error(
          `#${section.id} on /preview/${job.slug} starts past the page end (y=${y}, height=${pageHeight})`,
        );
      }

      // Scale so the crop fills the card width in the output, capped by the
      // WebP size limit.
      const scale = Math.min(
        view.width / cropW,
        MAX_WEBP_DIMENSION / (height * PIXEL_RATIO),
      );
      const shot = await cdp.send("Page.captureScreenshot", {
        format: "webp",
        quality: 86,
        captureBeyondViewport: true,
        clip: {
          x,
          y,
          width: cropW,
          height,
          scale,
        },
      });
      // A content hash in the name busts image caches (next/image, CDN) the
      // moment a capture changes.
      const bytes = Buffer.from(shot.data, "base64");
      const hash = crypto
        .createHash("sha1")
        .update(bytes)
        .digest("hex")
        .slice(0, 8);
      const file = `${section.id}-${theme}${view.suffix}.${hash}.webp`;
      const outPath = path.join(root, "public", "templates", job.slug, file);
      fs.mkdirSync(path.dirname(outPath), { recursive: true });
      fs.writeFileSync(outPath, bytes);
      console.log(
        `✓ ${path.relative(root, outPath).replaceAll(path.sep, "/")} (${fs.statSync(outPath).size} bytes)`,
      );
      captures.push({ id: section.id, width: cropW, height, file });
    }
    return captures;
  } finally {
    await closeTarget(browserPort, cdp, target);
  }
}

async function captureSlug(browserPort, job) {
  const byView = {};
  for (const [name, view] of Object.entries(VIEWS)) {
    const results = {};
    for (const theme of THEMES) {
      const captures = await captureTheme(browserPort, job, theme, view);
      results[theme] = new Map(captures.map((entry) => [entry.id, entry]));
    }
    byView[name] = results;
  }

  const sections = job.sections.map((id) => {
    const pick = (viewName) => {
      const { light, dark } = byView[viewName];
      const fromLight = light.get(id);
      const fromDark = dark.get(id);
      if (!fromLight || !fromDark) {
        throw new Error(`No capture for #${id} on /preview/${job.slug}`);
      }
      return {
        width: fromLight.width,
        height: fromLight.height,
        light: fromLight.file,
        dark: fromDark.file,
      };
    };
    return { id, desktop: pick("desktop"), mobile: pick("mobile") };
  });

  return { sections };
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
      fs.rmSync(tempDir, { recursive: true, force: true, maxRetries: 3 });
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
  if (jobs.length === 0) {
    throw new Error(
      "No template docs declare a non-empty `screenshots` frontmatter list.",
    );
  }
  console.log(`✓ Found ${jobs.length} template(s) with screenshots`);

  await assertServer();
  tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "kickui-templates-"));
  hardTimer = setTimeout(() => {
    console.error(`✗ Timed out after ${hardTimeoutMs / 1000}s.`);
    cancelled = true;
    void cleanup().finally(() => process.exit(1));
  }, hardTimeoutMs);

  const browserPort = await startBrowser(path.join(tempDir, "browser-profile"));
  // Partial runs start from the existing metadata so other slugs survive.
  const generatedPath = path.join(
    root,
    "src",
    "generated",
    "template-shots.ts",
  );
  let existing = {};
  if (args.length > 0 && fs.existsSync(generatedPath)) {
    existing = (await import(pathToFileURL(generatedPath).href)).templateShots;
  }
  const results = {};
  for (const job of jobs) {
    results[job.slug] = await captureSlug(browserPort, job);
  }

  const generated = `// Generated by \`bun run templates:shots\`. Do not edit by hand.

/** One section's crop for one view: CSS px size and a file per theme. */
export type TemplateSectionImage = {
  width: number;
  height: number;
  /** File names under public/templates/<slug>/. */
  light: string;
  dark: string;
};

/** One section's card-sized crop on desktop and on phones. */
export type TemplateSectionShot = {
  id: string;
  desktop: TemplateSectionImage;
  mobile: TemplateSectionImage;
};

export type TemplateShot = { sections: TemplateSectionShot[] };

export const templateShots: Record<string, TemplateShot> = ${JSON.stringify({ ...existing, ...results }, null, 2)};
`;
  if (cancelled) throw new Error("Cancelled before publishing metadata.");
  // Write beside the target, then rename: a failed write leaves the current
  // module intact.
  const tempPath = `${generatedPath}.${process.pid}.tmp`;
  fs.writeFileSync(tempPath, generated);
  fs.renameSync(tempPath, generatedPath);
  // Prune only once the metadata points at the new files, and never after
  // a cancel.
  if (cancelled) throw new Error("Cancelled before pruning old crops.");
  for (const [slug, shot] of Object.entries(results)) {
    pruneStaleCrops(slug, shot);
  }
  console.log(`✓ Captured ${jobs.length} template(s)`);
} catch (error) {
  console.error(`✗ Template screenshots failed: ${error.message}`);
  process.exitCode = 1;
} finally {
  clearTimeout(hardTimer);
  await cleanup();
}
