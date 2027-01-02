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

Kick UI is listed in the shadcn registry directory, so any shadcn project installs by namespace with no registry setup (replace the example slug). New app with no `components.json`? Run `npx shadcn@latest init -d` first:

```bash
npx shadcn@latest add @kick-ui/pill-button
```

Or use the full URL, e.g. for older shadcn CLI versions or if the directory is unreachable:

```bash
npx shadcn@latest add https://www.kickui.xyz/r/pill-button.json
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
- **Pricing and checkout:** `crypto-pricing` for the plans, with `crypto-checkout` passed through its `renderCheckout` prop so it opens beside the cards. The amount to charge must come from the server.
- **Marketing page:** start from a template (below) instead of assembling sections one by one.

Use the real component's props from its `/components/<slug>.md` page rather than guessing.

Every component has a usage example at `https://www.kickui.xyz/r/<name>-demo.json`, also reachable through the shadcn MCP.

## Wallet Kit

Use the Wallet Kit for any "connect wallet" request, or when the user shares a `kickui.xyz/wallet-kit` link. Read that address with `.md` after `wallet-kit` and the same query (`https://www.kickui.xyz/wallet-kit.md?theme=ocean`): it lists the user's choices, every setting, the steps, the files and the install command.

```bash
npx shadcn@latest add "https://www.kickui.xyz/r/wallet-kit.json?provider=solana&theme=ocean"
```

- Add `setup=1` only when the project has no wallet provider yet. It also installs the provider's packages and `components/wallet-providers.tsx`.
- Start from a `look`, then change single settings, and read the "Ignored" line after a change.
- Not using the kit's settings? Install `connect-wallet-wagmi` (RainbowKit, ConnectKit, Reown, wagmi), `connect-wallet-solana` or `connect-wallet-privy` (Privy, with email and Google login). Each one brings `connect-wallet` along.
- Never fill in a recipient address yourself, and never ask for a private key or recovery phrase.

## Templates

Templates install a full page the same way as a component, for example `npx shadcn@latest add @kick-ui/perps-landing` (or the full URL `https://www.kickui.xyz/r/perps-landing.json` for older shadcn CLI versions or if the directory is unreachable). Templates write a route plus their sections; the page's copy lives in its `data.ts`. The template's doc page lists exactly what it writes.

## Components

The list below is generated from the docs on every build. If a slug is missing, re-fetch `llms.txt`.

<!-- components:start -->

### Web3

- `connect-wallet` — A React connect wallet button and pop-up for your existing wagmi, Solana or Privy provider, with wallet lists, optional email or social logins, networks, and transactions.
- `crypto-checkout` — A React crypto payment checkout card with wallet connection, held prices, a receipt that prints out of the card, and slots for card, Apple Pay and PayPal.
- `deposit-modal` — A React deposit modal that shows token, network, address, and minimum deposit details, with copy, explorer, expiry, and refresh states.
- `embedded-wallet` — A React wallet for users who sign in with email or Google. It shows one balance across Solana and EVM chains, with fund, send and receive screens in a bottom sheet or dialog.
- `order-book` — A React order book ladder with cumulative bid and ask depth, spread, an optional imbalance meter and clickable price levels that fill its height.
- `route-tracker` — A React route tracker for multi-hop swaps and bridges, with token and chain details, step states, and an optional explorer link.
- `secret-phrase-card` — A React card that keeps a wallet's secret recovery or seed phrase behind a press-and-hold check, then shows the words with auto-hide and copy.
- `snap-swap` — A React token swap card with a puzzle-block layout, market and limit modes, slippage controls, and an optional live quote callback.
- `swap-panel` — A React token swap panel with market and limit modes, token selection, quote details, slippage controls, and an async swap handler.
- `timeframe-tabs` — A React timeframe selector for trading charts with controlled selection, a scrollable pill row, and space for trailing actions.
- `trading-chart` — A React candlestick chart built on lightweight-charts with live OHLCV data, volume, timeframe tabs, crosshair values and optional drawing tools.
- `transaction-toast` — A React toast for multi-step crypto transactions, built on shadcn's Sonner, with a step timeline, live progress, chain badges, failure recovery and a LI.FI status adapter.
- `venue-selector` — A React multi-select for trading venues with controlled or local selection, keyboard navigation, and a labeled selected-count display.

### Charts

- `candlestick-chart` — A React candlestick chart with live crypto OHLCV data, timeframe tabs, a live price line, optional volume and animation, built on Recharts.
- `price-chart` — A React crypto price chart with one animated line, timeframes, a price tag, period low and high, and optional holdings, built on Recharts.

