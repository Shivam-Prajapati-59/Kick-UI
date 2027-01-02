<div align="center">

<h1 align="center">
  <img src="./public/logo12.png" alt="Kick UI" width="20%" height="20%" align="middle" />
</h1>

**Animated Web3 UI you can copy, own, and ship.**
Kick UI is a shadcn-compatible registry of animated React components for onchain products — wallets, trading interfaces, vaults and dapps — with source you own.

[![License: MIT](https://img.shields.io/badge/License-MIT-8b5cf6.svg)](./LICENSE)
[![Built with shadcn CLI](https://img.shields.io/badge/install-shadcn%20CLI-0ea5e9.svg)](https://ui.shadcn.com/docs/cli)
[![Next.js 16](https://img.shields.io/badge/Next.js-16-black)](https://nextjs.org)
[![Tailwind CSS 4](https://img.shields.io/badge/Tailwind_CSS-4-38bdf8)](https://tailwindcss.com)

[Website](https://www.kickui.xyz) · [Documentation](https://www.kickui.xyz/docs) · [Component Catalog](https://www.kickui.xyz/components) · [Report Bug](https://github.com/Shivam-Prajapati-59/Kick-UI/issues/new?template=bug_report.yml) · [Contribute](./CONTRIBUTING.md)

</div>

---

## Install

Install with the `@kick-ui` namespace. Kick UI is listed in the shadcn registry
directory, so any shadcn project installs with no registry setup. Starting from
a new app? Run `npx shadcn@latest init -d` once to create `components.json`:

```bash
npx shadcn@latest add @kick-ui/pill-button
```

Swap in any slug from the catalog. Or use the full URL, e.g. for older shadcn
CLI versions or if the directory is unreachable:

```bash
npx shadcn@latest add https://www.kickui.xyz/r/pill-button.json
```

Dependencies (npm packages and shadcn primitives) are resolved and installed automatically by the CLI.

## Components

<!-- prettier-ignore-start -->
<!-- components:start -->

| Category | Components |
| --- | --- |
| **Web3** | [Connect Wallet](https://www.kickui.xyz/components/connect-wallet), [Crypto Checkout](https://www.kickui.xyz/components/crypto-checkout), [Deposit Modal](https://www.kickui.xyz/components/deposit-modal), [Embedded Wallet](https://www.kickui.xyz/components/embedded-wallet), [Order Book](https://www.kickui.xyz/components/order-book), [Route Tracker](https://www.kickui.xyz/components/route-tracker), [Secret Phrase Card](https://www.kickui.xyz/components/secret-phrase-card), [Snap Swap](https://www.kickui.xyz/components/snap-swap), [Swap Panel](https://www.kickui.xyz/components/swap-panel), [Timeframe Tabs](https://www.kickui.xyz/components/timeframe-tabs), [Trading Chart](https://www.kickui.xyz/components/trading-chart), [Transaction Toast](https://www.kickui.xyz/components/transaction-toast), [Venue Selector](https://www.kickui.xyz/components/venue-selector) |
| **Charts** | [Candlestick Chart](https://www.kickui.xyz/components/candlestick-chart), [Price Chart](https://www.kickui.xyz/components/price-chart) |
| **Carousels** | [Curved Gallery](https://www.kickui.xyz/components/curved-gallery), [NFT Carousel](https://www.kickui.xyz/components/nft-carousel), [Stacked Carousel](https://www.kickui.xyz/components/stacked-carousel), [Vault Carousel](https://www.kickui.xyz/components/vault-carousel), [Wave Carousel](https://www.kickui.xyz/components/wave-carousel) |
| **Cards** | [Card Stack](https://www.kickui.xyz/components/card-stack), [Folder Card](https://www.kickui.xyz/components/folder-card), [Glyph Card](https://www.kickui.xyz/components/glyph-card), [Holder Testimonials](https://www.kickui.xyz/components/holder-testimonials), [Pill Card](https://www.kickui.xyz/components/pill-card), [Wallet Card](https://www.kickui.xyz/components/wallet-card) |
| **Buttons** | [Gel Button](https://www.kickui.xyz/components/gel-button), [Glass Crack Button](https://www.kickui.xyz/components/glass-crack-button), [Pill Button](https://www.kickui.xyz/components/pill-button), [Pixel Button](https://www.kickui.xyz/components/pixel-button), [Slide Text Button](https://www.kickui.xyz/components/slide-text-button), [Stardust Button](https://www.kickui.xyz/components/stardust-button) |
| **Text Animations** | [Scramble Text](https://www.kickui.xyz/components/scramble-text), [Text Focus](https://www.kickui.xyz/components/text-focus) |
| **Backgrounds & Effects** | [Cursor Web Fluid](https://www.kickui.xyz/components/cursor-web-fluid), [Perspective Grid](https://www.kickui.xyz/components/perspective-grid), [Pixel Image](https://www.kickui.xyz/components/pixel-image) |
| **Navigation & Lists** | [Animated List](https://www.kickui.xyz/components/animated-list), [MagDock](https://www.kickui.xyz/components/mag-dock) |
| **Blocks** | [Bridge Hero](https://www.kickui.xyz/components/bridge-hero), [Crypto Pricing](https://www.kickui.xyz/components/crypto-pricing), [Feature Showcase](https://www.kickui.xyz/components/feature-showcase), [Scroll Card](https://www.kickui.xyz/components/scroll-card) |
| **Templates** | [Perps Landing](https://www.kickui.xyz/templates/perps-landing), [Perps Terminal](https://www.kickui.xyz/templates/perps-terminal), [Trading Terminal](https://www.kickui.xyz/templates/trading-terminal) |

<!-- components:end -->
<!-- prettier-ignore-end -->

Browse live previews and copy-paste install commands at
[kickui.xyz/components](https://www.kickui.xyz/components).

## AI-ready with shadcn MCP

Kick UI is a shadcn-compatible registry, so it works with the official
[shadcn MCP server](https://ui.shadcn.com/docs/mcp). The MCP server reads
registries from your project's `components.json`; add Kick UI there so agents
can find it by namespace (optional — the CLI needs no registries entry):

```jsonc
// components.json
{
  "registries": {
    "@kick-ui": "https://www.kickui.xyz/r/{name}.json",
  },
}
```

Then configure the shadcn MCP server for your coding agent. For example, with
Codex add this to `~/.codex/config.toml`:

```toml
[mcp_servers.shadcn]
command = "npx"
args = ["shadcn@latest", "mcp"]
```

To add the shadcn MCP server to Cursor, [Add the shadcn MCP server to Cursor](cursor://anysphere.cursor-deeplink/mcp/install?name=shadcn&config=eyJjb21tYW5kIjoibnB4IiwiYXJncyI6WyJzaGFkY25AbGF0ZXN0IiwibWNwIl19).

Restart your MCP client and ask it to search or install Kick UI components:
_"Add @kick-ui/pill-button to my project."_ Agents can also install the full URL
`https://www.kickui.xyz/r/pill-button.json`.

## Use with AI agents

Install the first-party skill so coding agents know how to find and install Kick UI:

```bash
npx skills add Shivam-Prajapati-59/Kick-UI
```

Agents can read `https://www.kickui.xyz/llms.txt` for the component index and
`https://www.kickui.xyz/components/<slug>.md` for per-component install commands,
dependencies, props and usage. The live registry is at `https://www.kickui.xyz/r/registry.json`.

## Built with

React 19 · Next.js 16 · Tailwind CSS 4 · Motion · Radix UI · TypeScript (strict)

## Develop locally

```bash
bun install
bun dev          # docs site on localhost:3000
```

Useful checks:

```bash
bun lint         # ESLint
bun typecheck    # tsc --noEmit (strict)
bun run registry:check  # pipeline consistency and Safari support, no writes
bun run size:check      # JavaScript size limits
bun run test:unit       # pipeline unit tests (bun test)
bun registry:build && bun docs:build
```

## Contributing

Bug reports, typo fixes and new ideas are all welcome, and you do not need to be
a Web3 expert. Start with the [contributing guide](./CONTRIBUTING.md),
[report a bug](https://github.com/Shivam-Prajapati-59/Kick-UI/issues/new?template=bug_report.yml)
or [suggest a component](https://github.com/Shivam-Prajapati-59/Kick-UI/issues/new?template=component_idea.yml).

## License

Distributed under the [MIT License](./LICENSE).
