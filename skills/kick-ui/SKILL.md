---
name: kick-ui
description: Find, install and use animated Web3/React components from the Kick UI shadcn registry. Use when the user mentions Kick UI or asks for wallet cards, deposit modals, trading charts, route trackers, venue selectors, NFT/vault carousels, or other animated onchain UI.
---

# Kick UI

Kick UI is a shadcn-compatible registry of animated React components for onchain products. Components install as source into the user's project; there is no runtime package.

## When to use

- The user mentions Kick UI, kickui.xyz, or one of its components.
- The user wants animated Web3 UI: wallet cards, deposit modals, trading charts, route trackers, venue selectors, NFT/vault carousels, or similar onchain interfaces.

## Discover components

Fetch live data before choosing a component; the list below may lag:

- `https://www.kickui.xyz/llms.txt` — compact index and setup guides.
- `https://www.kickui.xyz/llms-full.txt` — full docs in one file.
- `https://www.kickui.xyz/r/registry.json` — machine-readable registry index.
- `https://www.kickui.xyz/components/<slug>.md` — install command, dependencies, props, usage for one component.

Use slugs exactly as published. The live catalog is at `https://www.kickui.xyz/components`.

## Install

Requirements: a shadcn setup with Tailwind CSS v4, the `cn` util in `lib/utils.ts`, and `motion` plus any other package listed in the component's dependencies.

Install a component by URL (replace the example slug):

```bash
npx shadcn@latest add https://www.kickui.xyz/r/pill-button.json
```

For short names, add the documented namespace to `components.json`:

```json
{
  "registries": {
    "@kick-ui": "https://www.kickui.xyz/r/{name}.json"
  }
}
```

```bash
npx shadcn@latest add @kick-ui/pill-button
```

The documented namespace is `@kick-ui` (with a hyphen).

For MCP-based discovery and installation:

```bash
npx shadcn@latest mcp init
```

## Using the components

- Install only the dependencies listed on the component's markdown page; `motion` is needed where it is listed.
- Components inherit the host app's fonts — do not set fonts inside them.
- Use design tokens and semantic Tailwind classes, not hard-coded palette hexes; chain brand colors are the exception.
- Example names and addresses are fake demo data. Replace them with real data.
- Preserve the components' `prefers-reduced-motion` behavior for autoplaying or infinite animation.

## Compose screens

Kick UI components are props-driven and wallet-library agnostic: pass data in and handle events in the host app. Common screens:

- **Swap screen:** `snap-swap` or `swap-panel` for the order, plus `route-tracker` to show the route while it executes. Snap Swap's optional `getQuote` accepts any quote source; it installs with `jupiter-feed.ts`, a ready Jupiter adapter.
- **Trading view:** `trading-chart` (it has its own timeframe tabs) with `venue-selector` to pick where orders route. Use `timeframe-tabs` on its own for other charts.
- **Deposit flow:** `glyph-card` (its add-funds button) or `wallet-card` for the balance, opening `deposit-modal` for the deposit itself.
- **Marketing page:** start from a template (below) instead of assembling sections one by one.

Use the real component's props from its `/components/<slug>.md` page rather than guessing.

## Templates

Templates install a full page the same way as a component, for example `npx shadcn@latest add @kick-ui/perps-landing`. They write a route plus their sections; the page's copy lives in its `data.ts`. The template's doc page lists exactly what it writes.

## Components

The list below is generated from the docs on every build. If a slug is missing, re-fetch `llms.txt`.

<!-- components:start -->

### Web3 Widgets

- `deposit-modal` — An accessible React modal for crypto deposits with token and network details, a copyable address, minimum deposit guidance, and expiry handling.
- `order-book` — A React order book ladder with cumulative depth bars, spread, a bid/ask imbalance meter and clickable price levels that fits as many levels as its height allows.
- `route-tracker` — A React card that tracks a multi-hop swap or bridge route live, with a snake-shaped token map, directional animated connectors and a step timeline.
- `snap-swap` — An interlocking puzzle-block token swap card for React with market and limit orders, slippage presets, a token picker, optional live quote routing and spring motion.
- `swap-panel` — An accessible React token swap card with market and limit tabs, a token picker, live rate countdowns, slippage settings, and a soft gradient primary action.
- `timeframe-tabs` — Scrollable React timeframe tabs for trading charts with an animated active state, controlled selection, and optional trailing actions.
- `trading-chart` — A React candlestick chart for trading dashboards with live OHLCV data, volume, timeframe tabs, crosshair readouts, and drawing tools.
- `venue-selector` — An animated React multi-select for trading venues with keyboard navigation, controlled selection, and clear selection feedback.

### Carousels

- `nft-carousel` — A coverflow carousel for NFT and meme-coin launches, with side cards, autoplay, drag and swipe, bonding-curve progress and keyboard navigation.
- `stacked-carousel` — An automatically advancing React card carousel with fly-up transitions that pauses on hover or focus.
- `vault-carousel` — An animated, draggable carousel of isometric illustrated feature cards with filter chips, expandable detail panels, light and dark themes and reduced-motion support.
- `wave-carousel` — A hero section with two horizontal rows of square image tiles drifting in an endless loop, each tile's vertical offset following a travelling sine wave, plus a centred heading and description.

### Cards

- `card-stack` — An animated React card stack that spreads overlapping cards into a fan layout.
- `folder-card` — A React folder card where a 3D object rises out on hover, with noisy gradient backgrounds and spring motion.
- `glyph-card` — A React wallet card with a drifting ASCII and pixel-block background, a token balance row, a copyable address and an add-funds button.
- `holder-testimonials` — An expanding-accordion tablist of holder testimonials with horizontal and vertical responsive modes, hover growth, keyboard navigation and reduced-motion support.
- `pill-card` — A React card with animated SVG paths and synchronized glow effects.
- `wallet-card` — A React wallet balance card with a 24h chart that draws itself, a copyable address, rewards totals, and a noise-shader border that follows the cursor.

### Buttons

- `pill-button` — A glass-style React pill button with animated edge glows, expanding hover shadows, and a ripple on press.
- `slide-text-button` — A React button with sliding text or icon content and an expanding background on hover or keyboard focus.

### Text Animations

- `scramble-text` — A React text animation that scrambles characters on hover, then reveals the original text with a decode sweep.
- `text-focus` — A React text effect that brings the hovered word into focus while blurring surrounding words.

### Backgrounds & Effects

- `cursor-web-fluid` — A cursor-following fluid effect for React with adjustable color, trail fade, cursor force, and vorticity.
- `perspective-grid` — A perspective-tilted React grid for displaying blockchain networks with animated chain cards and a customizable heading.
- `pixel-image` — A React image transition that reveals a second image through a pixelated hover dissolve.

### Navigation & Lists

- `animated-list` — An animated React list with keyboard navigation, automatic scrolling, and a customizable item renderer.
- `mag-dock` — A spring-animated React dock with icons, tooltips, and active states for app navigation.

### Sections

- `feature-showcase` — An animated React feature section with selectable content and synchronized visual states.
- `scroll-card` — A scroll-driven React feature section with sticky cards, synchronized image transitions, and text reveals.

### Templates

- `perps-landing` — A full perpetual futures and yield vault landing page template with isometric illustrations, yield vault cards and fee tiers.
- `perps-terminal` — A full-screen perpetual futures terminal template with live public Hyperliquid market data, a candlestick chart, an order book and a simulated account with an order ticket.
- `trading-terminal` — A full-screen crypto token trading terminal template with live Hyperliquid prices and candles, market stats, a buy/sell order panel and a saved demo account, plus sample holder and swap activity.

<!-- components:end -->
