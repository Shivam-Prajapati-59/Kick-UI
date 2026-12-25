#!/usr/bin/env node

/**
 * Registry consistency check. Pure verification, never writes.
 * Safe for the lint job: fails fast with messages that name the drifted maps.
 *
 * Covers identity in every direction (registry items <-> docs <-> demos),
 * per-demo default exports, built artifacts (no orphans, none missing),
 * description lengths, usage-snippet rules, homepage sync, Safari support,
 * and warns on exported *Props members missing JSDoc. Run with bun (`bun scripts/registry-check.mjs`).
 */
import fs from "fs";
import path from "path";
import matter from "gray-matter";
import ts from "typescript";
import {
  CONTENT_DIR,
  DEMOS_DIR,
  getDemoNames,
  getDocFiles,
  getPublicNames,
  isAddon,
  readComponentsJsonUrl,
  readRegistry,
  registryNames,
  root,
} from "./lib/docs.mjs";
import {
  checkArtifacts,
  checkDemoDefaultExports,
  checkDescriptions,
  checkDuplicates,
  checkHomepage,
  checkIdentity,
  checkSafari,
  checkSnippets,
} from "./lib/verify.mjs";

const registry = readRegistry();
const names = registryNames(registry);
const addonNames = new Set(
  registry.items.filter(isAddon).map((item) => item.name),
);

const docFiles = getDocFiles(CONTENT_DIR);
const docSlugs = docFiles.map((filePath) => path.basename(filePath, ".mdx"));
const docFrontmatter = new Map(
  docFiles.map((filePath) => [
    path.basename(filePath, ".mdx"),
    matter(fs.readFileSync(filePath, "utf8")).data,
  ]),
);

const snippets = [];
for (const item of registry.items) {
  if (item.type !== "registry:ui") continue;
  const doc = docFrontmatter.get(item.name);
  if (!doc) continue;
  const itemFiles = item.files.map((file) =>
    path.basename(file.path, path.extname(file.path)),
  );
  snippets.push({
    itemName: item.name,
    label: "usage",
    code: typeof doc.usage === "string" ? doc.usage : "",
    itemFiles,
  });
  const moreExamples = Array.isArray(doc.moreExamples) ? doc.moreExamples : [];
  moreExamples.forEach((example, index) => {
    snippets.push({
      itemName: item.name,
      label: `moreExamples[${index}]`,
      code: typeof example?.code === "string" ? example.code : "",
      itemFiles,
    });
  });
}

const descriptionItems = registry.items.flatMap((item) => {
  if (addonNames.has(item.name)) {
    return [{ name: item.name, description: item.description ?? "" }];
  }
  const doc = docFrontmatter.get(item.name);
  return doc ? [{ name: item.name, description: doc.description ?? "" }] : [];
});

const demoNames = getDemoNames(DEMOS_DIR);
const demoFiles = demoNames.map((name) => {
  const source = fs.readFileSync(path.join(DEMOS_DIR, `${name}.tsx`), "utf8");
  return {
    name,
    hasDefaultExport:
      /export\s+default\b/.test(source) ||
      /export\s*\{[^}]*\bdefault\b/.test(source),
  };
});

const siteConfigSource = fs.readFileSync(
  path.join(root, "src", "lib", "site-config.ts"),
  "utf8",
);
const siteHomepage = siteConfigSource.match(/^\s*url:\s*"([^"]+)"/m)?.[1];

const sourceFiles = ["registry", "src"].flatMap((directory) =>
  fs
    .readdirSync(path.join(root, directory), { recursive: true })
    .filter((file) => /\.tsx?$/.test(file))
    .map((file) => {
      const filePath = path.join(directory, file);
      return {
        path: filePath.replaceAll("\\", "/"),
        source: fs.readFileSync(path.join(root, filePath), "utf8"),
      };
    }),
);

