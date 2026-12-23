/**
 * Pure pipeline-consistency checks (no filesystem access).
 * Imported by scripts/registry-check.mjs and by tests/.
 * Every function takes plain data and returns a list of human-readable
 * error strings (empty = pass). Error messages name the drifted maps so
 * the fix is obvious without re-running the investigation.
 */

function duplicates(values) {
  const seen = new Set();
  const repeated = new Set();
  for (const value of values) {
    if (seen.has(value)) repeated.add(value);
    seen.add(value);
  }
  return [...repeated].sort();
}

/**
 * Duplicate names collapse silently inside Sets, so membership checks
 * below would pass over ambiguous input (e.g. docSlugs
 * ["pill-card", "pill-card"] matching one registry item). Reject them
 * first, naming the map each duplicate came from.
 */
export function checkDuplicates({ registryNames, docSlugs, demoNames }) {
  const errors = [];
  const sources = [
    ["registry item", registryNames, 'registry.json "items"'],
    ["doc slug", docSlugs, "content/**"],
    ["demo", demoNames, "src/demos"],
  ];
  for (const [label, values, hint] of sources) {
    for (const name of duplicates(values ?? [])) {
      errors.push(
        `duplicate ${label} "${name}" in ${hint}. Names must be unique before membership checks run.`,
      );
    }
  }
  return errors;
}

export function checkIdentity({ registryNames, docSlugs, demoNames }) {
  const errors = [];
  const registry = new Set(registryNames);
  const docs = new Set(docSlugs);
  const demos = new Set(demoNames);

  for (const name of registry) {
    if (!docs.has(name)) {
      errors.push(
        `registry item "${name}" has no doc (expected content/**/${name}.mdx).`,
      );
    }
    if (!demos.has(name)) {
      errors.push(
        `registry item "${name}" has no demo (expected src/demos/${name}.tsx with a default export).`,
      );
    }
  }
  for (const demo of demos) {
    if (!docs.has(demo)) {
      errors.push(
        `demo "${demo}" has no doc (expected content/**/${demo}.mdx).`,
      );
    }
  }
  for (const slug of docs) {
    if (!registry.has(slug)) {
      errors.push(
        `doc "${slug}" has no registry item. Add the source + registry.json entry, or remove the doc.`,
      );
    }
  }
  return errors;
}

export function checkArtifacts({ registryNames, publicNames }) {
  const errors = [];
  const built = new Set(publicNames);
  for (const name of registryNames) {
    if (!built.has(name)) {
      errors.push(
        `registry item "${name}" has no built artifact (run bun registry:build and commit public/r/${name}.json).`,
      );
    }
  }
  const declared = new Set(registryNames);
  for (const name of publicNames) {
    const exampleOf = /^(.+)-demo(?:-\d+)?$/.exec(name)?.[1] ?? null;
    if (!declared.has(name) && !(exampleOf && declared.has(exampleOf))) {
      errors.push(
        `orphan artifact "public/r/${name}.json" has no registry item. Delete it or re-add the item to registry.json.`,
      );
    }
  }
  return errors;
}

export function checkDescriptions({ items }) {
  const errors = [];
  for (const { name, description } of items) {
    const length =
      typeof description === "string" ? description.trim().length : 0;
    if (length < 80 || length > 200) {
      errors.push(
        `"${name}" description is ${length} characters; it must be 80-200 so agents can tell what the component does.`,
      );
    }
  }
  return errors;
}

// Names under https://ui.shadcn.com/r that snippets may install as bare deps.
const SHADCN_PRIMITIVES = new Set([
  "accordion",
  "alert",
  "alert-dialog",
  "aspect-ratio",
  "avatar",
  "badge",
  "breadcrumb",
  "button",
  "button-group",
  "calendar",
  "card",
  "carousel",
  "chart",
  "checkbox",
  "collapsible",
  "combobox",
  "command",
  "context-menu",
  "dialog",
  "drawer",
  "dropdown-menu",
  "empty",
  "field",
  "hover-card",
  "input",
  "input-group",
  "input-otp",
  "item",
  "kbd",
  "label",
  "menubar",
  "native-select",
  "navigation-menu",
  "pagination",
  "popover",
  "progress",
  "radio-group",
  "resizable",
  "scroll-area",
  "select",
  "separator",
  "sheet",
  "sidebar",
  "skeleton",
  "slider",
  "sonner",
  "spinner",
  "switch",
  "table",
  "tabs",
  "textarea",
  "toggle",
  "toggle-group",
  "tooltip",
]);

const ASSET_EXTENSION =
  /\.(?:png|jpe?g|gif|svg|webp|avif|ico|mp4|webm|mov|mp3|wav|ogg|woff2?|ttf|otf)$/i;

