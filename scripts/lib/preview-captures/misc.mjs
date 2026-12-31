/**
 * Backgrounds, lists and sections catalog preview captures. Entry shape: see ./trial.mjs.
 * Slugs: cursor-web-fluid, perspective-grid, pixel-image, mag-dock, scroll-card,
 * feature-showcase, animated-list.
 * animated-list scrolls with small wheel steps.
 */

/** @type {Record<string, import("./trial.mjs").PreviewCapture>} */
const captures = {
  "cursor-web-fluid": {
    // WebGL fluid driven by pointer moves (needs the GPU flags in the capture
    // script). One smooth eased loop across the preview (a move every frame),
    // then ~1.1s with no input so the trail fades before the loop restarts.
    durationMs: 5000,
    posterAtMs: 2200,
    actions: [
      {
        atMs: 300,
        durationMs: 3600,
        path: [
          [0.12, 0.6],
          [0.3, 0.3],
          [0.5, 0.5],
          [0.7, 0.7],
          [0.88, 0.4],
          [0.7, 0.25],
          [0.5, 0.5],
        ],
      },
    ],
  },
  "perspective-grid": {
    // No autoplay: the cards have landed before recording starts, so the
    // pointer moves at once. It glides right along the third row and back
    // along the front row, and each card lifts as it passes.
    durationMs: 4400,
    posterAtMs: 1300,
    // The tilt leaves space below the cards; this centres the picture.
    css: ".component-preview>*{translate:0 34px}",
    actions: [
      {
        atMs: 250,
        durationMs: 3300,
        path: [
          [0.08, 0.63],
          [0.5, 0.63],
          [0.86, 0.63],
          [0.93, 0.7],
          [0.88, 0.78],
          [0.5, 0.78],
          [0.08, 0.78],
        ],
      },
      // End hover so the cards settle before the loop restarts.
      { atMs: 3650, leave: true },
    ],
  },
  "pixel-image": {
    // No autoplay: hovering runs a pixel wave to the hover image (waveDuration
    // 0.3s + tileDuration 0.15s, about 0.45s), and leaving runs it back. The
    // clip starts and ends on the default image, so it loops cleanly.
    durationMs: 3600,
    posterAtMs: 1800,
    // Makes the clip 800px wide, so it records at exactly 2x with no tile seams.
    clipPadding: 0.1,
    actions: [
      // Enter the image centre: default -> hover image.
      { atMs: 700, fx: 0.5, fy: 0.5 },
      { atMs: 860, fx: 0.52, fy: 0.48 },
      // Leave: hover image -> default, done by about 2.9s.
      { atMs: 2400, leave: true },
    ],
  },
  "mag-dock": {
    // No autoplay: icons magnify from pointer distance (onMouseMove clientX,
    // spring motion values). A slow eased sweep right then back, ending off
    // the dock so the icons return to rest before the loop. Extra padding
    // keeps the magnified icons and the widened dock inside the frame.
    durationMs: 4000,
    posterAtMs: 1150,
    clipPadding: 0.3,
    actions: [
      {
        atMs: 300,
        durationMs: 1500,
        path: [
          [0.22, 0.5],
          [0.78, 0.5],
        ],
      },
      {
        atMs: 1900,
        durationMs: 1000,
        path: [
          [0.78, 0.5],
          [0.4, 0.5],
        ],
      },
      { atMs: 3100, leave: true },
    ],
  },
  "scroll-card": {
    // Scroll-driven: the demo scrolls inside its own 40rem container
    // (overflow-y-auto, scrollHeight 500%), so wheel events at the clip centre
    // drive it. It scrolls down through the cards, then back up to the start
    // so the clip loops.
    durationMs: 6000,
    posterAtMs: 1600,
    actions: [
      // Down: 18 wheel steps of 150px, 140ms apart.
      ...Array.from({ length: 18 }, (_, i) => ({
        atMs: 300 + i * 140,
        wheel: { deltaY: 150 },
      })),
      // Up: the same distance back.
      ...Array.from({ length: 18 }, (_, i) => ({
        atMs: 3200 + i * 140,
        wheel: { deltaY: -150 },
      })),
    ],
  },
  "feature-showcase": {
    // No autoplay: clicking a row expands its text and swaps the phone mockup
    // (exit y -30, enter y 30, 0.35s). 1200x900 keeps the lg two-column layout
    // in a 4:3 frame. Glide to row 2, click, then row 3, then back to row 1.
    durationMs: 7000,
    posterAtMs: 1600,
    viewport: { width: 1200, height: 900 },
    actions: [
      {
        atMs: 200,
        durationMs: 700,
        path: [
          [0.6, 0.2],
          [0.25, 0.55],
        ],
      },
      { atMs: 1000, fx: 0.25, fy: 0.55, type: "click" },
      {
        atMs: 2500,
        durationMs: 600,
        path: [
          [0.25, 0.55],
          [0.25, 0.68],
        ],
      },
      { atMs: 3200, fx: 0.25, fy: 0.68, type: "click" },
      {
        atMs: 4800,
        durationMs: 600,
        path: [
          [0.25, 0.68],
          [0.25, 0.37],
        ],
      },
      { atMs: 5500, fx: 0.25, fy: 0.37, type: "click" },
      { atMs: 6200, leave: true },
    ],
  },
  "animated-list": {
    // Hover a few rows, scroll the list down in one wheel step per frame (rows
    // animate in), then back up so the loop ends where it starts. The wheel
    // deltas follow a trapezoid: gentle start over 16 frames, even speed, and
    // a gentle stop; 800px each way over 168 frames (2.8s).
    durationMs: 9000,
    measureSelector: ".component-preview .scrollbar-hide",
    clipPadding: 0.1,
    posterAtMs: 200,
    actions: (() => {
      const frames = 168;
      const ramp = 16;
      const distance = 800;
      const speed = distance / (frames - ramp);
      const position = (frame) => {
        if (frame <= ramp) return (speed * frame * frame) / (2 * ramp);
        if (frame <= frames - ramp) return speed * (frame - ramp / 2);
        const left = frames - frame;
        return speed * (frames - ramp) - (speed * left * left) / (2 * ramp);
      };
      const deltas = Array.from(
        { length: frames },
        (_, frame) => position(frame + 1) - position(frame),
      );
      return [
        {
          atMs: 300,
          durationMs: 1200,
          path: [
            [0.5, 0.85],
            [0.5, 0.3],
            [0.5, 0.55],
          ],
        },
        ...[108, 312].flatMap((startFrame, leg) =>
          deltas.map((delta, frame) => ({
            atMs: (startFrame + frame) * (1000 / 60),
            fx: 0.5,
            fy: 0.55,
            wheel: { deltaY: leg === 0 ? delta : -delta },
          })),
        ),
        { atMs: 8400, leave: true },
      ];
    })(),
  },
  "bridge-hero": {
    // One coin pulse: the phone builds itself in and an amount is typed.
    durationMs: 6000,
    posterAtMs: 3500,
    // The phone's build-in layer.
    startSelector: ".t-gen",
    crf: { webm: 40, mp4: 25 },
  },
};

export default captures;
