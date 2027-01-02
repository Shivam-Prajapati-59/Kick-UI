#!/usr/bin/env node

/**
 * Build script for the shadcn registry.
 *
 * Reads registry.json, resolves each component's source file,
 * and generates the corresponding JSON in public/r/.
 *
 * Hardening added:
 *  - npm dependencies are auto-derived from real import statements.
 *  - registryDependencies are auto-detected from "@/components/ui/*" imports.
 *  - Generated items are validated against the official shadcn schema.
 *  - Stale JSON files are pruned from public/r.
 *  - Missing files fail with a friendly, component-scoped message.
 */

import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import matter from "gray-matter";
import { registryItemSchema, registrySchema } from "shadcn/schema";
import { componentDocSchema } from "../src/lib/component-doc-schema.ts";
import { findDocPath, isAddon } from "./lib/docs.mjs";
import { checkSnippets } from "./lib/verify.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, "..");

const registryConfig = JSON.parse(
  fs.readFileSync(path.join(root, "registry.json"), "utf-8"),
);

const OWN_ITEMS = new Set(registryConfig.items.map((item) => item.name));
const OUT_DIR = path.join(root, "public", "r");
fs.mkdirSync(OUT_DIR, { recursive: true });

// Framework/builtin packages every React project already provides.
const EXCLUDED_DEPS = new Set(["react", "react-dom", "next"]);
const EXCLUDED_PREFIXES = ["@/", "@registry/", "./", "../"];

/** Extract bare npm package names from import statements. */
function extractDependencies(source) {
  const specifiers = new Set();
  const patterns = [
    /(?:^|\n)\s*import\s+(?:[\s\S]*?)\s+from\s+["']([^"']+)["']/g,
    /(?:^|\n)\s*import\s+["']([^"']+)["']/g,
    /\bimport\(\s*["']([^"']+)["']\s*\)/g,
    /\brequire\(\s*["']([^"']+)["']\s*\)/g,
  ];
  for (const pattern of patterns) {
    for (const match of source.matchAll(pattern)) {
      specifiers.add(match[1]);
    }
  }

  const packages = new Set();
  for (const specifier of specifiers) {
    if (EXCLUDED_PREFIXES.some((p) => specifier.startsWith(p))) continue;
    if (specifier === "next" || specifier.startsWith("next/")) continue;
    if (EXCLUDED_DEPS.has(specifier)) continue;
    // Reduce subpath imports to their bare package name.
    const parts = specifier.split("/");
    const pkg =
      specifier.startsWith("@") && parts.length > 1
        ? parts.slice(0, 2).join("/")
        : parts[0];
    packages.add(pkg);
  }
  return [...packages];
}

