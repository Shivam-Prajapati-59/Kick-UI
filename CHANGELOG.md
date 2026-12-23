# Changelog

All notable changes to Kick UI are documented here. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project
adheres to [Semantic Versioning](https://semver.org/).

## [Unreleased]

### Added

- Curved Gallery component: a slowly turning 3D wall of images in mixed sizes
  that fit together with no gaps. Pass any number of images; hovering stops the
  wall and shows the name.
- Homepage component wall: 35 components on a slowly turning 3D wall, on every
  screen size. The ones in the middle play their recordings, hovering stops the
  wall and names the component, and a click opens its page. It stays
  still under reduced motion. It replaces the featured grid, which only showed
  from 1440px up. The wall is sized to fit in one screen, and the hero no longer
  leaves a large gap below it on 4K screens.
- Component and template pages now show the usage example and the written docs
  on the page itself, below the preview. Before, only the Copy prompt button and
  the markdown versions had them. The Code tab now holds only the install
  command and the source, so usage no longer shows twice.
- Fuller docs for 16 components that had only a line or two, covering options,
  accessibility, reduced motion and limits.
- The sitemap gives a last-changed date for components and templates that have one.
- AI agents can read any component, template or docs page as markdown from its
  normal URL by sending an `Accept: text/markdown` header, and `llms.txt` links
  straight to the markdown versions.
- AI tools can discover the Kick UI agent skill at
  `/.well-known/agent-skills/index.json`.
- Bridge Hero: new `reveal` prop to plug in a custom phone build-in.
- Bridge Hero section (3D coin ring around the headline and a phone that builds itself in).
- Video catalog previews for 27 cards (animated-list, bridge-hero, card-stack, curved-gallery, cursor-web-fluid,
  deposit-modal, embedded-wallet, feature-showcase, folder-card, glyph-card,
  holder-testimonials, mag-dock, nft-carousel, order-book, perspective-grid, pill-card, pixel-image,
  route-tracker, scroll-card, snap-swap, stacked-carousel, swap-panel,
  timeframe-tabs, trading-chart, vault-carousel, wallet-card, wave-carousel).
  - Pointer moves in the recordings glide on a smooth eased curve, and input
    carets are hidden so they do not blink.
  - Videos keep the same colours as their posters, and timer-driven demos
    (order-book, stacked-carousel, nft-carousel) play at their real speed.
  - On touch, a card starts its video only after resting in view for 0.4s,
    so scrolling quickly past the catalog does not download every video.
  - Modal previews (deposit-modal, embedded-wallet) are cropped to the dialog.
  - Interactive widgets get 9-14s feature tours instead of one move:
    swap-panel and snap-swap type an amount, flip the pair, use Half and Max,
    and change settings; embedded-wallet visits Send, Receive and Fund;
    holder-testimonials clicks through every holder.
  - They show a short looping video of the real component on hover, or while
    in view on touch, with a WebP poster at rest.
  - Reduced motion keeps the poster.
  - Captured at 60 fps by `bun run previews:capture` into
    `src/generated/preview-videos.ts`, with files in `public/previews/<slug>/`.
  - The other cards keep their stills or live previews. Their hand-made stills
    were removed.
- Catalog card previews sit in an inset rounded frame inside the card.
- Glass Crack Button (`glass-crack-button`): a glass pill button that fractures
  into pieces where you tap. The third tap splits it along the cracks, small
  pieces fall out, and it fuses back after about a second. Colors follow the
  theme's chart tokens or a `colors` prop, `onBreak` fires on the split, and
  reduced motion keeps the cracks without the movement.
- Every component now has a usage example in the registry at
  `/r/<name>-demo.json` (`registry:example`), built from its docs usage
  snippet, so the shadcn MCP can show coding agents how to use it.
  `llms.txt` and the agent skill point to them.
- Usage snippets are copy-paste safe: images use full URLs (several pointed
  at files that did not exist), next/image hosts are named, and the Swap
  Panel and Transaction Toast snippets define their placeholder calls.
- Every public prop of the components has a one-line description and its
  default, so agents and editors read how to use it from the installed
  source.
- Example items have descriptions that say what they show
  (`usageDescription` in the docs frontmatter), and components can ship
  extra examples (`moreExamples`, published as `<name>-demo-2` and up).
- `bun registry:agent-check` checks every component the way the shadcn MCP
  does (search, view, example) against a local registry, and runs in
  `bun run test`. `registry:check` now fails on usage snippets with
  site-only image paths, unknown imports or no exported component, and on
  descriptions outside 80 to 200 characters.
- CONTRIBUTING.md has an "Agent-ready checklist", and the repo has a pull
  request template.
- Trading Chart has `status` (`"ready" | "loading" | "failed"`) and `onRetry`:
  a same-size skeleton while loading, an error with an optional Retry button,
  and "No data yet" when a ready chart has no candles (it rendered nothing
  before). Its docs demo has a state switcher. The source installs as extra
  `trading-chart-*` files.
- Swap Panel has `status` (`"ready" | "loading" | "failed" | "disconnected"`),
  `onRetry` and `onConnect`: same-size placeholders while loading, an error with
  an optional Retry button, and a "Connect wallet" button when disconnected. Its
  source is now split into several files and its docs demo has a state switcher.
- Without `onSwap`, the Swap Panel button stays disabled instead of showing
  "Swapped" for a swap that never ran.
- Snap Swap, Wallet Card and Glyph Card have `status` (ready, loading, failed
  or disconnected), `onRetry` and `onConnect`, and Deposit Modal has `status`
  (ready, loading or failed) and `onRetry`: same-size placeholders while
  loading, an error with an optional Retry button, and a "Connect wallet"
  button when disconnected. Each docs demo has a state switcher. Snap Swap and
  Deposit Modal source is now split into several files.
- Snap Swap has an `onSwap` prop. Without it the swap button stays disabled
  instead of showing a simulated success.
- Order Book has `status` (`"ready" | "loading" | "failed"`) and `onRetry`:
  a same-size skeleton while loading, an error with an optional Retry button,
  and "No orders yet" when a ready book is empty. Its docs demo has a state
  switcher.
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
- Template pages' "Open in v0" item says which route to open in v0's preview
  (for example `/perps`), since v0 previews `/` by default.
- LinkedIn link in the site footer and the site's structured data.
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

- The homepage announcement now points to Bridge Hero.
- New and Updated badges have a cleaner design, and now also mark Bridge
  Hero as new and Stacked Carousel, Swap Panel and Snap Swap as updated.
- Pill Card, Stacked Carousel, Wave Carousel and the Perps Landing hero stop
  animating while off screen, and Cursor Web Fluid stops once its ink has faded.
- Catalog preview videos and posters are cached by browsers for a year.
- Eight shared chain logos (Bitcoin, Ethereum, Solana and others) are re-compressed to
  about a third of their size.
- New social preview image (`og-image.png`) built from real component shots:
  "Animated components for Web3 apps." over a tilted board of the trading
  chart, swap panel, glyph card, folder card, transaction toast and more.
- Kick UI is listed in the shadcn registry directory, so install instructions
  everywhere (component pages, README, docs, `llms.txt`, agent skill) lead with
  `npx shadcn@latest add @kick-ui/<name>`, with no registry setup in any shadcn
  project (new apps run `npx shadcn@latest init -d` first; the Next.js guide
  now has that step). The
  full registry URL stays as a fallback. The shadcn project prerequisite is
  stated too.
- Docs toolbar redesigned: segmented controls are a recessed track with a
  raised active key, nested corners are concentric, and menus and tooltips
  animate with ease-out (fade only under reduced motion).
- The pixel-image demo uses CC0 Nouns pixel art instead of copyrighted anime
  art.
- Mobile menus (site navigation and the components menu) slide open in 300ms
  with a fast start instead of a slow 500ms, close in 200ms, and appear
  instantly with reduced motion.
- The navbar now loads with each docs page's first JavaScript instead of a
  separate lazy chunk, so the mobile menu button responds sooner after load.
- PostHog surveys are turned off, so every page skips a ~52 KB script.
- Dark mode docs buttons and tabs have a top-lit edge. Light mode is
  unchanged.
- The "Copy page" and "Open in" buttons use the same raised, ringed style as
  the navbar buttons.
- The Next.js guide has you run `cd my-app` once, before `shadcn init`,
  instead of again in the start step.

### Fixed

- Feature Showcase: the sample "Learn more" links no longer lead to missing pages.
- Props tables on phones: descriptions get a readable width, so rows are no
  longer very tall.
- Cursor Web Fluid docs listed the wrong defaults for five props.
- The homepage heading reads as separate words to search engines and screen
  readers instead of "UIyou".
- Docs navbar: the GitHub link now shows on phones (icon only) and tablets
  (with the star count).
- Docs mobile menu: closes when a tablet is rotated to a desktop width, instead
  of covering the page with no way to close it.
- Docs theme shortcut: holding D switches the theme once instead of flashing,
  and the theme reveal is skipped under reduced motion.
- Docs install box: components without dependencies no longer show "No command
  available" when "Manual" was the last used mode.
- Docs code blocks: the copy button is visible on keyboard focus and on touch.
- Snap Swap: a token balance of `NaN` or `Infinity` no longer crashes it.
- Transaction Toast: step progress stays between 0 and 100%, also with a total of 0.
- Scramble Text: emoji are no longer split into broken characters.
- Animated List: arrow keys scroll to the selected row without `data-index`,
  Enter activates the selected row, and the list shows a focus ring.
- Pill Card: the connecting lines stay visible under reduced motion, and the
  label that looked like a button is no longer focusable.
- Feature Showcase: falls back to the first item when the active one is missing.
- Holder Testimonials: "Copied" shows only on the holder that was copied.
- Holder Testimonials: the layout no longer jumps while the page loads; the
  server sends the right sizes for phones and desktops.
- Stacked Carousel: a manual step restarts the autoplay timer, and removing
  items no longer misplaces cards.
- Wave Carousel: right-click and a second finger no longer start a drag, and
  dragging a linked tile with the mouse is no longer cancelled by the browser.
- Cursor Web Fluid: the first pointer move no longer causes a burst.
- Perps Terminal: two terminals on one page no longer share element ids, and it
  no longer re-renders when a price update changes nothing.
- Perps Terminal: markets without sample data show a loading order book instead
  of made-up prices around $1, the USD size slider keeps the exact size it
  picked, and an unreadable size such as `1e3` says why.
- Perps Terminal: a resting limit order no longer saves the whole demo account
  on every price update, toasts stay open while hovered, and the Close and
  Cancel buttons name their market for screen readers.
- Trading Chart demo: candles missed while the connection was down are loaded
  after it reconnects.
- Trading Terminal: adding to a position while it closes no longer leaves it
  stuck, invalid rows from the backend or the candle feed are ignored, the token
  info card follows the page scroll, and the "Verified" mark and each Close
  button are read properly by screen readers.
- Trading Terminal: Close works when `onAccount` is passed without `onOrder`,
  and the docs show a full example of connecting your own backend.
- Perps Landing: the volume bars show for visitors with reduced motion, clicking
  a nav menu no longer closes the one that hover just opened, the mobile menu
  closes when the window widens, the first menu opens in place, and the hero
  chart is large enough to read on tablets. BTC prices now agree across the page.
- Docs previews on phones now use each component's phone height, and several preview heights were corrected so components no longer overflow their frame.
- The Perps Landing template no longer scrolls sideways on phones: the corner
  diamonds on the right edge of each section stuck out 6px past the screen.
- Wallet Card's balance chart stays inside the card padding, so the live dot
  sits on the end of the line and its pulse no longer spills past the edge.
  The docs preview is taller, so the card and its state switcher fit without
  scrolling.
- Swap Panel and Snap Swap pass `amountText`, the amount exactly as typed, to
  `onSwap` next to the parsed number, so values like `1.000000000000000001`
  reach your swap code without rounding.
- Snap Swap limit orders pass the chosen `expiry` (`"1h"`, `"1d"` or `"7d"`)
  to `onSwap`. It was shown on the button but never sent.
- Swap Panel: changing the pay token no longer changes the receive token you
  picked or were shown, and `defaultReceive` equal to `defaultPay` no longer
  puts the same token on both sides.
- Swap Panel rejects amounts longer than 24 characters instead of cutting them
  short, and "Minimum received" rounds down instead of up.
- Swap Panel hides the quote refresh ring, and its "refreshes automatically"
  label, when there is no `onRefreshQuote`. Retry after a failed load no
  longer reopens the token picker, and the picker's tokens read as a list to
  screen readers.
- Snap Swap's token picker gets focus back after a loading or failed state
  ends.
- Trading Chart shows small prices with 4 significant digits (`0.00001234`
  instead of `0.00`), gives Heikin Ashi its own toolbar icon, and keeps the
  active-tool highlight inside its own chart when a page has several.
- Snap Swap checks "Insufficient balance" on the exact typed amount at the
  token's decimals, so an amount just above the balance is no longer accepted
  after rounding. Swap Panel expands pasted scientific notation (`1.5e3`)
  digit by digit instead of through a JavaScript number.
- Swap Panel keeps the pay and receive tokens it shows when the `tokens` list
  is reordered, for example by a price refresh.
- Snap Swap: the custom slippage field takes keyboard input as soon as it
  opens, and the token picker's close button has a visible focus ring.
- Trading Chart: sub-cent prices show their digits on the price scale, Heikin
  Ashi bars and the legend always agree, toolbar menus stay inside the card
  and open upward when there is more room above, a brush stroke ends only on
  the left mouse button, Screenshot is disabled while there is no data, Retry
  keeps keyboard focus inside the chart, and a half-finished drawing is
  cleared when the chart is recreated.
- Snap Swap's balance check handles balances with many decimals or in
  exponent form (`1e21`) without crashing or adding float digits.
- Swap Panel no longer locks a side to the placeholder token when the list
  starts with a single token.
- Deposit Modal only confirms a copy for the address still shown, and Tab
  skips controls hidden while loading or failed. Focus also moves to Close
  when Refresh, Retry or the explorer link becomes unavailable, and form
  fields inside `notice` join the Tab loop.
- Trading Chart toolbar menus reposition when the card resizes (for example
  fullscreen), and a zero close no longer hides small prices' decimals.
- Wallet Card no longer shows `$0.00` while its balance is loading.
- Swap Panel: tokens that arrive after the first render are picked up instead
  of staying on "TOKEN"; pasted amounts like `1e-6` keep their value instead
  of turning into `16`; tiny exchange rates no longer show as `0`; amounts
  respect each token's `decimals` (so "Minimum received" never rounds up); a
  custom slippage only applies on blur or Enter when valid; the limit price sent
  to `onSwap` matches the one shown; the limit price and slippage are locked
  while an order is pending; "Swapped" stays visible if quotes reload right
  after a swap.
- Swap Panel accessibility: Market/Limit are toggle buttons instead of tabs
  without panels, the token list is a plain list of buttons, and the panel
  behind the open token picker can't be reached.
- Data states in the Web3 widgets are announced to screen readers through one
  persistent status message.
- The AI agents guide says the `registries` entry, not `components.json`
  itself, is optional for the CLI.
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

- Mag Dock: the `active` item prop, which had no effect.
- The custom `/api/mcp` server, its generated catalogue, and its SDK-specific
  test suite. The standard shadcn MCP server now provides agent access to the
  Kick UI registry.
- Dead app code (unused primitives, demo scratch files, unused SVG icons)
  and dead dependencies (`date-fns`, `figlet`, `shiki`,
  `rehype-pretty-code`, `@react-three/*`, `react-hook-form` stack, and more).
- Duplicate component sources under `src/components/ui` — the registry folder
  is now the single source of truth.
