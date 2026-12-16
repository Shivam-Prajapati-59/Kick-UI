# Changelog

All notable changes to Kick UI are documented here. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project
adheres to [Semantic Versioning](https://semver.org/).

## [Unreleased]

### Added

- Registry items now have `categories` tags for shadcn MCP search, and seven
  items print a setup note after install (image hosts, Toaster, WebGL, template
  routes).
- "Add to Cursor" button on the AI agents guide (and a README link) installs
  the shadcn MCP server in Cursor with one click.
- `stacked-carousel`: drag or swipe to move between cards (a quick flick is
  enough), Left/Right arrow keys, and a pause/play button
  (`showPauseControl`, default on).
- `nft-carousel`: pause/play button for autoplay (`showPauseControl`, default
  on).
- CONTRIBUTING.md has a "Using AI coding agents" section.
- Prop comments in 10 more components, so AI agents can read what each prop
  does from the installed source.
- `stardust-button`: dark button with a rotating multicolor border, a soft halo
  and a star grid that appears and sways on hover.
- `embedded-wallet`: wallet for email or Google sign-in users with one balance
  across Solana and EVM chains, and fund, send and receive screens in a bottom
  sheet or dialog; installs as a set of `embedded-wallet-*.tsx` files.
- `gel-button`: glass button whose border swells toward the pointer, dents on
  press, and morphs into a spinner and a check for loading and success.
- `transaction-toast`: Sonner toast for multi-step crypto transactions with a
  step timeline, live progress, chain badges, failure recovery and a LI.FI
  status adapter.
- Templates: `perps-landing` (perps DEX landing page), `trading-terminal`
  (token trading terminal with live Hyperliquid prices) and `perps-terminal`
  (perps terminal with order book and order ticket on a simulated account).
- **AI-ready docs**: every component and template has a markdown version at
  `/components/<slug>.md` and `/templates/<slug>.md` (templates list every file
  they write), linked from the page head, `llms.txt` and `llms-full.txt`.
- **Copy page** button on component and template pages: copies the page as
  markdown, copies a ready-made install prompt, opens the markdown, or opens
  the prompt in v0, ChatGPT, Claude or Cursor. The Code tab has the same
  "Open in" menu.
- Copyable install command in the preview toolbar, with syntax colouring.
- Source code panel: items with more than four files get a collapsible file
  tree with clear folder rows, file counts and indent guides (a grouped
  picker on phones).
- UI sounds (uisfx `minimal` pack) for copy, copy failure and menu open,
  honouring the mute setting.
- `DESIGN.md`: the docs site design system (surfaces, radius, motion, sound).

- **SEO system**: metadata templates with OpenGraph/Twitter cards and canonicals,
  dynamic branded OG images per page (`next/og`), JSON-LD structured data
  (WebSite, Organization, SoftwareApplication, BreadcrumbList), keyword sets,
  viewport theme-color, noindexed utility routes. Verified by a 24-case
  `tests/e2e/seo.mjs` suite; one-command regression via `bun run test`.
- **shadcn MCP compatibility**: Kick UI's public registry can be searched and
  installed through the official shadcn MCP server after consumers add the
  `@kick-ui` registry to their `components.json`.
- `wallet-card`: Web3 wallet balance card with a self-drawing 24h chart, a
  copyable address, rewards totals and a cursor-following noise-shader border.
- `glyph-card`: Web3 wallet card with a drifting ASCII and pixel-block canvas
  background, a token row, a copyable address and an add-funds button.
- `route-tracker`: live multi-hop swap and bridge route card with a snake
  token map, directional animated connectors and a step timeline.
- `vault-carousel`: animated carousel of isometric security feature cards with
  filters, expandable detail panels, dark mode and reduced-motion support;
  installs as a set of `vault-*.tsx` files.
- `holder-testimonials`: expanding-accordion testimonial tablist with horizontal
  and vertical responsive modes, hover growth, keyboard navigation and
  reduced-motion support.
- `wave-carousel`: wavy two-row image carousel hero section with travelling sine
  wave, drag with inertia, hover/focus pills and reduced-motion support.
- `feature-showcase` registered as a distributable registry component.
- Namespaced registry support: install via `npx shadcn add @kick-ui/<name>`
  after adding `"@kick-ui": "https://www.kickui.xyz/r/{name}.json"` to
  your `components.json`.
- MIT LICENSE file, CONTRIBUTING guide, commitlint + husky hooks,
  lint-staged, Dependabot config.
- SEO surfaces: `sitemap.ts`, `robots.ts`, branded `not-found.tsx`.

### Changed

- Kick UI is listed in the shadcn registry directory, so install instructions
  everywhere (component pages, README, docs, `llms.txt`, agent skill) lead with
  `npx shadcn@latest add @kick-ui/<name>`, with no `components.json` setup. The
  full registry URL stays as a fallback. The shadcn project prerequisite is
  stated too.
- Docs toolbar redesigned: segmented controls are a recessed track with a
  raised active key, nested corners are concentric, and menus and tooltips
  animate with ease-out (fade only under reduced motion).
- Dark mode docs buttons and tabs have a top-lit edge. Light mode is
  unchanged.
- The "Copy page" and "Open in" buttons use the same raised, ringed style as
  the navbar buttons.

### Fixed

- Props tables now match the code for pill-card, mag-dock, perspective-grid,
  text-focus, pixel-image, wave-carousel and venue-selector (wrong defaults,
  missing props, and props that don't exist).
- shadcn enter/exit animations (menus, tooltips, sheets) did nothing on the
  docs site because `tw-animate-css` was never imported.
- Copy to clipboard works in Safari.
- The CLI guide's markdown version includes the `npx` prefix and the current
  `shadcn init -d` flow.
- Markdown docs nest each page's own sections under "Documentation" instead of
  repeating headings such as "Install".
- `react-dom` matches `react` (19.2.8).

- Components now install into `components/ui/` (registry type `registry:ui`),
  matching the import paths in the docs. This also fixes `trading-chart`,
  whose `@/components/ui/timeframe-tabs` import broke after install.
  Existing installs in `components/` keep working; a reinstall lands in
  `components/ui/`, so delete the old copy and update its imports.
- `trading-chart` installs again: its `timeframe-tabs` dependency now points
  at the Kick UI registry instead of resolving against shadcn's.
- `cursor-web-fluid` installs `@types/three`, so consumer builds type-check.
- `cursor-web-fluid` renders nothing instead of crashing the page when
  WebGL is unavailable (disabled or no GPU).
- `deposit-modal` no longer reads the clock during render, so it builds in
  Next.js apps with `cacheComponents` (the `create-next-app` default) and
  hydrates without a countdown mismatch.
- `cursor-web-fluid` no longer blocks touch scrolling on mobile devices.
- `animated-list` no longer traps Tab/Shift+Tab keyboard focus.
- `stacked-carousel` distributed source now handles null items safely and
  pauses auto-advance on hover/focus; autoplay respects
  `prefers-reduced-motion`.
- `pill-card` glow now uses theme tokens — correct hue in light mode.
- `mag-dock` magnification no longer distorts when the page is scrolled.
- `slide-text-button` gained an accessible label, focus ring, and keyboard
  parity for its hover animation.

### Removed

- The custom `/api/mcp` server, its generated catalogue, and its SDK-specific
  test suite. The standard shadcn MCP server now provides agent access to the
  Kick UI registry.
- Dead app code (unused primitives, demo scratch files, unused SVG icons)
  and dead dependencies (`date-fns`, `figlet`, `shiki`,
  `rehype-pretty-code`, `@react-three/*`, `react-hook-form` stack, and more).
- Duplicate component sources under `src/components/ui` — the registry folder
  is now the single source of truth.
