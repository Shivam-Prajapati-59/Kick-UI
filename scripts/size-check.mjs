#!/usr/bin/env node

/**
 * JavaScript size limits. Fails when something grows past its limit in
 * scripts/size-limits.json.
 *
 *   bun run size:check                       every registry item, no build needed
 *   bun run size:check https://<deployment>  scripts loaded by key pages
 *   add --update to save new limits (current size + 10%)
 *
 * Sizes are gzipped. Items include their npm packages except React and Next.
 */
import fs from "fs";
import path from "path";
import { gzipSync } from "zlib";
import { isAddon, readRegistry, root } from "./lib/docs.mjs";

const LIMITS_PATH = path.join(root, "scripts", "size-limits.json");
const PAGES = ["/", "/components", "/components/snap-swap", "/changelog"];

const args = process.argv.slice(2);
const update = args.includes("--update");
const baseUrl = args.find((arg) => /^https?:/.test(arg));

const kb = (code) => gzipSync(code).length / 1024;

async function itemSize(item) {
  const entry =
    item.files.find((file) => path.parse(file.path).name === item.name) ??
    item.files[0];
  const result = await Bun.build({
    entrypoints: [path.join(root, entry.path)],
    minify: true,
    splitting: true,
    target: "browser",
    define: { "process.env.NODE_ENV": '"production"' },
    // Add-ons are measured on their own code; provider packages are external.
    ...(isAddon(item)
      ? { packages: "external" }
      : {
          external: ["react", "react/*", "react-dom", "react-dom/*", "next/*"],
        }),
  });
  let total = 0;
  for (const output of result.outputs) {
    if (output.kind !== "asset") total += kb(await output.arrayBuffer());
  }
  return total;
}

async function fetchOk(url) {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`${url} returned ${response.status}`);
  return response;
}

async function pageSize(page) {
  const html = await (await fetchOk(new URL(page, baseUrl))).text();
  const scripts = new Set(
    [...html.matchAll(/<script\b[^>]*>/g)]
      // Polyfills that modern browsers skip.
      .filter(([tag]) => !/\bnomodule\b/i.test(tag))
      .map(([tag]) => tag.match(/\bsrc="([^"]*\/_next\/[^"]+)"/)?.[1])
      .filter(Boolean),
  );
  if (scripts.size === 0) throw new Error(`${page} has no Next.js scripts`);
  const sizes = await Promise.all(
    [...scripts].map(async (src) =>
      kb(await (await fetchOk(new URL(src, baseUrl))).arrayBuffer()),
    ),
  );
  return sizes.reduce((sum, size) => sum + size, 0);
}

const limits = JSON.parse(fs.readFileSync(LIMITS_PATH, "utf8"));
const group = baseUrl ? "pages" : "items";
const sizes = {};
if (baseUrl) {
  for (const page of PAGES) sizes[page] = await pageSize(page);
} else {
  for (const item of readRegistry().items)
    sizes[item.name] = await itemSize(item);
}

if (update) {
  limits[group] = Object.fromEntries(
    Object.entries(sizes).map(([name, size]) => [name, Math.ceil(size * 1.1)]),
  );
  fs.writeFileSync(LIMITS_PATH, `${JSON.stringify(limits, null, 2)}\n`);
  console.log(`✓ Saved ${Object.keys(sizes).length} ${group} limits`);
  process.exit(0);
}

let failed = 0;
for (const [name, size] of Object.entries(sizes)) {
  const limit = limits[group][name];
  if (limit !== undefined && size <= limit) continue;
  failed++;
  console.error(
    limit === undefined
      ? `✗ ${name} is ${size.toFixed(1)} KB and has no limit yet.`
      : `✗ ${name} is ${size.toFixed(1)} KB, over its ${limit} KB limit.`,
  );
}

if (failed > 0) {
  console.error(
    "\nMake it smaller. If the extra size is worth it, rerun with --update and say why in the PR.",
  );
  process.exit(1);
}
const largest = Object.entries(sizes).sort((a, b) => b[1] - a[1])[0];
console.log(
  `✓ ${Object.keys(sizes).length} ${group} within their JavaScript limits (largest: ${largest[0]}, ${largest[1].toFixed(1)} KB)`,
);