function hasJSDocComment(node) {
  const sourceFile = node.getSourceFile();
  if (!sourceFile) return false;
  const ranges =
    ts.getLeadingCommentRanges(sourceFile.text, node.getFullStart()) ?? [];
  return ranges.some((range) => sourceFile.text.startsWith("/**", range.pos));
}

/**
 * Warning-only: every exported *Props member in a component's entry file
 * should carry a JSDoc comment so agents can explain each prop. Uses the Type
 * checker so inherited React/DOM props from node_modules are skipped.
 */
function checkPropsJSDoc() {
  const entries = registry.items
    .filter((item) => item.type === "registry:ui")
    .map((item) => {
      const entry = item.files.find(
        (file) =>
          path.basename(file.path, path.extname(file.path)) === item.name,
      );
      return entry
        ? { name: item.name, file: path.join(root, entry.path) }
        : null;
    })
    .filter(Boolean);
  if (entries.length === 0) return [];

  const tsconfig = ts.readConfigFile(
    path.join(root, "tsconfig.json"),
    ts.sys.readFile,
  );
  if (tsconfig.error) return [];
  const { options } = ts.parseJsonConfigFileContent(
    tsconfig.config,
    ts.sys,
    root,
  );
  const program = ts.createProgram(
    entries.map((entry) => entry.file),
    { ...options, incremental: false, noEmit: true, skipLibCheck: true },
  );
  const checker = program.getTypeChecker();
  const warnings = [];

  for (const entry of entries) {
    const sourceFile = program.getSourceFile(entry.file);
    const moduleSymbol = sourceFile && checker.getSymbolAtLocation(sourceFile);
    if (!moduleSymbol) continue;
    for (const symbol of checker.getExportsOfModule(moduleSymbol)) {
      const name = symbol.getName();
      if (!name.endsWith("Props")) continue;
      const resolved =
        symbol.flags & ts.SymbolFlags.Alias
          ? checker.getAliasedSymbol(symbol)
          : symbol;
      if (!(resolved.flags & ts.SymbolFlags.Type)) continue;
      const type = checker.getDeclaredTypeOfSymbol(resolved);
      for (const prop of type.getProperties()) {
        const localDeclarations = (prop.getDeclarations() ?? []).filter(
          (decl) => {
            const file = decl.getSourceFile();
            if (!file || program.isSourceFileDefaultLibrary(file)) return false;
            return !file.fileName
              .replace(/\\/g, "/")
              .includes("/node_modules/");
          },
        );
        if (localDeclarations.length === 0) continue;
        if (!localDeclarations.some(hasJSDocComment)) {
          warnings.push(
            `${entry.name}: exported ${name} member "${prop.getName()}" has no JSDoc comment.`,
          );
        }
      }
    }
  }
  return warnings;
}

const warnings = checkPropsJSDoc();

const errors = [
  ...checkDuplicates({ registryNames: names, docSlugs, demoNames }),
  ...checkIdentity({
    registryNames: names.filter((name) => !addonNames.has(name)),
    docSlugs,
    demoNames,
  }),
  ...checkDemoDefaultExports({ files: demoFiles }),
  ...checkArtifacts({ registryNames: names, publicNames: getPublicNames() }),
  ...checkHomepage({
    registryHomepage: registry.homepage,
    siteHomepage,
    componentsJsonUrl: readComponentsJsonUrl(),
  }),
  ...checkDescriptions({ items: descriptionItems }),
  ...checkSnippets({ snippets, registryNames: names }),
  ...checkSafari({ files: sourceFiles }),
];

for (const warning of warnings) console.warn(`⚠ ${warning}`);

if (errors.length > 0) {
  for (const error of errors) console.error(`✗ ${error}`);
  console.error(
    `\n${errors.length} consistency problem(s). Fix the drift above, then rebuild.`,
  );
  process.exit(1);
}

console.log(
  `✓ Registry consistent: ${names.length} items, ${docSlugs.length} docs, ${demoNames.length} demos`,
);
