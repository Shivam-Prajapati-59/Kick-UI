# Contributing to Kick UI

Thanks for your interest in contributing! This guide covers everything you
need to add a component or fix a bug.

## Prerequisites

- Node.js 20+ (Node 24 recommended)
- [Bun](https://bun.sh) 1.3+ (CI pins `bun@1.3.14`)

```bash
git clone <your-fork>
cd kick-ui
bun install
bun dev
```

## Adding a component

The registry folder is the **single source of truth** — components are never
copied into `src/components/ui`.

1. **Create the source file**
   `registry/new-york/components/<name>/<name>.tsx`

   Requirements:
   - `"use client"` if the component uses hooks, motion, or browser APIs.
   - Accept `className?: string`, forward it with `cn()` from `@/lib/utils`.
   - Spread remaining props onto the root element where sensible.
   - Use design tokens (`bg-card`, `text-muted-foreground`, `var(--primary)`)
     — never hardcode palette hexes.

- Respect `prefers-reduced-motion` via `useReducedMotion()` for any
  autoplaying or infinite animation (see `scramble-text.tsx` for the
  reference implementation).
- Keep demo data in the demo module (`src/demos/<name>.tsx`), not in
  the distributable source.

2. **Create the demo module** at `src/demos/<name>.tsx` with a default
   export rendering a representative example. The filename must match the
   registry name exactly — `docs:build` generates the preview map from
   this directory, so there is no map to edit by hand.

3. **Write the docs page** at
   `content/components/<category>/<name>.mdx` with frontmatter:
   `title`, `description`, `category`, `usage`, `props`.
   No `demo` field: the preview is derived from the filename. The build
   validates all of it, and `registry:check` verifies the
   registry/doc/demo identity in both directions.

4. **Register the item** in `registry.json`: name, type
   `registry:ui` (installs into `components/ui`, matching the docs imports),
   files path, and any extra `dependencies`
   (npm deps are otherwise auto-detected from imports by the build).

5. **Verify**: `bun run registry:check && bun run size:check && bun docs:build &&
bun registry:build && bun lint && bun typecheck && bun run test:unit`.
   Generated outputs under `public/r/` and `src/generated/` must be
   committed.

## Agent-ready checklist

Coding agents (the shadcn MCP, the shadcn CLI, `llms.txt`, and the agent
skill) find, install and use components through the registry. Work
through this list in order before opening a PR. Each box says why it
matters. The full list applies to `registry:ui` components.
Templates (`registry:block`) only need the two boxes marked (template),
because they have no usage example.

### Before you build

- [ ] Propose a new component in a GitHub Discussion before opening a
      PR, so nobody builds something the maintainer does not want.

### 1. registry.json entry

- [ ] Add the item with `name`, `type` (`registry:ui`), `files` paths and
      `categories`, so the shadcn CLI can install it and the docs site can
      file it under the right category.
- [ ] Add-ons use `type: "registry:hook"` with `title`, `description` and
      `meta.requires` in `registry.json`, need no doc, demo or example, and
      list only hand-declared `dependencies`.
- [ ] When setup is needed, add the install-time `docs` note on the item,
      for example the `images.remotePatterns` host for `next/image` logos
      (template: required), so agents tell users what to configure after
      install.

### 2. Component source and JSDoc

- [ ] Export the public props type (`FooProps`) and give each member a
      one-line JSDoc comment, including `@default` for optional members that
      have a default value, so agents can pass props without reading the
      whole file.
- [ ] Export and document the data types users build themselves (token,
      item, quote shapes), so agents can construct valid data for props like
      `tokens` or `items`.
- [ ] Never set fonts, so the component inherits the host app's font.
- [ ] Use design tokens (`bg-card`, `var(--primary)`), never palette
      hexes, so the component follows the host app's theme.
- [ ] Honour `prefers-reduced-motion` for autoplaying or infinite
      motion, so users who ask for less motion get it.

### 3. MDX page (`content/components/<category>/<name>.mdx`)

- [ ] `title` and `description`: the description runs 80 to 200
      characters, says what the component is and its main abilities, and
      uses words people search for (template: required), so agents and
      search engines know when to offer it.
- [ ] The props table matches the code: same names, types, defaults and
      behaviour, so agents never follow a stale row.
- [ ] The `usage:` snippet is copy-paste safe: full `https://` image URLs
      (never root-relative paths like `"/x.png"` or `/assets/...`), imports
      only from `@/components/ui/...`, any placeholder call (wallet,
      backend, handler) defined as a small stub, obviously fake data, and it
      exports a component (`export function` or `export default`), because
      it ships as the `<name>-demo` registry example the shadcn MCP serves.
- [ ] `usageDescription` states in one sentence what the example shows,
      written like "Example showing a swap panel with SOL and USDC, live
      price and a swap handler.", because it becomes the `<name>-demo`
      registry item description (without it the build falls back to "Usage
      example for <Title>.").
- [ ] Complex widgets may add `moreExamples`, a list of
      `{ description, code }` entries; each becomes `<name>-demo-2`,
      `<name>-demo-3`, ... under the same rules as the `usage:` snippet
      (controlled, loading state and custom theme are good variants).
      Nobody has to add them now.

### 4. Rebuild

- [ ] Run `bun registry:build` then `bun docs:build` after any source or
      MDX edit and commit the generated outputs, so `public/r/*.json` and
      `src/generated/*` match the source.

### 5. Checks

- [ ] `bun run registry:check` passes. It hard-errors on: usage snippets
      with root-relative asset paths (full https URLs only);
      `@/components/ui/<x>` imports in a usage snippet that are not a file
      of that registry item, another Kick UI registry item, or a known
      shadcn primitive; usage snippets that do not export a component; item
      descriptions outside 80 to 200 characters.
- [ ] The `registry:check` JSDoc warning is understood: an exported
      `*Props` member in a component's entry file without a JSDoc comment
      is printed but does not fail the check (members are resolved with the
      TypeScript compiler API, so props that come from built-in types like
      `ButtonHTMLAttributes` are not reported).
- [ ] `bun registry:agent-check` passes. It serves `public/r` locally,
      then for every component uses the real shadcn CLI
      (`node_modules/.bin/shadcn`) the way the shadcn MCP does:
      `search @kick-ui -q <name>-demo` finds the example, and
      `view @kick-ui/<name>` and `view @kick-ui/<name>-demo` return files
      with content. It fails with a clear per-item message and runs inside
      `test:registry`.
- [ ] `bun run test` passes. It is the PR gate (there is no GitHub CI)
      and runs `test:registry` (lint, typecheck, docs:check, registry:check,
      size:check, registry:agent-check) then `test:unit`.

## Using AI coding agents

- Read `CONTEXT.md` first, then the Agent-ready checklist above for any
  component, prop, MDX or usage-snippet change.
- The filename is the identity: the `registry.json` item,
  `content/components/<cat>/<name>.mdx`, `src/demos/<name>.tsx`, and
  `registry/new-york/components/<name>/<name>.tsx` share one name.
- Demo data in `src/demos/` is always fake.
- No Radix `asChild` in registry source.
- Split files past ~800 lines into `<name>-<part>.tsx`.

## Checks performed on every PR

- ESLint (`bun lint`) and TypeScript strict (`bun typecheck`)
- Pipeline consistency (`bun run registry:check`, no writes). Hard
  errors: usage snippets with root-relative asset paths (full https
  URLs only); `@/components/ui/<x>` imports in a usage snippet that are
  not a file of that registry item, another Kick UI registry item, or a
  known shadcn primitive; usage snippets that do not export a component;
  item descriptions outside 80 to 200 characters. Warning only (prints,
  does not fail): an exported `*Props` member in a component entry file
  without a JSDoc comment (resolved with the TypeScript compiler API, so
  members from built-in types like `ButtonHTMLAttributes` are not
  reported).
- Safari support (part of `registry:check`): fails on code that breaks in
  Safari, such as `userSelect` without `webkitUserSelect`. It reads the source,
  so it cannot see rendering bugs; look at new components on an iPhone or Mac.
- JavaScript size (`bun run size:check`): fails when an item grows past its
  limit in `scripts/size-limits.json`. New items need a limit: run it with
  `--update`, then commit only the lines you meant to change. After a deploy,
  `bun run size:check https://www.kickui.xyz` checks the key pages.
- Agent installability (`bun registry:agent-check`, part of
  `bun run test:registry`): serves `public/r` locally and uses the real
  shadcn CLI (`node_modules/.bin/shadcn`) the way the shadcn MCP does:
  `search @kick-ui -q <name>-demo` finds the example, and
  `view @kick-ui/<name>` and `view @kick-ui/<name>-demo` return files
  with content. Fails with a clear per-item message.
- Docs index freshness (`bun docs:check`)
- Registry output consistency (`bun registry:build` + git diff)
- Pipeline unit tests (`bun run test:unit`)
- `bun run test` is the PR gate: `test:registry` (lint, typecheck,
  docs:check, registry:check, size:check, registry:agent-check) then
  `test:unit`. There is no GitHub CI.
- SEO regression suite against a running dev server (`bun run test:seo`
  with `bun dev` up on localhost:3000)

Before deploying registry changes, run `bun run registry:install-check` (slow: scaffolds a fresh Next.js app, then renders every component demo in headless Chrome/Edge and checks for errors; needs network).

## License

By contributing you agree your contributions are licensed under the
MIT License found in [LICENSE](./LICENSE).
