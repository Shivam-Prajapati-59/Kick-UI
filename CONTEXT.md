# Kick-UI context

Kick-UI is a shadcn-compatible library of animated React modules plus the
Next.js site that documents, previews, and distributes them. Consumers
install source through the shadcn CLI (`public/r/*.json`); the site renders
docs from MDX and live previews from demo modules.

Architecture reviews and ADRs must use the glossary below. Prefer these
terms over file-level names when discussing a change; add a term here when
a change names a concept that is missing, and sharpen a term here when a
review exposes fuzziness.

## Domain glossary

- **Registry item** — one distributable module: an entry in `registry.json`
  plus its source under `registry/new-york/components/<name>/`.
- **Doc** — `content/components/<category>/<name>.mdx`: title, description,
  usage snippet, and props table. The filename is the slug.
- **Demo** — `src/demos/<name>.tsx` with a default export rendering the live
  preview for that slug.
- **Guide** — a hand-written docs page under `/docs/<slug>`, declared
  once in `src/config/docs.ts` as slug, title, description, and typed
  content sections (paragraphs with `code`/link markup, snippets,
  commands). Sidebar entries, page metadata, sitemap routes, and audit
  crawl targets all derive from it; pages themselves are metadata plus
  the shared `GuidePage` renderer.
- **Identity** — the shared name binding item, doc, and demo together. The
  filename is the truth; nothing else declares it. There is no `demo`
  field anywhere.
- **Category** — one of the canonical list in
  `src/lib/component-categories.ts`. Declared once by hand; the frontmatter
  schema and the sidebar both derive it.
- **Artifact** — built JSON under `public/r/` served to the shadcn CLI.
  Committed, never hand-edited. Dependencies are auto-detected from
  imports; stale artifacts are pruned by the build.
- **Example item** — `public/r/<name>-demo.json`, a `registry:example`
  built from a component doc's `usage` snippet for agents to read; one per
  `registry:ui` item, never installed.
- **Add-on** — a `registry:hook` item whose files install beside a component
  (for example wallet connectors) with no doc, demo, catalog card, or example.
  Its `title` and `description` come from `registry.json`; `meta.requires`
  lists host-provided packages that are never installed again.
- **Pipeline** — `scripts/build-registry.mjs` (artifacts, hardened:
  auto-deps, shadcn-schema validation, pruning),
  `scripts/build-docs.mjs` (generated index and demo map), and
  `scripts/registry-check.mjs` (bidirectional verification, never writes).
- **Generated files** — `src/generated/*` (docs index, demo map).
  Committed; CI verifies freshness.
- **Frontmatter contract** — `src/lib/component-doc-schema.ts`, the single
  zod schema for doc frontmatter. Build scripts consume it directly
  (always run scripts through `bun`, never plain `node`, so the `.ts`
  import resolves).
- **Preview** — the docs-page viewer: live demo plus usage/source tabs and
  per-manager install commands derived from a single command module.
- **Playground** — the `/playground` scratch route for manual experiments.
  Not part of distribution; nothing discovers it automatically.
- **Catalog card** — one component's tile on `/components`: a preview area,
  title and description, linking to its doc.
- **Still** — a hand-made, scaled-down picture of a component shown in its
  catalog card instead of the demo. It may react to hover, but never
  fetches data, runs timers or takes the component's props. A component
  with no still shows its live demo on purpose.
- **Template** — a full page built from Kick UI pieces, shipped as one
  registry item that installs a route page plus its section files. Its doc
  sits in the `templates` category and is listed under `/templates`, never
  among components.

## Load-bearing conventions

- Components must pass the "New component checklist" in
  `docs/adding-a-component.md`
  before a PR, so agents can find, install and use them correctly.
- Filename is truth: `<name>` must match across `registry.json`, the doc
  filename, and `src/demos/<name>.tsx`. `registry:check` enforces every
  direction, and both builds fail hard on orphans; do not add a second
  declaration of the name, and do not invent placeholder sources.
- Guide data lives in `src/config/docs.ts` only: never restate a guide
  slug, title, or description in sidebars, pages, sitemap, or audits.
- Docs install examples derive from `SITE_CONFIG.url` via
  `src/lib/cli-commands.ts`, kept in sync with `registry.json` by check.
- Pure pipeline verification lives in `scripts/lib/verify.mjs` (no
  filesystem access) so `bun test tests` covers the pipeline without a
  browser. Browser-driven suites live in `tests/e2e/` and need a running
  server.
- The docs chrome offset derives from `--navbar-height`: provider padding
  and sidebar position share the token so the columns cannot drift apart.
- ADRs live in `docs/adr/`. Record one when a review suggestion is
  rejected for a reason a future explorer would need in order not to
  re-suggest it; skip ephemeral or self-evident reasons.
