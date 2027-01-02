# Changelog

Kick UI ships continuously, so changes are grouped by date instead of version.
This file is also the [changelog page](https://www.kickui.xyz/changelog). Each
release starts with `## YYYY-MM-DD: Title`, and each entry with a bold label.
The page skips "Internal" sections.

## 2027-01-01: Charts

Two animated charts in a new Charts group: candles with live OHLCV data, and a simple price line with your holdings.

### New components

- **Candlestick Chart:** live candles that reshape when you change timeframe, with a live price line that moves to the candle you hover. Choose one of seven colour palettes or pass your own up and down colours. The timeframes turn into a dropdown on phones, and there is room for your own buttons. Turn on volume bars, set how many candles to show and the price format, pick solid or hollow candles, or add your own Recharts lines. It works with touch and keyboard, and the live data hook is included.
- **Price Chart:** a token card with one clean price line. Price, change and your holdings all follow the pointer, and the line reshapes when you change timeframe or token. Use the orange default, one of seven more palettes or your own colours, and leave holdings out for a plain token page. The demo shows live prices for Bitcoin, Ethereum, Solana and BNB.

### Changed

- **Candlestick Chart:** clearer loading, failed and empty states. Nothing pulses after a failure, prices fade in when they arrive, and Try again keeps your place on the keyboard.
- **Component previews:** the preview now glides between desktop, tablet and phone widths, and you can drag its sides to try any width. The grid behind it is gone.
- **Full-page view:** the expand button grows any component or template to fill the window without reloading it, with a small floating bar to go back, switch the theme or open the code. You can share the link.

### Internal

- Next.js 16.5.3, which includes the 16.5.2 security fixes, and React 19.3.1.
- Updated packages within their current major versions and refreshed `bun.lock`, which cuts `bun audit` from 46 problems to 14.
- Preview captures accept a `script` option, used to slow a live price feed to the recording clock.

## 2026-12-30: The obsidian theme

Kick UI trades its purple theme for obsidian, a near-black with a hint of violet, so the components stand out and are easier to picture in your own app.

### New components

- **Crypto Pricing:** a responsive pricing section with monthly and yearly plans, a wide row for plans with custom pricing, a price line that turns through your coins, and a checkout that opens beside the chosen plan.

### Changed

- **New site colors:** pages, buttons, menus and component previews now use obsidian in light mode and dark mode. The logo and the homepage projector keep their purple.
- **Buttons:** the main button has softer edges that blend into its color, instead of a double outline. On the homepage it has a small arrow.
- **Links:** links inside the docs are underlined, so they are easy to spot.
- **Light mode:** cards are easier to tell apart from the page and their previews in light mode.
- **Crypto Checkout:** the card on the components page now plays a video on hover.
- **Section previews:** Crypto Pricing now fits on one screen in its preview. Use the fullscreen button to see it at full size.
- **Bridge Hero:** a button to pause the coins, a choice of heading level, and less work for the graphics card and battery.
- **Scroll Card:** each feature now holds still while you read it, descriptions can run to several lines, and picking a title scrolls to it.
- **Feature Showcase:** the picture now shows on phones too, switches faster, and moves in the direction you picked. The preview fits on one screen.
- **Perspective Grid:** the preview fits on one screen, and long lists finish appearing sooner.
- **Pixel Image:** a new `alt` prop describes the picture to screen readers, and pictures that are not square are cropped instead of stretched.
- **Categories:** the Web3 Widgets group is now called Web3, and Sections is now called Blocks.
- **Slide Text Button:** squeezes when you press it, shows its second label while a finger holds it, and screen readers now read your own text as its name.
- **Embedded Wallet:** token lists and dropdown arrows open with one matching motion, and buttons ease when you press them.

### Fixed

- **Button presses:** buttons in Swap Panel, Gel Button, NFT Carousel, Secret Phrase Card and across this site now ease when you press them. They used to jump. The sign-in card in Connect Wallet eases in the same way.
- **Pill Button:** keyboard users now see a focus outline and a press, and the glow no longer stays on after a tap.
- **Pill, Pixel, Slide Text and Stardust buttons:** a disabled button now looks disabled, and all of them accept a `ref`. A right click no longer looks like a press on Pill and Pixel.
- **Glass Crack Button:** Space shows the press like Enter does, and your own hover and tap handlers now run.
- **Pixel Image:** the second picture no longer shows through transparent parts of the first, a second tap swaps back on phones, reduced motion gets a short fade, and the picture appears before scripts load.
- **Perspective Grid:** cards no longer flicker when the pointer rests on their bottom edge or get cut off on tablets, the NEAR, zkSync and Base logos are clear in light and dark mode, and a missing logo always shows its symbol.
- **Embedded Wallet:** the Fund, Swap, Send and Receive icons stay still when reduced motion is on, and a failed copy shows only the error icon.
- **Crypto Checkout in Safari:** screen readers now move to "Payment complete" after you pay, and holding a payment tile on iPhone no longer selects its text.
- **Bridge Hero:** the text stays readable when coins pass behind it, the coins keep their silver edges after a graphics reset, changing the coins no longer leaves a gap, and Pause also stops a ring that is being replaced.
- **Scroll Card and Feature Showcase:** the usage examples now pass your own content, so a fresh install no longer shows broken pictures. Titles in Scroll Card no longer jump to a new line as you scroll.

### Internal

- PostHog now counts copies (`copied`), shadcn CLI downloads (`cli download`) and AI tools reading the docs (`ai read`). No cookies, addresses or copied text are stored. See `src/lib/analytics.ts` and `src/proxy.ts`.
- The README component table is generated by `docs:build`.
- The contributing guide is shorter, with a separate new component checklist, issue forms and a new pull request template.

## 2026-12-29: Crypto Checkout

A checkout card that takes crypto payments alongside card and PayPal, and prints the receipt.

### New components

- **Crypto Checkout:** a checkout card with payment tiles for card, Apple Pay, PayPal and crypto, a wallet panel, prices held for a countdown, order details, a receipt that prints out of the card, and paying with a phone wallet by QR code.

### Changed

- **Component previews:** tablet and mobile previews sit on a faint grid with a thin edge around the screen.

## 2026-12-28: A new homepage

The homepage now opens with a small machine you can play with.

### Changed

- **New homepage hero:** a projector plays Kick UI components on a floating screen, with a control board and a speaker wired to it.
- **Working controls:** the four keys jump to Swap, Chart, Wallet or Code, the switch turns the projector off, and the speaker turns the sound on.
- **Falling comets:** in dark mode, comets fall behind the hero.
- **Facts up front:** the component and template counts, and that it is free and open source, sit right under the headline.
- **Wider component gallery:** the curved gallery is as wide as the rest of the homepage, and Connect Wallet is in it.

## 2026-12-27: Secret Phrase Card

A card that hides wallet recovery words behind a press and hold until your app checks the password or passkey.

### New components

- **Secret Phrase Card:** a press-and-hold card that reveals recovery words after your async check, with a 3D lock whose dots light up as you hold and turn green or red with the result, a `lockColor` setting for any colour, auto-hide, a copy button and reduced-motion fades.

## 2026-12-26: Wallet Kit in one command

Your Wallet Kit design is now one link that people, coding agents and the shadcn CLI can all use.

### Added

- **Eight looks:** start from Sunrise, Midnight, Glass, Minimal, Terminal, Candy, Vault or Grove in the Wallet Kit, then change anything you like.
- **Privy:** the Wallet Kit and Connect Wallet now work with Privy, including email and Google logins.
- **More to customize:** glass surface, title size and alignment, row height, logo shape, the button's icon, its balance and its width.
- **Your networks and app name:** pick the networks your app supports, and the generated setup file uses them.
- **One install command:** the Wallet Kit gives you a single command that installs the pop-up with your exact look. A second one also adds the provider's packages and setup file.
- **Made for coding agents:** add `.md` to a Wallet Kit link (`/wallet-kit.md`) and an agent can read the design, every look and setting, and the steps as plain text. It also lists anything in the link it had to ignore. The agent skill and `llms.txt` explain it too.
- **Copy page:** the Wallet Kit has the Copy page button too. Copy your design as text, copy the command with setup, or open it in ChatGPT, Claude, Cursor or VS Code.
- **Undo:** step back through your changes in the Wallet Kit, including Shuffle and Reset.
- **Link back to your design:** the generated code and the prompt include the link, so you can open the same look again later.

### Changed

- **Choose a wallet every time:** connecting through Privy asks the wallet which account to use, even if it remembers your site.
- **Dark mode logos:** Apple, X and GitHub logos now follow the text color, so they stay visible.
- **Switches show what they change:** turning a part on or off moves the preview to the screen it belongs to.
- **Wallet Kit on phones:** the copy buttons stay in reach at the bottom, and the row of screens fades where there is more to see.
- **Clearer sign-in step:** Connect Wallet now says which wallet is connected before it asks for a signature.
- **Your package manager:** Wallet Kit commands follow your choice of npm, pnpm, yarn or bun.
- **Setup file name:** the generated provider file is now `wallet-providers.tsx`, so it never replaces a `providers.tsx` you already have.

## 2026-12-25: Connect Wallet

A Connect Wallet button and pop-up for apps that already have a wallet provider.

### New components

- **Connect Wallet:** a wallet button and pop-up for your existing wagmi or Solana provider, with wallet lists, network switching, signing, email and social logins, and transaction progress.

### Added

- **Wallet Kit:** a page where you pick your provider, change nearly 30 settings, see every screen of the pop-up, and copy the finished code or a prompt for your coding agent.
- **Your own look:** light, dark or matching your site, glow, grain, corners, width, list or grid, title weight, motion and page blur, all in one `theme` prop. A name and picture can show instead of the address.
- **Transaction progress:** the button and pop-up follow a transaction from approval to confirmed, and can ask to allow a token first.
- **Copy menu:** copy a page's Markdown, an AI prompt, the usage example, the source or the install command from the Copy page button.
- **Full AI prompts:** "Copy prompt" now copies the whole job for your coding agent, with steps, props, the usage example and what to check. The Wallet Kit has one too, with your exact settings.
- **Get Started:** a new Introduction page, and separate MCP Server and Agent Skills pages, grouped with Installation and the changelog at the top of the sidebar.
- **Agent skill file:** open, copy or download `SKILL.md` right next to its install command.
- **Foldable sidebar:** click a component group's heading to fold it, and your choices are remembered.
- **Search:** Ctrl+K now finds the Wallet Kit, templates and changelog, and whole groups such as "carousels", with name matches first.
- **Sponsors:** a place for sponsors on the right of the docs, and a way to become one.
- **On this page:** wide screens list the page's sections on the right, so you can jump to Usage, Props or any topic.

### Changed

- **Wider pages:** the site uses more of large screens, with a sponsor space on the right.
- **Clearer Get Started pages:** text and code line up in one column, related commands sit together, and you pick npm, pnpm, yarn or bun once per page.
- **MCP Server page:** one command per coding agent (Claude Code, Cursor, VS Code, Codex and OpenCode), plus example prompts to copy.
- **Carousel previews:** Curved Gallery, NFT, Wave and Vault Carousel fit their preview boxes, so you see more of each one without scrolling.
- **Copy buttons:** every copy icon now softens into a check that draws itself.
- **Phone menu:** it now matches the desktop sidebar, with tighter spacing, icons and the page you are on highlighted.
- **Props on phones:** each prop stacks its type, default and description, so nothing is cut off.

### Fixed

- **Bridge Hero:** installing it now also adds `lucide-react`, which its phone screen uses.

### Internal

- **Cleanup:** removed the launch-video recorder modes, an unused audit script, unused Code tab parts and stray log files.
- Added `connect-wallet-wagmi` and `connect-wallet-solana` as `registry:hook` add-ons that depend on `connect-wallet`, carry install notes in `docs`, and list their provider packages in `meta.requires` instead of installing them.

## 2026-12-24: Smoother previews

Preview recordings on the components page now play smoothly.

### Fixed

- **Animated List and Curved Gallery:** the preview videos on the components page no longer stutter.

### Internal

- The preview recorder's virtual clock now respects animations the page pauses, plays or seeks.

## 2026-12-23: Curved Gallery and a homepage wall

A new 3D gallery, a homepage that shows the real components, and docs you can
scan.

### New components

- **Curved Gallery:** a slowly turning 3D wall of images in mixed sizes that fit
  together with no gaps.

### Added

- **Homepage wall:** all 37 components on a slowly turning 3D wall. The ones in the
  middle play their recordings, hovering stops the wall, and a click opens the
  component. It stays still under reduced motion.
- **Usage and docs on the page:** component and template pages show the usage
  example and written docs below the preview. The Code tab holds the install
  command and source.
- **Clearer docs:** each one opens with what the component is, then key facts,
  then topics you can expand.
- **Two-tone icons:** docs topics and sidebar sections have line icons with one
  part in the accent color.
- **Changelog page:** this page.
- **Copy page on guides:** installation and AI guides can be copied or viewed as
  Markdown, or opened in ChatGPT, Claude, Cursor or VS Code.
- **VS Code:** open any component in Copilot Chat from the "Open in" menu, and
  add the MCP server with one click on the AI agents page.

### Changed

- **Stacked Carousel:** cards change every 1.4 seconds instead of 1.8, and a tap
  on a phone no longer stops them. It is now a pure showcase: dragging, the arrow
  keys and the pause button are gone, along with the `showPauseControl` prop.
- **Code colors:** usage examples and source code now share one theme.
- **Footer:** links to templates, installation, AI agents and the contributing
  guide, lines up with the page, and is easier to tap on phones.

### Fixed

- **Feature Showcase:** the sample "Learn more" links no longer lead to missing
  pages.
- **Deposit Modal preview:** the state switch no longer touches the modal.
- **Code tab:** opening the source of a large component no longer freezes the
  page for a moment.
- **Trading Terminal:** dragging the chart divider no longer selects text in
  Safari.

### Internal

- `size:check` fails when a component or key page grows past its JavaScript
  limit, and `registry:check` now catches code that breaks in Safari.

## 2026-12-22: Bridge Hero and docs for AI agents

A 3D hero for bridge and swap sites, docs that agents can read, and a round of
fixes across the library.

### New components

- **Bridge Hero:** a 3D coin ring around the headline and a phone that builds
  itself in, with a `reveal` prop for your own build-in.

### Added

- **Fuller docs:** 16 components that had a line or two now cover options,
  accessibility, reduced motion and limits.
- **Markdown for agents:** any component, template or docs page returns markdown
  when asked with an `Accept: text/markdown` header, and `llms.txt` links to the
  markdown versions.
- **Agent skill discovery:** AI tools can find the Kick UI skill at
  `/.well-known/agent-skills/index.json`.

### Changed

- **New and Updated badges:** a cleaner design.
- **Less work off screen:** Pill Card, Stacked Carousel, Wave Carousel and the
  Perps Landing hero stop animating when out of view, and Cursor Web Fluid stops
  once its ink has faded.
- **Faster images:** eight chain logos are about a third of their old size, and
  catalog previews are cached for a year.

### Fixed

- **Snap Swap:** a balance of `NaN` or `Infinity` no longer crashes it.
- **Transaction Toast:** progress stays between 0 and 100%, also with a total
  of 0.
- **Scramble Text:** emoji are no longer split into broken characters.
- **Animated List:** arrow keys scroll to the selected row, Enter activates it,
  and the list shows a focus ring.
- **Pill Card:** the connecting lines stay visible under reduced motion, and a
  label that only looked like a button is no longer focusable.
- **Holder Testimonials:** the layout no longer jumps while the page loads, and
  "Copied" shows only on the holder that was copied.
- **Stacked Carousel:** a manual step restarts the autoplay timer, and removing
  items no longer misplaces cards.
- **Wave Carousel:** right-click and a second finger no longer start a drag, and
  linked tiles can be dragged with the mouse.
- **Cursor Web Fluid:** the first pointer move no longer causes a burst, and the
  docs list the right defaults.
- **Feature Showcase:** falls back to the first item when the active one is
  missing.
- **Trading Chart demo:** candles missed while offline load after it reconnects.
- **Perps Terminal:** two terminals can share a page, markets without sample data
  show a loading book instead of made-up prices, the USD size slider keeps its
  exact size, and Close and Cancel name their market for screen readers.
- **Trading Terminal:** adding to a position while it closes no longer leaves it
  stuck, invalid rows from a feed are ignored, and Close works when `onAccount`
  is passed without `onOrder`.
- **Perps Landing:** volume bars show under reduced motion, nav menus open and
  close correctly, and the hero chart is readable on tablets.
- **Docs on phones:** previews use each component's phone height, props tables
  are readable, and the GitHub link shows in the navbar.
- **Docs controls:** the mobile menu closes when a tablet is rotated, the theme
  shortcut no longer flashes, and code copy buttons show on focus and touch.

### Removed

- **Mag Dock:** the `active` item prop, which had no effect.

### Internal

- The sitemap gives a last-changed date for components and templates.
- The homepage heading reads as separate words to search engines and screen
  readers.
- The Docs install box no longer says "No command available" for components
  without dependencies when "Manual" was last used.
- Perps Terminal no longer re-renders when a price update changes nothing, and a
  resting limit order no longer saves the demo account on every price update.

## 2026-12-19: Video previews

### Added

- **Video previews:** catalog cards play a short recording of the real component
  on hover, or while in view on a phone. Swap widgets, wallets and testimonials
  get a full feature tour. Reduced motion keeps a still image.

### Internal

- `bun run previews:capture` records at 60 fps into `public/previews/<slug>/` and
  `src/generated/preview-videos.ts`. Pointer moves are eased, carets are hidden,
  and modal previews are cropped to the dialog.
- On touch, a card starts its video after 0.4s in view, so fast scrolling does
  not download every video.

## 2026-12-18: Glass Crack Button

### New components

- **Glass Crack Button:** a glass pill that fractures where you tap. The third
  tap splits it along the cracks, and it fuses back after about a second.

### Fixed

- **Perps Landing:** no longer scrolls sideways on phones.

## 2026-12-17: Loading, error and disconnected states

The Web3 widgets now cover the moments real apps hit: loading, failed and
disconnected.

### Added

- **Widget states:** Trading Chart, Order Book, Swap Panel, Snap Swap, Wallet
  Card, Glyph Card and Deposit Modal take a `status`. They show same-size
  placeholders while loading and an error with an optional Retry button.
- **Connect wallet:** Swap Panel, Snap Swap, Wallet Card and Glyph Card show a
  "Connect wallet" button when disconnected.
- **Empty states:** Order Book says "No orders yet" and Trading Chart "No data
  yet" instead of rendering nothing.
- **Real swaps only:** without `onSwap`, the button in Swap Panel and Snap Swap
  stays disabled instead of faking a success.
- **Usage examples for agents:** every component has one at
  `/r/<name>-demo.json`, so coding agents can see how to use it.
- **Prop descriptions:** every public prop has a one-line description and its
  default in the installed source.

### Changed

- **Mobile menus:** open in 300ms and close in 200ms, and appear instantly under
  reduced motion.
- **Lighter pages:** every page skips a 52 KB script, and the navbar responds
  sooner after load.
- **Pixel Image demo:** uses CC0 Nouns pixel art.

### Fixed

- **Exact amounts:** Swap Panel and Snap Swap pass the amount exactly as typed as
  `amountText`, so `1.000000000000000001` reaches your code without rounding.
- **Swap Panel tokens:** changing the pay token no longer changes the receive
  token, both sides can't start on the same token, and tokens that arrive late or
  in a new order are handled.
- **Swap Panel amounts:** pasted values like `1e-6` keep their value, very long
  amounts are rejected instead of cut, tiny rates no longer show as `0`, and
  "Minimum received" never rounds up.
- **Swap Panel orders:** the limit price sent matches the one shown, and limit
  price and slippage are locked while an order is pending.
- **Snap Swap:** limit orders pass the chosen `expiry`, and the balance check uses
  the exact amount at the token's decimals.
- **Trading Chart:** very small prices show their digits, Heikin Ashi has its own
  icon and matches the legend, and toolbar menus stay inside the card.
- **Wallet Card:** no longer shows `$0.00` while loading, and the chart stays
  inside the card.
- **Deposit Modal:** confirms a copy only for the address still shown.
- **Keyboard and screen readers:** focus is kept when widgets load or fail, state
  changes are announced, and Market and Limit are real toggle buttons.

### Internal

- `bun registry:agent-check` checks every component the way the shadcn MCP does,
  and `registry:check` fails on usage snippets that cannot be copy-pasted.
- Example items have descriptions (`usageDescription`), and components can ship
  extra examples (`moreExamples`).
- CONTRIBUTING.md has an "Agent-ready checklist", and the repo has a pull request
  template.
- New social preview image, and a LinkedIn link in the footer.
- Large components are split into several files.
- Template pages say which route to open in v0.
- The Next.js and AI agents guides have corrected steps.

## 2026-12-16: Six components and three trading templates

### New components

- **Embedded Wallet:** a wallet for email or Google sign-in, with one balance
  across Solana and EVM chains, and fund, send and receive screens.
- **Transaction Toast:** a toast for multi-step crypto transactions, with live
  progress, chain badges and failure recovery.
- **Order Book:** a bid and ask ladder with cumulative depth, spread and clickable
  prices.
- **Gel Button:** a glass button whose border swells toward the pointer and turns
  into a spinner and a check.
- **Stardust Button:** a dark button with a rotating multicolor border and a star
  grid that appears on hover.
- **Pixel Button:** a button that answers every press with a halftone dot ripple.

### Added

- **Templates:** [Perps Landing](/templates/perps-landing),
  [Trading Terminal](/templates/trading-terminal) and
  [Perps Terminal](/templates/perps-terminal), each installed with one command.
- **shadcn directory:** Kick UI is listed, so `npx shadcn@latest add
@kick-ui/<name>` works in any shadcn project with no setup.
- **AI-ready docs:** every component and template has a markdown version, linked
  from `llms.txt`.
- **Copy page:** copy a page as markdown or a ready-made prompt, or open it in v0,
  ChatGPT, Claude or Cursor.
- **Add to Cursor:** a button on the AI agents guide installs the shadcn MCP
  server.
- **Stacked Carousel:** drag, swipe or use the arrow keys to move between cards,
  with a pause button.
- **NFT Carousel:** a pause button for autoplay.
- **File tree:** components with many files show them in a collapsible tree.
- **Sounds:** copying and opening menus make a small sound, with a mute setting.

### Changed

- **Docs toolbar:** raised active keys on a recessed track, and menus that open
  faster.

### Fixed

- **Copy in Safari:** copying to the clipboard works.
- **Props tables:** seven components listed wrong defaults or missing props.
- **Docs menus:** menus, tooltips and sheets animate again.

### Internal

- Registry items have `categories` tags for shadcn MCP search, and seven items
  print a setup note after install.
- `DESIGN.md` documents the docs site design system.
- CONTRIBUTING.md has a "Using AI coding agents" section.
- The CLI guide's markdown version includes the `npx` prefix, and markdown docs
  nest each page's sections under "Documentation".
- `react-dom` matches `react` (19.2.8).

## 2026-11-17: Web3 cards and carousels

### New components

- **Wallet Card:** a wallet balance card with a self-drawing 24h chart and a
  border that lights up near the cursor.
- **Glyph Card:** a wallet card with a drifting ASCII and pixel-block background.
- **Route Tracker:** a live multi-hop swap and bridge route with a token map and
  step timeline.
- **Vault Carousel:** isometric security feature cards with filters and expandable
  details.
- **Holder Testimonials:** an expanding accordion of holder quotes, horizontal or
  vertical.
- **Wave Carousel:** two rows of images that move in a wave, with drag and
  inertia.
- **Feature Showcase:** a feature list with a matching visual for each item.

### Changed

- **Install folder:** components install into `components/ui/`, matching the docs.
  Existing installs keep working. After a reinstall, delete the old copy and
  update its imports.

### Fixed

- **Trading Chart:** installs again; its Timeframe Tabs dependency points at Kick
  UI.
- **Cursor Web Fluid:** renders nothing instead of crashing when WebGL is
  unavailable, and installs its types.
- **Deposit Modal:** builds in Next.js apps with `cacheComponents` and has no
  countdown mismatch.

## 2026-08-27: Install from the registry

### Added

- **Namespaced installs:** add components as `@kick-ui/<name>` through the shadcn
  CLI.
- **shadcn MCP:** coding agents can search and install Kick UI through the
  official shadcn MCP server.
- **MIT license:** free for personal and commercial work.

### Fixed

- **Cursor Web Fluid:** no longer blocks touch scrolling.
- **Animated List:** no longer traps Tab focus.
- **Stacked Carousel:** handles empty items, pauses on hover and focus, and
  respects reduced motion.
- **Pill Card:** the glow has the right color in light mode.
- **Mag Dock:** magnification no longer distorts when the page is scrolled.
- **Slide Text Button:** has an accessible label, a focus ring and the same
  animation from the keyboard.

### Internal

- SEO: metadata templates, dynamic OG images, JSON-LD, `sitemap.ts`, `robots.ts`
  and a branded `not-found.tsx`.
- CONTRIBUTING guide, commitlint, husky, lint-staged and Dependabot.
- Removed the custom `/api/mcp` server in favor of the shadcn MCP server.
- Removed dead code, unused dependencies and duplicate sources under
  `src/components/ui`.
