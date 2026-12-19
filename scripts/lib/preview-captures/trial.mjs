/**
 * Catalog preview captures for `bun run previews:capture`. Each batch file in
 * this folder default-exports a `Record<slug, PreviewCapture>`; the script merges
 * them and fails on a duplicate slug. Slugs must match the component docs.
 *
 * How a capture runs, per theme (light, dark):
 * 1. /preview/<slug>?t=<theme> loads in a 1000x750 CSS px desktop viewport at
 *    2x. The demo state switcher (Ready / Loading / Failed) is hidden.
 * 2. After `waitMs` of real time, the visible preview content is measured.
 *    The clip is that box padded by `clipPadding` on each side, grown to 4:3
 *    and kept inside the viewport (content bigger than the viewport uses the
 *    whole viewport).
 * 3. The page clock is frozen and advanced 1/60 s per frame. Timers, rAF,
 *    performance.now, Date.now and CSS/WAAPI animations all follow it, so the
 *    video is a smooth 60 fps however slow the screenshots are. Time 0 of the
 *    video is the moment recording starts (after `waitMs`).
 * 4. Frames are encoded to 800x600 WebM + MP4; the frame at `posterAtMs`
 *    becomes the WebP poster shown on the card at rest.
 *
 * Make `durationMs` one full cycle of the demo's own autoplay (interval,
 * carousel step, typing loop) so the clip loops without a jump.
 *
 * @typedef {object} PreviewCapture
 * @property {number} [durationMs=4000] Video length in ms (60 fps).
 * @property {number} [posterAtMs=2500] Frame used as the poster; must be
 *   within 0..durationMs. Pick a frame that shows the component at its best.
 * @property {number} [waitMs=3000] Real-time wait after load before recording
 *   starts (PREVIEW_WAIT_MS overrides the default). Below 1500, the layout is
 *   measured after 1500ms, then the page reloads and recording starts after
 *   `waitMs`, which catches mount animations from the start.
 * @property {number} [clipPadding=0.06] Padding around the measured content,
 *   as a fraction of its size on each side.
 * @property {boolean} [static=false] Allow a video whose frames barely change.
 *   Without it, the capture fails when over 90% of consecutive frames are
 *   identical (animation did not advance).
 * @property {{ width: number, height: number }} [viewport] Desktop viewport in
 *   CSS px (default 1000x750, always at 2x). Raise it when the demo is bigger
 *   than the default and would otherwise fall back to a full-viewport clip.
 * @property {string} [measureSelector] CSS selector; when set, the clip is
 *   built from the first match's rect instead of the whole preview content
 *   (for example to frame one card of a multi-card demo). Fails if nothing
 *   visible matches.
 * @property {number} [speed=1] Playback speed: each 60 fps frame advances the
 *   page clock by (1000/60) * speed ms. 0.6 plays the demo in slow motion
 *   (covers 0.6x of real time over durationMs). durationMs and atMs stay in
 *   output (video) time.
 * @property {string} [css] Extra CSS injected into the page for this slug only
 *   (real and debug runs), e.g. to hide demo siblings around the framed one.
 * @property {PreviewAction[]} [actions] Pointer and keyboard input in
 *   recording time.
 * @property {PreviewSetupStep[]} [setup] Real-time clicks after `waitMs`,
 *   before measuring and recording (e.g. open a modal), 300ms apart.
 * @property {number} [setupWaitMs=800] Settle time after the setup steps.
 *
 * @typedef {object} PreviewSetupStep
 * @property {string} [selector] Click the first match's centre.
 * @property {number} [fx] Or x as a fraction of the viewport width.
 * @property {number} [fy] And y as a fraction of the viewport height.
 * @property {number} [x] Or absolute viewport x in CSS px.
 * @property {number} [y] And absolute viewport y.
 * @property {"move" | "click"} [type="click"]
 *
 * @typedef {object} PreviewAction
 * @property {number} atMs When to fire, in ms from recording start. Actions
 *   fire just before the frame that covers `atMs`.
 * @property {number} [fx] Pointer x as a fraction (0..1) of the clip width.
 * @property {number} [fy] Pointer y as a fraction (0..1) of the clip height.
 * @property {number} [x] Absolute pointer x in viewport CSS px (use fx/fy
 *   unless you need a fixed point).
 * @property {number} [y] Absolute pointer y in viewport CSS px.
 * @property {"move" | "down" | "up" | "click"} [type="move"] Pointer event.
 *   "click" is a left-button press and release in the same frame. Pointer
 *   position is required for every type.
 * @property {{ deltaY: number, deltaX?: number }} [wheel] A wheel scroll at
 *   the clip centre (or at fx/fy, x/y if given). No `type` needed.
 * @property {true} [leave] Move the pointer off the content to (5, 5),
 *   ending hover. No position needed.
 * @property {[number, number][]} [path] Smooth pointer glide through these
 *   fx/fy points (Catmull-Rom curve, one move per frame) over `durationMs`.
 *   Only `atMs`, `path`, `durationMs` and `ease`.
 * @property {number} [durationMs] Glide length in ms (path only).
 * @property {"inOut" | "linear"} [ease="inOut"] Glide easing (path only).
 * @property {string} [text] Type this text into the focused element with
 *   Input.insertText, one character every 90ms from `atMs` (so React onChange
 *   fires per character). Only `atMs` and `text`; focus the input first with
 *   a click action.
 *
 * Every action needs `atMs` plus one of: a position (fx+fy or x+y), a `wheel`
 * (position optional), `leave: true`, `text` or `path`. Pointer moves are
 * instant jumps; use `path` for a smooth sweep.
 */

/** @type {Record<string, PreviewCapture>} */
const captures = {
  "nft-carousel": {
    // Three autoplay steps: NftCarousel interval defaults to 4000ms (and its
    // dot fill runs for the same 4000ms).
    durationMs: 12000,
  },
  "order-book": {
    // src/demos/order-book.tsx reseeds every 1000ms: exactly 4 updates.
    durationMs: 4000,
  },
  "card-stack": {
    // No autoplay loop: fan-out (~600ms after mount) plus the hover sweep.
    durationMs: 4000,
    // Start before the fan-out so the video shows stacked -> fanned -> hover.
    waitMs: 300,
    actions: [
      { atMs: 1500, fx: 0.05, fy: 0.5 },
      { atMs: 1700, fx: 0.16, fy: 0.5 },
      { atMs: 1950, fx: 0.27, fy: 0.5 },
      { atMs: 2150, fx: 0.38, fy: 0.5 },
      { atMs: 2350, fx: 0.5, fy: 0.5 },
      { atMs: 2550, fx: 0.62, fy: 0.5 },
      { atMs: 2750, fx: 0.73, fy: 0.5 },
      { atMs: 2950, fx: 0.84, fy: 0.5 },
      { atMs: 3200, fx: 0.95, fy: 0.5 },
      { atMs: 3600, leave: true },
    ],
  },
};

export default captures;
