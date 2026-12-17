#!/usr/bin/env node

/**
 * Agent-access check for the registry.
 *
 * Serves public/ locally and drives the real shadcn CLI the way the shadcn MCP
 * does: `search @kick-ui -q <name>-demo` must find the example, and
 * `view @kick-ui/<name>` plus `view @kick-ui/<name>-demo` must return files
 * with content. Only localhost is contacted.
 *
 * Run with bun (`bun scripts/agent-check.mjs`).
 */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";
import { readRegistry } from "./lib/docs.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const publicDir = path.join(root, "public");
const shadcnBin = path.join(
  root,
  "node_modules",
  ".bin",
  process.platform === "win32" ? "shadcn.exe" : "shadcn",
);
const COMMAND_TIMEOUT_MS = 30000;

function startServer() {
  return Bun.serve({
    port: 0,
    hostname: "127.0.0.1",
    fetch(request) {
      const url = new URL(request.url);
      const relative = decodeURIComponent(url.pathname).replace(/^\/+/, "");
      const filePath = path.resolve(publicDir, relative);
      if (
        !filePath.startsWith(publicDir + path.sep) ||
        !fs.existsSync(filePath) ||
        !fs.statSync(filePath).isFile()
      ) {
        return new Response("Not found", { status: 404 });
      }
      return new Response(Bun.file(filePath));
    },
  });
}

function stopChild(child) {
  if (!child || child.exitCode !== null) return Promise.resolve();
  return new Promise((resolve) => {
    child.once("close", resolve);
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
    setTimeout(resolve, 5000);
  });
}

function runShadcn(args, cwd) {
  return new Promise((resolve, reject) => {
    const child = spawn(shadcnBin, args, {
      cwd,
      shell: false,
      detached: process.platform !== "win32",
      stdio: ["ignore", "pipe", "pipe"],
    });
    let stdout = "";
    let stderr = "";
    let timedOut = false;
    const timer = setTimeout(() => {
      timedOut = true;
      stopChild(child);
    }, COMMAND_TIMEOUT_MS);
    child.stdout.on("data", (chunk) => (stdout += chunk));
    child.stderr.on("data", (chunk) => (stderr += chunk));
    child.on("error", (error) => {
      clearTimeout(timer);
      reject(error);
    });
    child.on("close", (code) => {
      clearTimeout(timer);
      resolve({ code, stdout, stderr, timedOut });
    });
  });
}

function oneLine(text, max = 260) {
  const line = text
    .split(/\r?\n/)
    .map((part) => part.trim())
    .filter(Boolean)
    .join(" ");
  return line.length > max ? `${line.slice(0, max)}...` : line;
}

async function checkComponent(name, cwd) {
  const demo = `${name}-demo`;

  const searchLabel = `search @kick-ui -q ${demo}`;
  const search = await runShadcn(["search", "@kick-ui", "-q", demo], cwd);
  if (search.timedOut) {
    return `${searchLabel} timed out after ${COMMAND_TIMEOUT_MS / 1000}s`;
  }
  if (search.code !== 0) {
    const detail = oneLine(search.stderr || search.stdout);
    return `${searchLabel} failed (exit ${search.code})${detail ? `: ${detail}` : ""}`;
  }
  let searchResult;
  try {
    searchResult = JSON.parse(search.stdout);
  } catch {
    return `${searchLabel} returned invalid JSON: ${oneLine(search.stdout)}`;
  }
  const found = Array.isArray(searchResult?.items)
    ? searchResult.items.some((item) => item?.name === demo)
    : false;
  if (!found) {
    return `${searchLabel} did not find the "${demo}" example item`;
  }

  for (const target of [name, demo]) {
    const viewLabel = `view @kick-ui/${target}`;
    const view = await runShadcn(["view", `@kick-ui/${target}`], cwd);
    if (view.timedOut) {
      return `${viewLabel} timed out after ${COMMAND_TIMEOUT_MS / 1000}s`;
    }
    if (view.code !== 0) {
      const detail = oneLine(view.stderr || view.stdout);
      return `${viewLabel} failed (exit ${view.code})${detail ? `: ${detail}` : ""}`;
    }
    let parsed;
    try {
      parsed = JSON.parse(view.stdout);
    } catch {
      return `${viewLabel} returned invalid JSON: ${oneLine(view.stdout)}`;
    }
    const entries = Array.isArray(parsed) ? parsed : [parsed];
    const item = entries.find((entry) => entry?.name === target);
    if (!item) {
      return `${viewLabel} did not return item "${target}"`;
    }
    const files = Array.isArray(item.files) ? item.files : [];
    if (files.length === 0) {
      return `${viewLabel} returned no files`;
    }
    if (
      !files.every(
        (file) =>
          typeof file?.content === "string" && file.content.trim().length > 0,
      )
    ) {
      return `${viewLabel} returned a file without content`;
    }
  }
  return null;
}

const registry = readRegistry();
const components = registry.items.filter((item) => item.type === "registry:ui");

let server;
let tempDir;
try {
  if (!fs.existsSync(path.join(publicDir, "r", "registry.json"))) {
    throw new Error(
      "public/r/registry.json is missing. Run bun registry:build first.",
    );
  }
  server = startServer();
  const port = server.port;
  tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "kickui-agent-check-"));
  fs.writeFileSync(
    path.join(tempDir, "components.json"),
    JSON.stringify(
      {
        $schema: "https://ui.shadcn.com/schema.json",
        style: "new-york",
        rsc: true,
        tsx: true,
        tailwind: {
          config: "",
          css: "src/app/globals.css",
          baseColor: "neutral",
          cssVariables: true,
          prefix: "",
        },
        iconLibrary: "lucide",
        aliases: {
          components: "@/components",
          utils: "@/lib/utils",
          ui: "@/components/ui",
          lib: "@/lib",
          hooks: "@/hooks",
        },
        registries: {
          "@kick-ui": `http://127.0.0.1:${port}/r/{name}.json`,
        },
      },
      null,
      2,
    ),
  );

  let failures = 0;
  const results = new Array(components.length);
  let nextIndex = 0;
  async function worker() {
    while (nextIndex < components.length) {
      const index = nextIndex++;
      results[index] = await checkComponent(components[index].name, tempDir);
    }
  }
  await Promise.all(
    Array.from({ length: Math.min(4, components.length) }, () => worker()),
  );

  for (let index = 0; index < components.length; index++) {
    const item = components[index];
    const problem = results[index];
    if (problem) {
      failures += 1;
      console.error(`✗ ${item.name}: ${problem}`);
    } else {
      console.log(`✓ ${item.name}`);
    }
  }

  if (failures > 0) {
    console.error(
      `\n✗ ${failures} of ${components.length} components failed the agent check.`,
    );
    process.exitCode = 1;
  } else {
    console.log(
      `✓ Agent check passed: ${components.length} components searchable and viewable through the shadcn CLI`,
    );
  }
} catch (error) {
  console.error(`✗ Agent check failed: ${error.message}`);
  process.exitCode = 1;
} finally {
  if (server) server.stop(true);
  if (tempDir) {
    await fs.promises
      .rm(tempDir, {
        recursive: true,
        force: true,
        maxRetries: 10,
        retryDelay: 100,
      })
      .catch(() => {});
  }
}