function hasRootRelativeAssetPath(code) {
  for (const match of code.matchAll(/(["'`])(\/[^"'`]*)\1/g)) {
    const value = match[2];
    if (value.startsWith("//")) continue;
    const pathPart = value.split(/[?#]/)[0];
    if (
      ["/assets/", "/images/", "/img/", "/fonts/", "/media/", "/videos/"].some(
        (dir) => pathPart.startsWith(dir),
      ) ||
      ASSET_EXTENSION.test(pathPart)
    ) {
      return value;
    }
  }
  return null;
}

/**
 * Hard rules for usage snippets (and each moreExamples[].code):
 * full https asset URLs only, imports resolve to own files / Kick UI items /
 * shadcn primitives, and the snippet exports a component.
 * Each snippet: { itemName, label, code, itemFiles }.
 */
export function checkSnippets({ snippets, registryNames }) {
  const errors = [];
  const knownItems = new Set(registryNames);
  for (const { itemName, label, code, itemFiles } of snippets) {
    const where = `${itemName} ${label} snippet`;
    const assetPath = hasRootRelativeAssetPath(code);
    if (assetPath) {
      errors.push(
        `${where} uses root-relative asset path "${assetPath}". Use a full https URL so the example works in any app.`,
      );
    }
    const ownFiles = new Set(itemFiles);
    for (const match of code.matchAll(/["']@\/components\/ui\/([^"']+)["']/g)) {
      const imported = match[1];
      if (
        !ownFiles.has(imported) &&
        !knownItems.has(imported) &&
        !SHADCN_PRIMITIVES.has(imported)
      ) {
        errors.push(
          `${where} imports "@/components/ui/${imported}", which is not one of its files, another Kick UI item, or a shadcn primitive.`,
        );
      }
    }
    if (!/\bexport\s+(?:default\b|function\b|async\s+function\b)/.test(code)) {
      errors.push(
        `${where} must export a component (use \`export function\` or \`export default\`).`,
      );
    }
  }
  return errors;
}

// Things Safari lacks or needs a prefix for, that break something when used
// alone. Support data: github.com/mdn/browser-compat-data (2026-12).
const SAFARI_RULES = [
  {
    use: /\buserSelect\s*[:=]/,
    safe: /webkitUserSelect/i,
    fix: "Safari before 27.3 needs webkitUserSelect",
  },
  {
    use: /\bbackdropFilter\s*[:=]/,
    safe: /webkitBackdropFilter/i,
    fix: "Safari before 18 needs WebkitBackdropFilter (Tailwind classes add it)",
  },
  {
    use: /\brequestIdleCallback\(/,
    safe: /["']requestIdleCallback["'] in |typeof [\w.]*requestIdleCallback/,
    fix: "Safari has no requestIdleCallback; check for it and fall back to setTimeout",
  },
  {
    use: /\bnavigator\.vibrate\(/,
    safe: /["']vibrate["'] in |typeof navigator\.vibrate/,
    fix: "Safari has no vibration; use navigator.vibrate?.()",
  },
  {
    use: /\bscheduler\.yield\(/,
    safe: /scheduler\?\.yield|["']scheduler["'] in /,
    fix: "Safari has no scheduler.yield; check for it first",
  },
  {
    use: /\b\w*(?:ctx|context)\w*\.filter\s*=[^=]/i,
    fix: "Safari ignores canvas filter; draw the effect another way",
  },
];

/** @param {{ files: { path: string, source: string }[] }} args */
export function checkSafari({ files }) {
  return files.flatMap(({ path, source }) =>
    SAFARI_RULES.filter(
      ({ use, safe }) => use.test(source) && !safe?.test(source),
    ).map(({ fix }) => `Safari: ${path}: ${fix}.`),
  );
}

export function checkDemoDefaultExports({ files }) {
  return files
    .filter((file) => !file.hasDefaultExport)
    .map(
      (file) =>
        `demo "src/demos/${file.name}.tsx" has no default export. The generated demo map requires one default export per file.`,
    );
}

/**
 * @param {{ registryHomepage: string, siteHomepage: string | undefined, componentsJsonUrl?: string }} args
 */
export function checkHomepage({
  registryHomepage,
  siteHomepage,
  componentsJsonUrl = undefined,
}) {
  const errors = [];
  if (registryHomepage !== siteHomepage) {
    errors.push(
      `homepage drift: registry.json says "${registryHomepage}" but src/lib/site-config.ts says "${siteHomepage}". Keep SITE_CONFIG.url in sync.`,
    );
  }
  if (componentsJsonUrl) {
    const templateOrigin = new URL(
      componentsJsonUrl.replace("{name}", "placeholder"),
    ).origin;
    if (templateOrigin !== registryHomepage) {
      errors.push(
        `components.json registry template points at "${templateOrigin}" but registry.json homepage is "${registryHomepage}". Keep them on one domain.`,
      );
    }
  }
  return errors;
}