### Carousels

- `curved-gallery` — A slowly turning 3D wall of images in mixed sizes that fit together with no gaps, for any number of images, with no animation library.
- `nft-carousel` — A coverflow carousel for NFT and meme-coin launches, with side cards, autoplay, drag and swipe, bonding-curve progress and keyboard navigation.
- `stacked-carousel` — A React card stack for landing pages that plays on its own. The front card flies up, drops to the back and reveals the next one, so visitors see each step of a flow.
- `vault-carousel` — An animated, draggable carousel of isometric illustrated feature cards with filter chips, expandable detail panels, light and dark themes and reduced-motion support.
- `wave-carousel` — A hero section with two rows of square image tiles drifting in opposite directions, each tile riding a traveling sine wave, under a centered heading and description.

### Cards

- `card-stack` — A React overlapping card stack that fans out on load and lifts on hover, accepting custom item content.
- `folder-card` — A folder card with a big number, title and description. On hover the folder front slides down and an image rises out, over a grainy gradient.
- `glyph-card` — A React wallet card with a drifting ASCII and pixel-block background, a token balance row, a copyable address and an add-funds button.
- `holder-testimonials` — A React testimonial accordion for token holders that shows quotes, copyable wallet addresses, and holdings, and stacks vertically on mobile.
- `pill-card` — An MCP server card where light trails run along SVG paths to four icons, and each icon glows as its trail arrives. Uses theme tokens.
- `wallet-card` — A React wallet balance card with a 24h chart that draws itself, a copyable address, rewards totals, and a noise-shader border that follows the cursor.

### Buttons

- `gel-button` — A React glass button whose border swells toward the pointer, dents on press, and morphs into a spinner and a check for loading and success states.
- `glass-crack-button` — A React glass button that cracks where you tap, splits along its cracks on the third tap and fuses back together, with colors flowing inside.
- `pill-button` — A React glass pill button with theme-aware edge light, spring hover and focus states, and a pointer-positioned press ripple.
- `pixel-button` — A React button that answers every press with a halftone dot ripple spreading from the pointer, with keyboard and reduced-motion support.
- `slide-text-button` — A React button that slides from its initial content to a second label or icon while its circular background expands on hover or focus.
- `stardust-button` — A dark button with a rotating multicolor border, a soft halo, and a star grid that appears and sways on hover.

### Text Animations

- `scramble-text` — A React text link that swaps characters for technical glyphs on hover, then restores the original text with a left-to-right decode sweep.
- `text-focus` — A React text effect that frames the hovered word, blurs the other words, and moves the focus corners as the sentence layout changes.

### Backgrounds & Effects

- `cursor-web-fluid` — A React cursor fluid effect that turns pointer movement into a GPU-rendered trail with theme colors, blend modes, and tunable dissipation.
- `perspective-grid` — A React perspective grid for blockchain networks that animates chain cards into view and accepts custom logos, symbols, headings, and subtitles.
- `pixel-image` — A React image effect that swaps between two images with a randomized pixel-tile wave on hover or tap and supports custom grid timing.

### Navigation & Lists

- `animated-list` — An animated React list with arrow-key selection, selected-item scrolling, reduced-motion support, and a renderer for custom rows.
- `mag-dock` — A React dock menu with spring magnification, icon tooltips, and item callbacks for compact app navigation.

### Blocks

- `bridge-hero` — A hero section with a 3D ring of chain coins around the headline and a phone that builds itself in.
- `crypto-pricing` — A responsive React pricing section with monthly and yearly plans, live coin estimates, an accessible billing tab, and an optional embedded crypto checkout.
- `feature-showcase` — An animated React feature section with selectable rows, descriptions, links, and synchronized mockup images or overlay images.
- `scroll-card` — A React scroll section that keeps an image and feature text in place while each picture slides over the last. Pick a title to jump to it.

### Templates

- `perps-landing` — Perps DEX landing page template for React with an isometric candle chart hero, a market ticker, four yield vault cards, fee tiers and an FAQ.
- `perps-terminal` — Full-screen perps terminal for React: live Hyperliquid data, candlestick chart, order book and order ticket on a simulated account you can swap for your own.
- `trading-terminal` — Full-screen token trading terminal for React with live Hyperliquid prices, candles and CoinGecko stats, a buy/sell ticket and a saved demo account.

<!-- components:end -->
