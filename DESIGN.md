# Kick UI design system (docs site)

How kickui.xyz looks, moves and sounds. This covers the docs site only.
Registry components never set fonts, use shadcn design tokens and inherit the
host app (see CONTRIBUTING.md). Update this file in the same change whenever a
rule below changes or a new pattern is added.

## Principles

- Every value is a decision you can defend: radius, inset, duration, easing.
- Unseen details compound. Get the invisible ones right (concentric corners,
  stable widths, press feedback) even if nobody notices them one by one.
- Desktop, tablet (820) and phone (412) get equal priority. Check all three,
  in light and dark.
- shadcn `src/components/ui/*` stays stock. Custom looks are added with
  className or wrapper components (`KickButton`), never by editing ui files.
- No hover glows.

## Typography

- Sora for headings, DM Sans for body, DM Mono for code. Tokens
  `--font-heading`, `--font-sans`, `--font-mono` live in `@theme inline` in
  `src/app/globals.css`.
- DM Sans reads small: sidebar, card and subtitle text is 15px, group headings
  13px.
- Container: pages sit in a centred column, max 1720px, with a 24px gutter
  (16px on phones). The navbar, docs, and landing share it (`Container` and
  the homepage wall). The `wide` prop keeps its 1800px limit.
- The docs sidebar column is 270px wide
  (`src/app/(site)/(browse)/layout.tsx`), so the longest item name with a
  New/Updated badge stays on one line. From 1400px (written
  `min-[87.5rem]`, because Tailwind can't sort px next to rem) a 228px right
  column holds the 200px sponsor card; its 28px left padding makes the space
  on both sides of the page look equal (60px), because the sidebar has no
  border and the card does.
- Sidebar order: Follow for Updates, then Get Started (Introduction,
  Installation, MCP Server, Agent Skills, Changelog), then Wallet Kit (one
  row: a section with an `href` links from its heading), then the component
  categories. Setup guides (Next.js, Tailwind, utilities) stay out of
  the sidebar and are linked from Installation. The Get Started links carry a
  KickIcon each (`staticItemIcons`, MCP Server uses the MCP mark) in the row's
  text color; component rows have none. Component groups fold (`NavGroup`,
  grid rows): open by default, the choice is stored, and the group you
  are in opens on arrival. The chevron points right when folded and down when
  open.
- The phone menu (`MobileNav`) renders the sidebar's own `StaticSection` and
  `CategorySection`, so the two never drift. Rows and group headings are 44px
  tall on touch (`pointer-coarse:min-h-11`).
- New/Updated badges (`NavBadge`) are flat 18px chips with 5px
  corners, since raised means pressable: primary tint for New, neutral with a
  dashed border for Updated. The fill is opaque so it reads over preview videos. They come from the `added` and
  `updated` doc dates (21 and 14 days, newest 8), so set the date when a
  component ships or changes in a way users notice.
- `/preview/*` renders components in the host font (`.component-preview`).

## Color

- The theme is obsidian: near-black with a faint violet tint (hue 295), never pure black or plain grey. The shadcn tokens in `globals.css` hold it, so the site and every preview share it.
- In light mode the page and previews are near-white and cards sit a clear step darker (0.985 against 0.935). The fill separates them, never a stronger border, ring or shadow.
- `--primary` leads: it is the darkest thing on a light page (obsidian) and the brightest on a dark one (near-white silver), always with `--primary-foreground` text. `--foreground` stays one step softer than `--primary` in both modes, so a headline never outshines the main button. Text keeps at least 13:1 on the page background, without the glare of pure white on black.
- `--secondary` and the `kick-soft` faces stay close to the page background: enough to read as pressable, never enough to compete with the primary.
- Purple is kept for the brand: the logo, the footer wordmark, the homepage projector and code highlighting. Never use it for buttons, links or selected states.
- Links inside text are always underlined, since they have no color of their own.

## Surfaces (Kick utilities, `src/app/globals.css`)

Light and dark only swap the tokens (`--kick-*`); the utilities never change.

| Utility        | Looks like                                                                                                             | Use for                                                                               |
| -------------- | ---------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------- |
| `kick-primary` | Obsidian gradient, faint inner line, 2px ring inside the box that follows the gradient one step darker; silver in dark | The one main call to action                                                           |
| `kick-soft`    | Raised soft face                                                                                                       | Secondary buttons and pills                                                           |
| `kick-bezel`   | Soft face seated in a 3px recessed ring, no layout cost                                                                | Toolbar buttons, navbar GitHub pill, theme toggle (`KickButton variant="soft" bezel`) |
| `kick-well`    | Sunken field with inset shadow                                                                                         | Inputs, search, install command line, segmented-control tracks                        |
| `kick-key`     | Small raised keycap                                                                                                    | Keys inside a well, the active segment of a segmented control                         |

Rule of thumb: raised things are pressable, sunken things hold things.
A raised item sits on a sunken track, never the other way round (a sunken
item inside a raised pill reads as a hole).

In dark mode, raised soft faces and keycaps use a vertical top-lit gradient
edge. Bezel controls keep the recessed ring in both themes; wells use a subtle
light edge and deeper inset shadow.

## Radius

- `--kick-radius` (10px) is the radius of every Kick control: buttons, pills,
  wells, menus, the Copy page split button.
- Nested corners are concentric: **inner radius = outer radius − inset**,
  where inset = outer border + padding, and the inset is equal on all sides.
  - Segmented track: 1px border + `p-[3px]` = 4px inset, items
    `rounded-[calc(var(--kick-radius)-4px)]` (6px).
  - Menus: 1px border + 4px padding = 5px inset, items
    `rounded-[calc(var(--kick-radius)-5px)]` (5px).
  - Stock shadcn tabs (no border, `p-[3px]`, `rounded-lg` 9.6px): items
    `rounded-[calc(var(--radius-lg)-3px)]`.
- The item height must fill the track exactly: track height − 2×border −
  2×padding = item height (36 → 28, 32 → 24). Stock `TabsList` sets its height
  with `group-data-[orientation=horizontal]/tabs:h-9`, which beats a plain
  `h-8`; override with the same group variant.
- Verify radii by measuring in the browser (computed `border-radius` and the
  inner/outer rect gaps), not by eye.

## Components and patterns

- Kick controls are always `KickButton` (`variant`, `size`, `bezel`); split and
  segmented ones are `KickButtonGroup` + `KickButtonGroupItem` +
  `KickButtonSeparator` (`src/components/custom/KickButton.tsx`), never a
  hand-written `kick-soft` / `kick-bezel` class string on a button.
- **Segmented control** (Preview/Code, CLI/Manual, viewport sizes, ≤4 source
  files): `kick-well` track, `rounded-(--kick-radius)`, `p-[3px]`; active item is
  a `kick-key` keycap with `text-foreground`; inactive items are
  `text-muted-foreground`. Colour and shadow transition at 150ms ease-out.
- **Wallet Kit settings:** one table (`KIT_OPTIONS` in `src/lib/wallet-kit.ts`)
  drives the controls, the address, the prompt and the code, so a new setting is
  one entry. Every setting is one line: sliders carry their label and value
  inside the track, choices (segmented control) and text fields sit beside their
  label, and parts use switch rows (36px, 44px on touch). From `xl` the preview
  and panel are sized to the window (`100dvh`), so both end above its bottom
  edge and every tab fits without scrolling from about 790px tall; rows tighten
  under 900px, and only shorter windows scroll inside. Keep the page intro to one
  line there. Below `xl` the preview shrinks and sticks
  under the navbar, so every change is seen while it is made. Install commands
  and the generated code sit below both, and below `xl` the two copy buttons
  stick to the bottom of the panel. A Parts switch moves the preview to the screen
  it changes (`screenForPart`), so no switch looks dead. A still, made-up page
  sits behind the pop-up, so dimming and blur can be judged. Undo steps back one
  settled change at a time (one slider drag is one step).
  The setting groups are text tabs with an underline, not a segmented control:
  there are seven, and the provider row above already uses that shape. The Looks
  tab comes first. Its cards draw the real theme (`themeStyle`) on a small
  pop-up, two per row in the side panel and four from `sm` to `xl`. Networks are
  chips you can turn on and off, always in the same order.
- **Wallet Kit looks:** a look (`src/lib/wallet-kit-looks.ts`) sets colors and
  theme settings, never the provider, networks or text. Links store only its
  name (`look=vault`), so a published look must not change; add a new one.
- **Wallet Kit address:** the page, `/wallet-kit.md` (for agents) and
  `/r/wallet-kit.json` (for the shadcn CLI, `setup=1` adds the provider) read the
  same query through `parseKitQuery`, so a new setting works in all three.
- **Preview frame height**: each component's frame height comes from
  `src/components/docs/preview-sizes.ts` (desktop, tablet, mobile). On screens
  under `sm` the default (desktop) view uses the mobile height via CSS
  (`max-sm:`), so phones never get a desktop-height frame. Whole page sections
  are taller than a screen, so they are shown scaled down with `previewScales`
  to fit one screen; phone view and the full-page view show them at full size. Set
  heights from measured content so nothing scrolls inside the frame;
  one-screen sections
  (Bridge Hero) fill whatever height they get. Aim for 640px or less on desktop,
  so the whole preview shows without scrolling the page on a 1080p screen.
  Full-width sections set `fullPreview: true` so they reach the frame's edges.
- **Preview panel**: a `bg-background` panel (12px corners) in a `bg-card` tray
  (18px corners), separated by fill only: no grid, border or device frame. The
  panel stays centred and glides to 768 or 390 in 420ms
  `cubic-bezier(0.32,0.72,0,1)`; its height moves with it. A grip on each side
  drags it to any width from 320 up, with no transition while dragging. Arrow
  keys work too, and double-click resets. The width label beside the device icons
  reads the iframe, so it counts along. Below `lg` there are no grips or label. Sections in
  `previewScales` keep the three presets only.
- **Catalog cards** (`ComponentCatalogCard`): the preview sits in an inset media
  well, 8px from the 28px card's top and sides, `rounded-[20px]`, `p-3`, no ring,
  `bg-background` (the same fill as `/preview/*`, so captured videos blend in).
  The title block starts 16px below the well. Hover (fine pointers only) lifts
  the card to `bg-muted/50` over 200ms; press scales it to 0.99 over 120ms. No
  zoom: the video playing is the hover feedback, and videos have no fade or blur.
- **Homepage hero** (`src/components/landing/hologram/`): headline, two buttons
  (primary with an arrow that moves 2px on hover, and plain soft, no bezel),
  tech row and large counts on the left; on the right a control board, a
  projector and a speaker joined by cables. The projector throws the 16:9 film
  (`public/hero/film.<hash>.mp4`, key times in `chapters.ts`; new file, new hash) as a hologram.
  - The objects are flat drawings in white and lavender in both themes, with thin
    dark outlines (about 4 units, the `INK` width). Lime marks live things only:
    the lit key, the switch light, the board's screen and its left wire. The
    lime and white plug is only on that wire.
  - The switch, four keys and sound key are real buttons: each sinks on press and
    shows its name on
    hover, on focus, or for a moment after a tap.
  - The light is CSS (`light.module.css`): slow rays, rising dust and a small
    flicker. It moves only while the hero is on screen and the projector is on.
    The film has no border and no tint: it stays clean to its edge, the beam starts
    behind it, and only the glow (`.halo`) outlines it. On dark the beam turns pale as
    it reaches the screen, so a white film does not end at a hard step. On a key press
    film and beam blink together.
    Pause loops, never remove them, so nothing jumps. Reduced motion shows a
    still frame.
  - Background: fine violet dots around the screen in both themes (`.room` in
    `light.module.css`), on and off with the projector switch. They fade out where the
    beam shines, so the light stays clean. Light adds a pale violet
    light behind them and on the floor. Dark does not: a wide glow on black goes muddy.
  - Dark also has comets, about one every two seconds, falling down and left behind
    everything (`Comets`, `comets.module.css`). No stars. Text covers the sky
    (`sky.clear`), so a comet never cuts through a word. They pause off screen, not
    with the switch; reduced motion shows none.
  - The headline is one big bright line, "Animated Web3 UI", over one smaller muted
    line, "you can copy, own, and ship.". Both end at the same edge at every size
    (one `cqi` size, the second line 0.692 of it), and on desktop they sit just
    below the board's lime wire. The counts stay smaller than the headline, and
    the tech row is muted.
  - The projector switching on is the only entrance. The text, buttons and
    counts are there at once and never count up.
  - Phones get the whole kit in their own arrangement: board in front, projector
    in the middle, speaker on the right, every key at least 24px wide to tap.
    The counts go under the scene below `lg`.
  - Counts: equal space on both sides of each divider (`3cqi` on desktop, about
    48px), so they read as one group. Thirds of the width below `lg`.
- **Homepage component wall** (`ComponentWall`, `ComponentWallStage`): `BOXES`
  tiles a 54-column, 6-row ring with no gaps, so moving a box means moving its
  neighbours. Its size follows the screen height, so title, wall and button fit in
  one view, and on desktop it is as wide as the footer line. To widen it, add
  columns, because stretching boxes crops the recordings. Some components
  come twice, about half a ring apart, so both are never seen at once; the second
  is hidden from screen readers and Tab. It turns once in 162s
  and opens on Folder Card. Only boxes near
  the middle play (fewer on phones), and hover, keyboard focus and leaving
  the screen all stop it; reduced motion keeps it still. No pause button (owner's
  call). Hover
  dims the other boxes, scales the box to 1.03 and shows its name bottom-centre
  (200ms in, 150ms out, instant on keyboard focus),
  with an up-right arrow that slides in 75ms after it. Components whose catalog card
  is a live demo, or whose 4:3 recording a box would cut off, have wall-only recordings in `public/previews/wall/`, listed in
  `wall-videos.ts`.
- **Homepage footer** (`LandingFooter`): text, divider and wordmark share the page
  container's edges, the same as the navbar. Links are 15px, and at least 44px tall
  on touch screens. Never link `/playground`, which is an empty workspace.
- **Full-page view** (`/view/<slug>`, `ViewBar`): the expand button grows the docs
  preview over the page in 420ms, the same glide as the device widths, and changes
  the address to `/view/<slug>`. The iframe is never reloaded, so the demo keeps its
  state; `usePathname` decides if it is open, so browser Back and Forward work.
  Opened or refreshed directly, the same address is a page of its own. One floating
  bar, bottom centre: Back, name, theme toggle and Code (the docs page's Code tab,
  also `#code`). Bottom, because templates and heroes have their own navbar;
  `z-40`, so a demo's dialog covers it. Its buttons use `--kick-radius` and the bar
  adds its 8px padding to that, so the corners nest; site controls are never fully
  rounded. `/preview/<slug>` stays bare for the iframe and captures.
- **Toolbar buttons** (reload, full page): `KickButton` soft, `bezel`,
  `size="icon"`, 36px.
- **Demo state switcher** (`src/demos/shared/demo-state-switcher.tsx`): a small
  radio row 12px under a widget demo that flips it between data states
  (Ready, Loading, Failed). Demos also run in plain shadcn apps, so it uses only
  stock tokens (`border-border`, `bg-muted`), never `kick-*` utilities. Arrow
  keys move the selection. Widget states keep the ready layout's exact size:
  skeleton rows match real row heights, and failed/empty messages sit over the
  hidden layout so nothing shifts. Loading placeholders are sized by the hidden
  real content (swap-panel's `Skeleton`), not fixed boxes. Each widget
  announces its state through one always-mounted `sr-only` `role="status"`
  span kept outside the `aria-busy` data area; visible error/empty text is not
  a live region.
- **Install command line**: `kick-well`, h-9, Terminal icon, syntax-coloured
  tokens (npx pink, `shadcn@latest` foreground, `add` purple, URL lavender), copy
  button with icon crossfade. Content-width on wide screens, full row on phones.
- **Component and template page order**: preview, Usage, Props, written docs,
  then related components. Usage, Props and the written docs belong to the
  Preview tab; the Code tab holds only the install command and the source, so
  nothing shows twice. Usage and the written docs come from the `.mdx` file
  (`ComponentDocs.tsx`), prose is `max-w-3xl leading-7`, and code over 25 lines
  collapses to 38rem behind an Expand button. This code is highlighted on the
  server (`DocsCodeFrame`) with the same colours as the Code tab, both from
  `code-theme.ts`; do not use `CodeHighlighter` here, it ships a heavy script. The body supports only `##` headings, paragraphs, flat `-` lists, code
  fences, `` `code` ``, `**bold**` and links. Keep it easy to scan: paragraphs of
  one to three sentences, then a list. Inline code is a small `bg-muted` chip
  (`inline-markup.tsx`).
- Props tables stack below `md`: name and type on one line, then the default,
  then the description. The table roles are set by hand because `display` changes
  drop them.
- **Written docs layout** (`ComponentNotes.tsx`): an overview first, details on
  click. One h2 ("How it works", or "Setup guide" on templates), then:
  1. An opening line at `text-lg` that says what the component is.
  2. Optional key facts: a list of exactly three `**Label:**` items before the
     first `##` becomes three small cards.
  3. One panel with a row per `##` topic: keycap icon, name, a one-line preview
     (the topic's labels, or its first sentence) and a chevron. Rows are native
     `<details>`, so they need no JavaScript and closed text stays in the HTML.
     The first row starts open; with three topics or fewer, all do.
     Inside a topic, a list whose items all open with `**Label:**` or `` `name`: ``
     lines up in two columns and stacks on phones; do not mix labelled and plain
     items. Rows open in 200ms and close in 150ms with the strong ease-out, and
     switch instantly under reduced motion. The text itself never animates.
- **Icons** (`src/components/svgs/icons/KickIcons.tsx`): docs topics, sidebar
  sections and the changelog use one two-tone set on Lucide's 24px grid and 2px
  line, starting from Lucide shapes where a known one exists. One part is the
  accent: an accent line, with a 20% tint inside closed shapes, never a solid
  block, which overpowers the outline at 16px. Set `--icon-accent` on a parent to
  color it (`--primary` in keycaps and the sidebar); it follows the text color
  otherwise. Pick a shape people know, and check it at 16px. The AI agent robot is
  the one solid icon. Small controls
  (copy, search, close, arrows) stay on lucide, because people know them.
- **Changelog** (`/changelog`): rendered from `CHANGELOG.md`, one block per
  `## YYYY-MM-DD: Title`. "New components" entries become catalog cards, other
  sections become expandable rows, and "Internal" is skipped. Only the latest
  release starts open. Every entry opens with a short `**Label:**`.
- **Source code files** (`RegistrySource.tsx`): up to 4 files use the
  segmented control (wraps, never scrolls sideways). More than 4: a file
  explorer from md up: a `kick-well` file tree (14rem at md, 16rem at lg,
  sticky, scrolls on its own), code on the right. Single-child folder chains
  compact into one row; folders use a chevron, tinted folder icon, sans name
  and file count, while file rows use mono names and file-type icons. Each
  rows indent by margin (16px per level), so the selection keycap starts at its
  row's indent and guide lines never cross it. Guides sit under the chevron
  centre, and the active folder's guide is brighter. Folders collapse instantly. On
  phones: a native `<select>` with one
  `<optgroup>` per folder (16px text so iOS doesn't zoom).
- **Template pages** get the same header as components: title row with the
  Copy page split button, install line in the toolbar, `/templates/<slug>.md`.
- **Copy page split button**: sizes to its longest label; labels are stacked
  in one grid cell and blend with the icon. The menu's copy rows (Markdown,
  prompt, usage example, component source, install command) keep the menu
  open and turn their own icon into the check, so the feedback is where you
  clicked. Guides show only Markdown and prompt; templates skip source.
  "Copy prompt" copies the full prompt from `src/lib/ai-prompt.ts` (steps plus the page's Markdown); the "Open in" links keep the short one because it travels in the address.
- **Copy icon**: every copy button uses `CopyIcon`
  (`src/components/custom/CopyIcon.tsx`), the same motion as the Connect Wallet
  pop-up: the icon fades, scales to 0.8 and blurs 2px over 250ms while a check
  draws itself in 350ms. Don't hand-build a Copy/Check swap.
- **Guide pages** (`/docs/<slug>`) carry the same Copy page split button in the
  title row. Their menu has no v0 row, because a guide has nothing to install.
- **Wallet Kit** has it too (`AiActions`): every item carries the current
  design. No Copy prompt or source rows, because the page already has both.
  Below `sm` it sits under the description.
- **Sponsor card** (`SponsorCard`): one right rail on every browse page
  (components, guides, templates), from 1400px (written
  `min-[87.5rem]`, because Tailwind can't sort px next to rem). Its top edge lines
  up with the page title row, and it sticks under the navbar. Below 1400px it
  sits after the page in the content column. Pages with `data-wide` (Wallet Kit)
  opt out and hide it.
- **On this page** (`OnThisPage`): under the sponsor card from 1400px. It
  reads the page's own `h2[id]` headings, plus topic rows inside `[data-toc]`,
  so new sections appear by themselves. The line and mark match the sidebar's:
  both start at the same left edge, so the mark covers the line.
- **Guide layout** (`GuidePage`): one `max-w-3xl` column, centred between the
  sidebar and the right rail at every width, so the title, text and
  cards share both edges. 48px between sections, 16px inside one.
- **Copy cards** (`CopyCard.tsx`, guide pages): anything to copy is a row in a
  well, with an icon, an optional label and a raised copy button. Commands that
  follow each other share one card, and the package manager choice shows once
  per page, above the first command that uses it. Files get a name row above the
  code, and output that is only there to read has no copy button. On phones,
  commands wrap between words, never inside one.
- **Star card** (`StarPrompt`): bottom right, at most once per visitor and only
  after they copied something. Never on page load, never takes focus.
- **Open in menu** (v0, ChatGPT, Claude, Cursor, VS Code): real brand logos
  (Simple Icons, CC0, paths byte-identical to the source), trailing
  `ArrowUpRight`, `collisionPadding={12}`, aligned to the trigger. Rows come from
  `AiLinkItems`. Links that open a
  desktop app (VS Code, "Add to Cursor") are hidden on touch screens.
- **Demo state switch** (Ready, Loading, Failed): 12px or more from the
  component, never touching it.

## Motion

Built on Emil Kowalski's rules (`.claude/skills/emil-design-eng`).

- Easing: `cubic-bezier(0.23, 1, 0.32, 1)` for UI. Never ease-in.
- Durations: press 100–160ms, tooltips 150ms, menus open 200ms and close
  150ms (closing is faster than opening).
- Drawers and sheets (mobile nav, components menu): open 300ms, close 200ms on
  the iOS drawer curve `cubic-bezier(0.32, 0.72, 0, 1)`, set by className on
  `SheetContent`; reduced motion shows them instantly.
- Sidebar groups open in 240ms and close in 200ms on `ease`, chevron in step, and only when clicked: arriving on a page opens its group at once. The active mark is the hover mark kept on, so it never slides across the list.
- Every pressable thing: `active:scale-[0.97]` with `transition-[scale,...]`.
  Tailwind v4 sets the `scale` property, so a list that names `transform` jumps.
- Icon swaps crossfade: opacity, scale 0.5 → 1, blur 2px → 0. Copy icons are
  the exception: they use `CopyIcon` (scale 0.8).
- Name the transitioned properties; never `transition-all`.
- Chevrons rotate 180° when their menu is open.
- `tw-animate-css` is imported site-wide; shadcn's animate-in/out classes
  depend on it.
- Reduced motion: fade only (no zoom, slide or scale). Every motion class has a
  `motion-reduce:` counterpart.
- Things used many times a day (tabs, keyboard actions) barely animate: colour
  only.

## Sound

- One pack: uisfx `minimal`, via `src/lib/sound.ts`. Don't add other packs.
- Cues: copy (one chime per "Copied" cycle, `useCopyChime`), error
  (`playErrorCue`), menu open (`playOpenCue`). Call `unlockSound()` on the
  user gesture first.
- Sound fires on the same frame as the visual change and respects the mute
  setting.

## Accessibility

- Status changes are announced (copy results via a live region or the
  accessible name).
- Hidden sizing copies are `aria-hidden`.
- Keyboard: tabs use Radix arrow-key navigation; focus is visible
  (`focus-visible:ring`), and focused split-button halves raise `z-10`.

## Performance (see AGENTS.md for the full list)

- WebP images about 2× the display size; `loading="lazy"` on any image in
  linked pages.
- Heavy libraries load only in their own component.
- Demos render immediately with static fake data.
