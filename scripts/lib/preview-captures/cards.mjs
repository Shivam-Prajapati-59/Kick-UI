/**
 * Cards and carousels catalog preview captures. Entry shape: see ./trial.mjs.
 * Slugs: holder-testimonials, folder-card, glyph-card, pill-card, wallet-card, stacked-carousel, vault-carousel, wave-carousel, curved-gallery.
 */

/** @type {Record<string, import("./trial.mjs").PreviewCapture>} */
const captures = {
  "holder-testimonials": {
    // Click through the holders left to right, then back to the first. The
    // collapsed pills right of the open card keep their positions, so the
    // --debug centres hold; mira's pill (far left once noor is open) is
    // the tablist's left edge plus half a pill.
    durationMs: 12000,
    posterAtMs: 1000,
    actions: [
      {
        atMs: 300,
        durationMs: 700,
        path: [
          [0.5, 0.85],
          [0.717, 0.5],
        ],
      },
      { atMs: 1100, fx: 0.717, fy: 0.5, type: "click" }, // kaito.base
      {
        atMs: 2600,
        durationMs: 400,
        path: [
          [0.717, 0.5],
          [0.783, 0.5],
        ],
      },
      { atMs: 3100, fx: 0.783, fy: 0.5, type: "click" }, // 0xRafa
      {
        atMs: 4600,
        durationMs: 400,
        path: [
          [0.783, 0.5],
          [0.849, 0.5],
        ],
      },
      { atMs: 5100, fx: 0.849, fy: 0.5, type: "click" }, // saoirse.eth
      {
        atMs: 6600,
        durationMs: 400,
        path: [
          [0.849, 0.5],
          [0.916, 0.5],
        ],
      },
      { atMs: 7100, fx: 0.916, fy: 0.5, type: "click" }, // noor.sol
      {
        atMs: 8800,
        durationMs: 800,
        path: [
          [0.916, 0.5],
          [0.084, 0.5],
        ],
      },
      { atMs: 9700, fx: 0.084, fy: 0.5, type: "click" }, // mira.eth
      { atMs: 10700, leave: true },
    ],
    viewport: { width: 1440, height: 1000 },
    measureSelector: '.component-preview [role="tablist"]',
  },
  "folder-card": {
    // Hover-only (whileHover "hover" variants). Frame just folder 01: the
    // demo wraps 3 folders in a flex-wrap row, so measure its first child.
    // Extra padding leaves room for the art that rises out of the folder.
    measureSelector: ".component-preview .flex-wrap.gap-6 > :first-child",
    // Hide folders 02 and 03 (layout kept) so only folder 01 shows.
    css: ".component-preview .flex-wrap.gap-6 > :not(:first-child){visibility:hidden!important}",
    clipPadding: 0.15,
    durationMs: 4000,
    posterAtMs: 1500,
    actions: [
      { atMs: 400, fx: 0.42, fy: 0.5 }, // enter folder 01
      { atMs: 700, fx: 0.48, fy: 0.47 },
      { atMs: 1000, fx: 0.54, fy: 0.44 },
      { atMs: 1300, fx: 0.58, fy: 0.45 },
      { atMs: 3000, leave: true },
    ],
  },
  "glyph-card": {
    // The canvas glyph field drifts on its own (rAF); a slow sweep across the
    // card adds the "+" button hover (rotate 90) near the top-right.
    durationMs: 4000,
    posterAtMs: 1800,
    actions: [
      { atMs: 600, fx: 0.25, fy: 0.55 },
      { atMs: 850, fx: 0.4, fy: 0.5 },
      { atMs: 1100, fx: 0.55, fy: 0.45 },
      { atMs: 1350, fx: 0.7, fy: 0.35 },
      { atMs: 1600, fx: 0.8, fy: 0.28 }, // "+" add button area
      { atMs: 3200, leave: true },
    ],
  },
  "pill-card": {
    // Icons loop every CYCLE = 2.4s (repeat: Infinity, stagger 0.15s), so two
    // cycles (4800ms) loop cleanly.
    durationMs: 4800,
    posterAtMs: 1500,
  },
  "wallet-card": {
    // The WebGL frame reacts to the pointer (hover glow follows the cursor);
    // sweep across the card, then leave so the glow fades out.
    durationMs: 4000,
    posterAtMs: 1600,
    actions: [
      { atMs: 400, fx: 0.15, fy: 0.4 },
      { atMs: 650, fx: 0.3, fy: 0.45 },
      { atMs: 900, fx: 0.45, fy: 0.5 },
      { atMs: 1150, fx: 0.6, fy: 0.55 },
      { atMs: 1400, fx: 0.75, fy: 0.5 },
      { atMs: 1650, fx: 0.85, fy: 0.45 },
      { atMs: 3000, leave: true },
    ],
  },
  "stacked-carousel": {
    // Autoplay interval defaults to 1400ms (stacked-carousel.tsx): three cards
    // = 4200ms, so it loops. No hover: hovering pauses autoplay.
    durationMs: 4200,
    posterAtMs: 1000,
  },
  "vault-carousel": {
    // No autoplay; the card art loops on its own (2.2s and 3.4s repeats, radar
    // on useAnimationFrame). Hovering the front card sets it live.
    durationMs: 4400,
    posterAtMs: 2000,
    actions: [{ atMs: 500, fx: 0.5, fy: 0.55 }],
  },
  "curved-gallery": {
    // The ring turns 4deg/s with no short cycle. Turn, stop on a hover (dims
    // the others and shows the name), then turn again.
    durationMs: 7500,
    posterAtMs: 1500,
    measureSelector: '[class*="group/gallery"]',
    clipPadding: 0.02,
    actions: [
      {
        atMs: 2600,
        path: [
          [0.75, 1],
          [0.62, 0.8],
          [0.42, 0.42],
        ],
        durationMs: 900,
      },
      { atMs: 4700, leave: true },
    ],
  },
  "wave-carousel": {
    // Continuous rAF drift at 28px/s (DEFAULT_SPEED); no hover, which slows
    // the drift. Any length loops acceptably since the motion is constant.
    // The demo is 800px tall: a 1280x900 viewport fits it, so the clip
    // frames the carousel instead of falling back to the full page.
    viewport: { width: 1280, height: 900 },
    durationMs: 5000,
    posterAtMs: 2500,
  },
};

export default captures;
