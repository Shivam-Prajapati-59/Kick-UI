# New component checklist

Work through this in order. For setup and pull requests, see the
[contributing guide](../CONTRIBUTING.md).

Coding agents (the shadcn MCP, the shadcn CLI, `llms.txt` and the agent skill)
find, install and use components through the registry, so many of these boxes
exist to help them too. The full list applies to `registry:ui` components.
Templates (`registry:block`) only need the boxes marked (template) in parts 2
and 4, because they have no usage example.

## Before you build

- [ ] [Share the idea in an issue](https://github.com/Shivam-Prajapati-59/Kick-UI/issues/new?template=component_idea.yml)
      and wait for a yes, so nobody builds something that will not be merged.
- [ ] Pick one name. The filename is the identity: the `registry.json` item,
      `content/components/<category>/<name>.mdx`, `src/demos/<name>.tsx` and
      `registry/new-york/components/<name>/<name>.tsx` all share it.

## 1. The component

`registry/new-york/components/<name>/<name>.tsx` is the single source of truth.
Components are never copied into `src/components/ui`.

- [ ] It starts with `"use client"` if it uses hooks, motion or browser APIs.
- [ ] It accepts `className?: string`, merges it with `cn()` from `@/lib/utils`,
      and spreads the remaining props onto the root element where that makes
      sense.
- [ ] It uses design tokens (`bg-card`, `text-muted-foreground`,
      `var(--primary)`), never palette hexes, so it follows the host app's theme.
- [ ] It never sets fonts, so it inherits the host app's font.
- [ ] It respects `prefers-reduced-motion` with `useReducedMotion()` for any
      autoplaying or infinite motion. `scramble-text.tsx` is the reference.
- [ ] It does not use Radix `asChild`.
- [ ] The public props type (`FooProps`) is exported, and each member has a
      one-line JSDoc comment, with `@default` for optional members that have a
      default, so agents can pass props without reading the whole file.
- [ ] The data types people build themselves (token, item, quote shapes) are
      exported and documented, so valid data for props like `tokens` or `items`
      is easy to make.
- [ ] Files past about 800 lines are split into `<name>-<part>.tsx`.

## 2. The `registry.json` entry

- [ ] The item has `name`, `type` (`registry:ui`, which installs into
      `components/ui`), `files` paths and `categories`, so the CLI can install it
      and the docs site can file it. npm dependencies are found from the imports
      by the build; list only extra ones.
- [ ] Add-ons use `type: "registry:hook"` with `title`, `description` and
      `meta.requires`. They need no doc, demo or example, and list only
      hand-declared `dependencies`.
- [ ] When setup is needed, the item has an install-time `docs` note, for
      example the `images.remotePatterns` host for `next/image` logos
      (template: required), so people know what to configure after install.

## 3. The demo

- [ ] `src/demos/<name>.tsx` has a default export with a typical example.
      `docs:build` makes the preview map from this folder, so there is no map to
      edit.
- [ ] Demo data (names, addresses, balances) is always fake, and lives in the
      demo, not in the component.

## 4. The docs page

`content/components/<category>/<name>.mdx`, with `title`, `description`,
`category`, `usage` and `props` in the frontmatter. There is no `demo` field:
the preview comes from the filename.

- [ ] `description` is 80 to 200 characters, says what the component is and its
      main abilities, and uses words people search for (template: required).
- [ ] The props table matches the code: same names, types, defaults and
      behaviour.
- [ ] The `usage:` snippet is safe to copy and paste, because it ships as the
      `<name>-demo` registry example that the shadcn MCP serves:
  - full `https://` image URLs, never root-relative paths like `"/x.png"` or
    `/assets/...`
  - imports only from `@/components/ui/...`
  - any placeholder call (wallet, backend, handler) defined as a small stub
  - obviously fake data
  - it exports a component (`export function` or `export default`)
- [ ] `usageDescription` says in one sentence what the example shows, like
      "Example showing a swap panel with SOL and USDC, live price and a swap
      handler." It becomes the `<name>-demo` description; without it, the build
      uses "Usage example for <Title>."
- [ ] Optional: complex widgets may add `moreExamples`, a list of
      `{ description, code }` entries. Each becomes `<name>-demo-2`,
      `<name>-demo-3` and so on, under the same rules as `usage:`. Controlled,
      loading and custom theme versions are good choices.

## 5. Rebuild

- [ ] Run `bun registry:build`, then `bun docs:build`, after any source or MDX
      edit, and commit the generated files in `public/r/`, `src/generated/`,
      `skills/` and `README.md`.

## 6. Check

- [ ] Look at it in light and dark mode, at phone and desktop width, and on an
      iPhone or Mac if you can: the Safari check reads code and cannot see
      drawing bugs.
- [ ] `bun run test` passes. It is the gate for every pull request, because
      there is no GitHub CI yet. It runs everything in this table except the
      last three rows.

| Command                          | What it checks                                                                                                                                                                                                    |
| -------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `bun lint`, `bun typecheck`      | ESLint and strict TypeScript                                                                                                                                                                                      |
| `bun docs:check`                 | The generated docs files are up to date                                                                                                                                                                           |
| `bun run registry:check`         | The name matches in the registry, docs and demo; usage snippets follow the rules in part 4; descriptions are 80 to 200 characters; no code that breaks in Safari, such as `userSelect` without `webkitUserSelect` |
| `bun run size:check`             | JavaScript size against `scripts/size-limits.json`. A new item needs a limit: run it with `--update`, then commit only the lines you meant to change                                                              |
| `bun registry:agent-check`       | The real shadcn CLI can find `<name>-demo` in search and view `@kick-ui/<name>` and `@kick-ui/<name>-demo`, the way the shadcn MCP does                                                                           |
| `bun run test:unit`              | Unit tests for the build scripts                                                                                                                                                                                  |
| `bun registry:build`             | Not a test: `git diff` should show no leftover changes after it                                                                                                                                                   |
| `bun run test:seo`               | SEO checks. Needs `bun dev` running on localhost:3000                                                                                                                                                             |
| `bun run registry:install-check` | For maintainers, before a deploy. Slow: it makes a fresh Next.js app and opens every demo in headless Chrome or Edge. Needs network                                                                               |

`registry:check` only allows `@/components/ui/<x>` imports in a usage snippet
when `<x>` is a file of that item, another Kick UI item or a known shadcn
primitive. It also warns, without failing, when an exported `*Props` member in
the entry file has no JSDoc comment. Props from built-in types like
`ButtonHTMLAttributes` are not reported.

After a deploy, `bun run size:check https://www.kickui.xyz` checks the size of
the key pages.