/** Detect shadcn ui primitives used via the app alias. */
function extractRegistryDependencies(source) {
  const names = new Set();
  for (const match of source.matchAll(
    /["']@\/components\/ui\/([a-z0-9-]+)["']/g,
  )) {
    names.add(match[1]);
  }
  return [...names];
}

const registryItems = [];
const generatedExamples = new Set();

for (const item of registryConfig.items) {
  try {
    const addon = isAddon(item);
    let doc = null;
    let title;
    let description;
    let category;
    if (addon) {
      if (typeof item.title !== "string" || !item.title.trim()) {
        throw new Error(
          `Add-on "${item.name}" needs a non-empty "title" in registry.json (add-ons have no MDX doc).`,
        );
      }
      if (typeof item.description !== "string" || !item.description.trim()) {
        throw new Error(
          `Add-on "${item.name}" needs a non-empty "description" in registry.json (add-ons have no MDX doc).`,
        );
      }
      title = item.title;
      description = item.description;
    } else {
      const docPath = findDocPath(item.name);
      if (!docPath) {
        throw new Error(
          `Missing MDX documentation file "${item.name}.mdx" under content/components/.`,
        );
      }
      const { data } = matter(fs.readFileSync(docPath, "utf-8"));
      doc = componentDocSchema.parse(data);
      if (item.type === "registry:ui" && !doc.usage?.trim()) {
        throw new Error(
          `registry:ui item "${item.name}" has an empty usage snippet in "${path.relative(root, docPath)}". Add a usage example to its doc frontmatter.`,
        );
      }
      title = doc.title;
      description = doc.description;
      category = doc.category;
    }

    const sources = [];
    let detectedDeps = new Set();
    let detectedRegistryDeps = new Set();
    for (const file of item.files) {
      const absPath = path.join(root, file.path);
      let content;
      try {
        content = fs.readFileSync(absPath, "utf-8").replace(/\r\n?/g, "\n");
      } catch {
        throw new Error(
          `Registry item "${item.name}" declares missing file "${file.path}".`,
        );
      }
      sources.push({ ...file, content });
      extractDependencies(content).forEach((d) => detectedDeps.add(d));
      extractRegistryDependencies(content).forEach((d) =>
        detectedRegistryDeps.add(d),
      );
    }

    const declaredDeps = item.dependencies ?? [];
    if (addon) {
      const allowedDeps = new Set([
        ...declaredDeps,
        ...(item.meta?.requires ?? []),
      ]);
      for (const dep of detectedDeps) {
        if (!allowedDeps.has(dep)) {
          throw new Error(
            `Add-on "${item.name}" imports package "${dep}" that is in neither "dependencies" nor "meta.requires" in registry.json.`,
          );
        }
      }
    }
    // A declared version ("recharts@^3") replaces the detected bare name.
    for (const dep of declaredDeps) {
      const at = dep.lastIndexOf("@");
      if (at > 0) detectedDeps.delete(dep.slice(0, at));
    }
    // Merge hand-declared + auto-detected dependencies. Add-ons stay
    // hand-declared only so provider packages are never reinstalled.
    const dependencies = (
      addon
        ? [...new Set(declaredDeps)]
        : [...new Set([...declaredDeps, ...detectedDeps])]
    ).sort();
    // Type packages (e.g. @types/three) are declared by hand; imports can't
    // reveal them.
    const devDependencies = [...new Set(item.devDependencies ?? [])].sort();
    // Bare names resolve against the shadcn registry, so our own items need
    // a full URL to ours; shadcn primitives (button, ...) stay bare.
    const registryDependencies = [
      ...new Set(
        [...(item.registryDependencies ?? []), ...detectedRegistryDeps].map(
          (dep) =>
            OWN_ITEMS.has(dep)
              ? `${registryConfig.homepage}/r/${dep}.json`
              : dep,
        ),
      ),
    ].sort();

    const output = {
      $schema: "https://ui.shadcn.com/schema/registry-item.json",
      name: item.name,
      title,
      description,
      ...(item.categories?.length > 0 ? { categories: item.categories } : {}),
      ...(item.docs ? { docs: item.docs } : {}),
      ...(item.meta ? { meta: item.meta } : {}),
      dependencies,
      ...(devDependencies.length > 0 ? { devDependencies } : {}),
      ...(registryDependencies.length > 0 ? { registryDependencies } : {}),
      files: sources,
      type: item.type,
    };

    const outPath = path.join(OUT_DIR, `${item.name}.json`);

    // Validate against the official shadcn schema before writing.
    const parsed = registryItemSchema.safeParse(output);
    if (!parsed.success) {
      throw new Error(
        `Generated JSON failed shadcn registry-item schema validation: ${parsed.error.issues
          .slice(0, 3)
          .map((i) => `${i.path.join(".")}: ${i.message}`)
          .join("; ")}`,
      );
    }

    fs.writeFileSync(outPath, JSON.stringify(output, null, 2));
    console.log(`✓ Generated ${item.name}.json`);

    registryItems.push({
      name: item.name,
      type: item.type,
      title,
      description,
      ...(category ? { category } : {}),
      ...(item.categories?.length > 0 ? { categories: item.categories } : {}),
      ...(item.docs ? { docs: item.docs } : {}),
      ...(item.meta ? { meta: item.meta } : {}),
      dependencies,
      ...(devDependencies.length > 0 ? { devDependencies } : {}),
      ...(registryDependencies.length > 0 ? { registryDependencies } : {}),
      files: item.files,
    });

    if (item.type === "registry:ui") {
      // Sibling component files install flat, so they are not registry deps.
      const siblingFiles = new Set(
        item.files.map((file) =>
          path.basename(file.path, path.extname(file.path)),
        ),
      );
      const examples = [
        {
          name: `${item.name}-demo`,
          description:
            doc.usageDescription?.trim() || `Usage example for ${doc.title}.`,
          content: doc.usage,
          label: "usage",
        },
        ...doc.moreExamples.map((example, index) => ({
          name: `${item.name}-demo-${index + 2}`,
          description: example.description,
          content: example.code,
          label: `moreExamples[${index}]`,
        })),
      ];
      const snippetErrors = checkSnippets({
        snippets: examples.map((example) => ({
          itemName: item.name,
          label: example.label,
          code: example.content,
          itemFiles: [...siblingFiles],
        })),
        registryNames: [...OWN_ITEMS],
      });
      if (snippetErrors.length > 0) {
        throw new Error(snippetErrors.join(" "));
      }
      for (const example of examples) {
        const exampleRel = `registry/new-york/examples/${example.name}.tsx`;
        const exampleContent = example.content.replace(/\r\n?/g, "\n");
        const exampleDeps = extractDependencies(exampleContent);
        const exampleRegistryDeps = [
          ...new Set(
            [
              `${registryConfig.homepage}/r/${item.name}.json`,
              ...extractRegistryDependencies(exampleContent).filter(
                (dep) => !siblingFiles.has(dep),
              ),
            ].map((dep) =>
              OWN_ITEMS.has(dep)
                ? `${registryConfig.homepage}/r/${dep}.json`
                : dep,
            ),
          ),
        ].sort();
        const exampleOutput = {
          $schema: "https://ui.shadcn.com/schema/registry-item.json",
          name: example.name,
          title: `${doc.title} example`,
          description: example.description,
          dependencies: exampleDeps,
          registryDependencies: exampleRegistryDeps,
          files: [
            {
              path: exampleRel,
              type: "registry:example",
              content: exampleContent,
            },
          ],
          type: "registry:example",
        };
        const exampleParsed = registryItemSchema.safeParse(exampleOutput);
        if (!exampleParsed.success) {
          throw new Error(
            `Generated example JSON failed shadcn registry-item schema validation: ${exampleParsed.error.issues
              .slice(0, 3)
              .map((i) => `${i.path.join(".")}: ${i.message}`)
              .join("; ")}`,
          );
        }
        fs.writeFileSync(
          path.join(OUT_DIR, `${example.name}.json`),
          JSON.stringify(exampleOutput, null, 2),
        );
        console.log(`✓ Generated ${example.name}.json`);
        registryItems.push({
          name: example.name,
          type: "registry:example",
          title: exampleOutput.title,
          description: exampleOutput.description,
          dependencies: exampleDeps,
          registryDependencies: exampleRegistryDeps,
          files: [{ path: exampleRel, type: "registry:example" }],
        });
        generatedExamples.add(`${example.name}.json`);
      }
    }
  } catch (error) {
    console.error(`✗ ${item.name}: ${error.message}`);
    process.exitCode = 1;
  }
}

if (process.exitCode === 1) {
  throw new Error("Registry build failed. Fix the errors above and re-run.");
}

// Write the collection index
const registryIndex = {
  $schema: "https://ui.shadcn.com/schema/registry.json",
  name: registryConfig.name,
  homepage: registryConfig.homepage,
  items: registryItems,
};

const indexParsed = registrySchema.safeParse(registryIndex);
if (!indexParsed.success) {
  throw new Error(
    `Registry index failed shadcn schema validation: ${indexParsed.error.issues
      .slice(0, 3)
      .map((i) => `${i.path.join(".")}: ${i.message}`)
      .join("; ")}`,
  );
}

fs.writeFileSync(
  path.join(OUT_DIR, "registry.json"),
  JSON.stringify(registryIndex, null, 2),
);
console.log(`✓ Generated registry.json with ${registryItems.length} items`);

// Prune stale JSON artifacts (e.g. components removed from registry.json).
const expected = new Set([
  ...registryConfig.items.map((item) => `${item.name}.json`),
  ...generatedExamples,
  "registry.json",
]);
let pruned = 0;
for (const entry of fs.readdirSync(OUT_DIR)) {
  if (entry.endsWith(".json") && !expected.has(entry)) {
    fs.unlinkSync(path.join(OUT_DIR, entry));
    console.log(`✓ Pruned stale ${entry}`);
    pruned += 1;
  }
}
if (pruned === 0) console.log("✓ No stale registry artifacts");
