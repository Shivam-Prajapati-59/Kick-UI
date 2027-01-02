/**
 * Web3 widgets catalog preview captures. Entry shape: see ./trial.mjs.
 * Slugs: route-tracker, snap-swap, swap-panel, timeframe-tabs, trading-chart,
 * deposit-modal, embedded-wallet, connect-wallet, secret-phrase-card, crypto-checkout,
 * crypto-pricing.
 * Removed: transaction-toast, venue-selector (portal/overlay forces a
 * full-viewport clip, widget too small; they keep stills).
 *
 * Modals: `measureSelector: '[role="dialog"]'` crops tightly around the panel
 * and `css` clears the dimmed backdrop so the crop edges match the page.
 *
 * `clipPadding: 10` forces the full 1000x750 viewport (the padded box no
 * longer fits). Use it when the showpiece renders in a portal or a fixed
 * layer outside the measured demo root (modals, toasts, dropdowns). fx/fy are
 * then plain viewport fractions.
 */

/** @type {Record<string, import("./trial.mjs").PreviewCapture>} */
const captures = {
  "route-tracker": {
    // src/demos/route-tracker.tsx "Live" mode: three 2200ms steps, then
    // 3000ms on the completed state = 9600ms per loop.
    durationMs: 9600,
    posterAtMs: 2500,
  },
  "snap-swap": {
    // Feature tour (clip = full 1000x750 viewport, so fx/fy are viewport
    // fractions; positions from --debug): type an amount, flip the pair with
    // the middle button and back, Half then Max, Limit and back to Market,
    // then slippage 1 and back to Auto. Once the quote loads the card grows
    // and re-centres 0.035 higher (Limit: another 0.048), so every target
    // after typing is shifted up from its --debug position.
    durationMs: 13500,
    posterAtMs: 1800,
    actions: [
      {
        atMs: 300,
        durationMs: 700,
        path: [
          [0.5, 0.75],
          [0.448, 0.361],
        ],
      },
      { atMs: 1100, fx: 0.448, fy: 0.361, type: "click" },
      { atMs: 1300, text: "1.25" },
      {
        atMs: 2300,
        durationMs: 500,
        path: [
          [0.448, 0.361],
          [0.5, 0.409],
        ],
      },
      { atMs: 2900, fx: 0.5, fy: 0.409, type: "click" }, // flip
      { atMs: 3900, fx: 0.5, fy: 0.409, type: "click" }, // flip back
      {
        atMs: 4500,
        durationMs: 500,
        path: [
          [0.5, 0.409],
          [0.617, 0.273],
        ],
      },
      { atMs: 5100, fx: 0.617, fy: 0.273, type: "click" }, // Half
      {
        atMs: 5600,
        durationMs: 300,
        path: [
          [0.617, 0.273],
          [0.663, 0.273],
        ],
      },
      { atMs: 6000, fx: 0.663, fy: 0.273, type: "click" }, // Max
      {
        atMs: 6600,
        durationMs: 600,
        path: [
          [0.663, 0.273],
          [0.436, 0.194],
        ],
      },
      { atMs: 7300, fx: 0.436, fy: 0.194, type: "click" }, // Limit
      {
        atMs: 8800,
        durationMs: 400,
        path: [
          [0.436, 0.194],
          [0.357, 0.146],
        ],
      },
      { atMs: 9300, fx: 0.357, fy: 0.146, type: "click" }, // Market
      {
        atMs: 9900,
        durationMs: 600,
        path: [
          [0.357, 0.146],
          [0.598, 0.186],
        ],
      },
      { atMs: 10600, fx: 0.598, fy: 0.186, type: "click" }, // slippage 1
      {
        atMs: 11500,
        durationMs: 400,
        path: [
          [0.598, 0.186],
          [0.534, 0.186],
        ],
      },
      { atMs: 12000, fx: 0.534, fy: 0.186, type: "click" }, // Auto
      { atMs: 12600, leave: true },
    ],
  },
  "swap-panel": {
    // Feature tour (positions from --debug): type an amount, flip the pair
    // with the middle button and back, Half then Max, invert the rate and
    // back, then open settings, pick 1% and back to 0.5%, close. Limit is
    // skipped: it grows the card past the 750px viewport.
    durationMs: 14000,
    posterAtMs: 1800,
    actions: [
      {
        atMs: 300,
        durationMs: 700,
        path: [
          [0.5, 0.8],
          [0.444, 0.345],
        ],
      },
      { atMs: 1100, fx: 0.444, fy: 0.345, type: "click" },
      { atMs: 1300, text: "1.25" },
      {
        atMs: 2300,
        durationMs: 500,
        path: [
          [0.444, 0.345],
          [0.5, 0.438],
        ],
      },
      { atMs: 2900, fx: 0.5, fy: 0.438, type: "click" }, // flip
      { atMs: 3900, fx: 0.5, fy: 0.438, type: "click" }, // flip back
      {
        atMs: 4500,
        durationMs: 500,
        path: [
          [0.5, 0.438],
          [0.614, 0.397],
        ],
      },
      { atMs: 5100, fx: 0.614, fy: 0.397, type: "click" }, // Half
      {
        atMs: 5600,
        durationMs: 300,
        path: [
          [0.614, 0.397],
          [0.66, 0.397],
        ],
      },
      { atMs: 6000, fx: 0.66, fy: 0.397, type: "click" }, // Max
      {
        atMs: 6600,
        durationMs: 600,
        path: [
          [0.66, 0.397],
          [0.359, 0.639],
        ],
      },
      { atMs: 7300, fx: 0.359, fy: 0.639, type: "click" }, // invert rate
      { atMs: 8100, fx: 0.359, fy: 0.639, type: "click" }, // and back
      {
        atMs: 8700,
        durationMs: 700,
        path: [
          [0.359, 0.639],
          [0.679, 0.221],
        ],
      },
      { atMs: 9500, fx: 0.679, fy: 0.221, type: "click" }, // settings
      {
        atMs: 10100,
        durationMs: 400,
        path: [
          [0.679, 0.221],
          [0.639, 0.334],
        ],
      },
      { atMs: 10600, fx: 0.639, fy: 0.334, type: "click" }, // 1%
      {
        atMs: 11300,
        durationMs: 300,
        path: [
          [0.639, 0.334],
          [0.566, 0.334],
        ],
      },
      { atMs: 11700, fx: 0.566, fy: 0.334, type: "click" }, // 0.5%
      {
        atMs: 12300,
        durationMs: 400,
        path: [
          [0.566, 0.334],
          [0.679, 0.221],
        ],
      },
      { atMs: 12800, fx: 0.679, fy: 0.221, type: "click" }, // close
      { atMs: 13300, leave: true },
    ],
  },
  "timeframe-tabs": {
    // No autoplay. Click through the pills so the active indicator slides:
    // 4H, 15m, 1m, then back to the default 1H. Pill centres are estimated
    // from six ~44px pills + divider + 36px chevron, padded 6% in the clip.
    durationMs: 4000,
    posterAtMs: 1000,
    actions: [
      { atMs: 300, fx: 0.751, fy: 0.5 },
      { atMs: 500, fx: 0.751, fy: 0.5, type: "click" },
      { atMs: 1300, fx: 0.371, fy: 0.5, type: "click" },
      { atMs: 2100, fx: 0.117, fy: 0.5, type: "click" },
      { atMs: 2900, fx: 0.624, fy: 0.5, type: "click" },
      { atMs: 3500, leave: true },
    ],
  },
  "trading-chart": {
    // Live feed ticks arrive over the network (not on the virtual clock).
    // The signature move is the crosshair: sweep it across the plot.
    durationMs: 4000,
    posterAtMs: 2400,
    actions: [
      { atMs: 600, fx: 0.15, fy: 0.5 },
      { atMs: 800, fx: 0.22, fy: 0.48 },
      { atMs: 1000, fx: 0.3, fy: 0.5 },
      { atMs: 1200, fx: 0.38, fy: 0.52 },
      { atMs: 1400, fx: 0.46, fy: 0.5 },
      { atMs: 1600, fx: 0.54, fy: 0.48 },
      { atMs: 1800, fx: 0.62, fy: 0.5 },
      { atMs: 2000, fx: 0.7, fy: 0.52 },
      { atMs: 2200, fx: 0.78, fy: 0.5 },
      { atMs: 2400, fx: 0.85, fy: 0.5 },
      { atMs: 3200, leave: true },
    ],
  },
  "deposit-modal": {
    // The demo opens the modal on load. Glide to the copy button and copy the
    // address (the icon swaps to a check), then leave.
    durationMs: 5000,
    posterAtMs: 1200,
    measureSelector: '[role="dialog"]',
    clipPadding: 0.08,
    css: '[class~="bg-black/60"]{background:transparent!important;backdrop-filter:none!important}.component-preview>*{opacity:0}',
    actions: [
      {
        atMs: 300,
        durationMs: 900,
        path: [
          [0.3, 0.3],
          [0.81, 0.675],
        ],
      },
      { atMs: 1400, fx: 0.81, fy: 0.675, type: "click" },
      { atMs: 3600, leave: true },
    ],
  },
  "embedded-wallet": {
    // Open the returning user's wallet (first account button) before
    // measuring, then crop to the dialog.
    durationMs: 9000,
    posterAtMs: 100,
    measureSelector: '[role="dialog"]',
    clipPadding: 0.08,
    setup: [{ selector: '.component-preview button[class*="rounded-full"]' }],
    setupWaitMs: 1000,
    css: '[class~="bg-black/40"]{background:transparent!important}.component-preview>*{opacity:0}',
    // Feature tour: Send (type an amount), Back, Receive (QR), Back, Fund,
    // Back. Send-view positions were probed with --debug and mapped onto
    // this home-view clip (920x690 at 40,6).
    actions: [
      {
        atMs: 200,
        durationMs: 450,
        path: [
          [0.45, 0.6],
          [0.5, 0.349],
        ],
      },
      { atMs: 700, fx: 0.5, fy: 0.349, type: "click" }, // Send
      {
        atMs: 1100,
        durationMs: 250,
        path: [
          [0.5, 0.349],
          [0.441, 0.349],
        ],
      },
      { atMs: 1450, fx: 0.441, fy: 0.349, type: "click" }, // Amount
      { atMs: 1550, text: "2.5" },
      {
        atMs: 2350,
        durationMs: 450,
        path: [
          [0.441, 0.349],
          [0.317, 0.112],
        ],
      },
      { atMs: 2850, fx: 0.317, fy: 0.112, type: "click" }, // Back
      {
        atMs: 3250,
        durationMs: 450,
        path: [
          [0.317, 0.112],
          [0.635, 0.349],
        ],
      },
      { atMs: 3750, fx: 0.635, fy: 0.349, type: "click" }, // Receive
      {
        atMs: 4800,
        durationMs: 450,
        path: [
          [0.635, 0.349],
          [0.33, 0.12],
        ],
      },
      { atMs: 5350, fx: 0.33, fy: 0.12, type: "click" }, // Back
      {
        atMs: 5700,
        durationMs: 400,
        path: [
          [0.33, 0.12],
          [0.365, 0.349],
        ],
      },
      { atMs: 6200, fx: 0.365, fy: 0.349, type: "click" }, // Fund
      {
        atMs: 7200,
        durationMs: 400,
        path: [
          [0.365, 0.349],
          [0.32, 0.115],
        ],
      },
      { atMs: 7650, fx: 0.32, fy: 0.115, type: "click" }, // Back
      { atMs: 8150, leave: true },
    ],
  },
  "connect-wallet": {
    // Feature tour: open the pop-up, pick MetaMask (connects after 1600ms,
    // then the pop-up closes), send 0.05 ETH and wait for Confirmed. The
    // 880px viewport makes the 380px pop-up fill the card; clipPadding 10
    // records all of it, so fx/fy are viewport fractions.
    durationMs: 12200,
    posterAtMs: 1900,
    viewport: { width: 880, height: 660 },
    clipPadding: 10,
    css: 'html{scrollbar-gutter:auto!important}[class~="bg-black/40"]{background:transparent!important}',
    actions: [
      {
        atMs: 200,
        durationMs: 600,
        path: [
          [0.62, 0.8],
          [0.407, 0.5],
        ],
      },
      { atMs: 900, fx: 0.407, fy: 0.5, type: "click" }, // Connect Wallet
      {
        atMs: 1400,
        durationMs: 500,
        path: [
          [0.407, 0.5],
          [0.5, 0.325],
        ],
      },
      { atMs: 2000, fx: 0.5, fy: 0.325, type: "click" }, // MetaMask
      {
        atMs: 4300,
        durationMs: 500,
        path: [
          [0.5, 0.325],
          [0.578, 0.5],
        ],
      },
      { atMs: 5000, fx: 0.578, fy: 0.5, type: "click" }, // Send 0.05 ETH
      {
        atMs: 5400,
        durationMs: 600,
        path: [
          [0.578, 0.5],
          [0.88, 0.8],
        ],
      },
    ],
  },
  "secret-phrase-card": {
    // Feature tour: hold for 900ms (past the 700ms threshold), wait for the
    // 600ms check and ~1.4s reveal, pause so the words can be read, press
    // Hide, wait, then release early after 400ms so the hold cancels. The
    // poster shows the open lock with green dots.
    // Positions are from a 420x422 card in a 4:3 clip: full-width hold button
    // at fy 0.84, right-half Hide button at fx 0.65.
    durationMs: 10600,
    posterAtMs: 2800,
    css: 'div:has(> [aria-label="Lock colour"]){display:none!important}',
    actions: [
      {
        atMs: 300,
        durationMs: 500,
        path: [
          [0.5, 0.95],
          [0.5, 0.84],
        ],
      },
      { atMs: 1000, fx: 0.5, fy: 0.84, type: "click", holdMs: 900 }, // hold to reveal
      {
        atMs: 5500,
        durationMs: 500,
        path: [
          [0.5, 0.84],
          [0.65, 0.84],
        ],
      },
      { atMs: 6200, fx: 0.65, fy: 0.84, type: "click" }, // Hide
      {
        atMs: 7600,
        durationMs: 600,
        path: [
          [0.65, 0.84],
          [0.5, 0.84],
        ],
      },
      { atMs: 8400, fx: 0.5, fy: 0.84, type: "click", holdMs: 400 }, // early release
      { atMs: 10200, leave: true },
    ],
  },
  "crypto-checkout": {
    // Feature tour: Card, PayPal, back to Crypto, pick MetaMask (connects
    // after 1600ms), pay (1300ms + 1900ms), then the receipt prints. speed 1.2
    // shortens those waits. The card is pinned near the top, so it does not
    // jump when the demo box changes height. It is zoomed 1.25x until the
    // receipt mounts, then eases back so the whole receipt fits. clipPadding
    // 10 records the full viewport, so fx/fy are viewport fractions of the
    // zoomed card.
    durationMs: 13000,
    posterAtMs: 6800,
    speed: 1.2,
    viewport: { width: 720, height: 540 },
    clipPadding: 10,
    measureSelector: '[class~="min-h-[496px]"]',
    css:
      'html{scrollbar-gutter:auto!important}div[class~="h-11"][class~="w-full"][class~="justify-center"]{display:none!important}' +
      '[class~="min-h-[496px]"]{position:fixed;top:17px;left:170px;width:380px;transform-origin:50% 0;scale:1.25;transition:scale .4s cubic-bezier(.32,.72,0,1)}[class~="min-h-[496px]"]:has([class~="font-mono"]){scale:1}',
    actions: [
      {
        atMs: 150,
        durationMs: 500,
        path: [
          [0.45, 0.6],
          [0.256, 0.305],
        ],
      },
      { atMs: 800, fx: 0.256, fy: 0.305, type: "click" }, // Card
      {
        atMs: 1500,
        durationMs: 350,
        path: [
          [0.256, 0.305],
          [0.578, 0.305],
        ],
      },
      { atMs: 2000, fx: 0.578, fy: 0.305, type: "click" }, // PayPal
      {
        atMs: 2650,
        durationMs: 250,
        path: [
          [0.578, 0.305],
          [0.729, 0.305],
        ],
      },
      { atMs: 3000, fx: 0.729, fy: 0.305, type: "click" }, // Crypto
      {
        atMs: 3400,
        durationMs: 400,
        path: [
          [0.729, 0.305],
          [0.5, 0.729],
        ],
      },
      { atMs: 3950, fx: 0.5, fy: 0.729, type: "click" }, // Choose a wallet
      {
        atMs: 4300,
        durationMs: 400,
        path: [
          [0.5, 0.729],
          [0.5, 0.269],
        ],
      },
      { atMs: 4850, fx: 0.5, fy: 0.269, type: "click" }, // MetaMask
      {
        atMs: 6400,
        durationMs: 400,
        path: [
          [0.5, 0.269],
          [0.5, 0.8725],
        ],
      },
      { atMs: 7000, fx: 0.5, fy: 0.8725, type: "click" }, // Pay 29.00 USDC
      {
        atMs: 7300,
        durationMs: 500,
        path: [
          [0.5, 0.8725],
          [0.93, 0.95],
        ],
      },
    ],
  },
  "crypto-pricing": {
    // Feature tour: the coin line and glass color turn every 2000ms, Monthly
    // and Yearly roll the digits, then Choose Growth opens the checkout. The
    // section is laid out 840px wide and zoomed 1.62x on the featured card;
    // once the billing switch is gone (checkout open) it eases back to full
    // size. All plans at the end returns to the opening shot for the loop.
    // clipPadding 10 records the full viewport, so fx/fy are viewport
    // fractions.
    durationMs: 13000,
    posterAtMs: 1500,
    // Moving gradients on the whole card: the default compression made the
    // file bigger than any other preview.
    crf: { webm: 36, mp4: 25 },
    viewport: { width: 860, height: 645 },
    clipPadding: 10,
    css:
      "html{scrollbar-gutter:auto!important}body{overflow:hidden}" +
      ".component-preview{padding:0!important;align-items:flex-start!important}" +
      ".component-preview>div{flex:none;width:840px!important;max-width:none!important;margin-top:-60px;transform-origin:50% 0;translate:0 -98px;scale:1.62;transition:scale .6s cubic-bezier(.32,.72,0,1),translate .6s cubic-bezier(.32,.72,0,1)}" +
      '.component-preview>div:not(:has(input[value="monthly"])){scale:1;translate:0 -24px}',
    actions: [
      { atMs: 4300, fx: 0.363, fy: 0.094, type: "click" }, // Monthly
      { atMs: 6500, fx: 0.637, fy: 0.094, type: "click" }, // Yearly
      { atMs: 8400, fx: 0.5, fy: 0.863 },
      { atMs: 8700, fx: 0.5, fy: 0.863, type: "click" }, // Choose Growth
      { atMs: 8900, leave: true },
      { atMs: 11700, fx: 0.5, fy: 0.079, type: "click" }, // All plans
      { atMs: 11800, leave: true },
    ],
  },
  "price-chart": {
    durationMs: 11000,
    posterAtMs: 50,
    waitMs: 5000,
    viewport: { width: 660, height: 495 },
    css:
      "html{scrollbar-gutter:auto!important}body{overflow:hidden}" +
      ".component-preview{padding:0!important}.component-preview>div{gap:10px!important}" +
      '[aria-label="Chart colours"],[aria-label="Preview state"]{display:none!important}',
    // Tour: read the line, 1W, 1Y, Solana, read it, then back to the opening
    // state for the loop.
    actions: [
      {
        atMs: 100,
        durationMs: 2100,
        path: [
          [0.288, 0.545],
          [0.424, 0.475],
          [0.53, 0.535],
          [0.636, 0.455],
          [0.742, 0.485],
        ],
      },
      {
        atMs: 2300,
        durationMs: 400,
        path: [
          [0.742, 0.485],
          [0.451, 0.756],
        ],
      },
      { atMs: 2750, fx: 0.451, fy: 0.756, type: "click" }, // 1W
      {
        atMs: 3600,
        durationMs: 350,
        path: [
          [0.451, 0.756],
          [0.646, 0.756],
        ],
      },
      { atMs: 4000, fx: 0.646, fy: 0.756, type: "click" }, // 1Y
      {
        atMs: 4900,
        durationMs: 500,
        path: [
          [0.646, 0.756],
          [0.567, 0.059],
        ],
      },
      { atMs: 5450, fx: 0.567, fy: 0.059, type: "click" }, // SOL
      {
        atMs: 6100,
        durationMs: 1700,
        path: [
          [0.567, 0.059],
          [0.303, 0.485],
          [0.5, 0.505],
          [0.712, 0.465],
        ],
      },
      {
        atMs: 7900,
        durationMs: 350,
        path: [
          [0.712, 0.465],
          [0.354, 0.756],
        ],
      },
      { atMs: 8300, fx: 0.354, fy: 0.756, type: "click" }, // 1D
      {
        atMs: 9000,
        durationMs: 500,
        path: [
          [0.354, 0.756],
          [0.342, 0.059],
        ],
      },
      { atMs: 9550, fx: 0.342, fy: 0.059, type: "click" }, // BTC
      { atMs: 9800, leave: true },
    ],
  },
  "candlestick-chart": {
    durationMs: 13300,
    posterAtMs: 1500,
    waitMs: 5000,
    viewport: { width: 704, height: 528 },
    clipPadding: 10,
    css:
      "html{scrollbar-gutter:auto!important}body{overflow:hidden}" +
      '[aria-label="Chart colours"]>:last-child,[aria-label="Preview state"]{display:none!important}',
    // Real prices, but frames take longer than 1/60 s to record, so the live
    // feed would race. Hand over only the newest message, on the page clock.
    script: `(() => {
  const Real = window.WebSocket;
  window.WebSocket = class extends Real {
    set onmessage(handler) {
      if (!this.url.includes("binance")) {
        super.onmessage = handler;
        return;
      }
      let latest = null;
      super.onmessage = (event) => (latest = event);
      clearInterval(this.feedTimer);
      if (!handler) return;
      this.feedTimer = setInterval(() => {
        if (latest) handler(latest);
        latest = null;
      }, 900);
    }
  };
})();`,
    // Tour: read candles, 4h, two palettes, volume, SOL, then back to the
    // opening state for the loop. The docs-only Custom pill is hidden.
    actions: [
      {
        atMs: 100,
        durationMs: 2300,
        path: [
          [0.17, 0.62],
          [0.35, 0.56],
          [0.6, 0.66],
          [0.8, 0.5],
        ],
      },
      {
        atMs: 2450,
        durationMs: 400,
        path: [
          [0.8, 0.5],
          [0.84, 0.216],
        ],
      },
      { atMs: 2900, fx: 0.84, fy: 0.216, type: "click" }, // 4h
      {
        atMs: 3700,
        durationMs: 350,
        path: [
          [0.84, 0.216],
          [0.75, 0.095],
        ],
      },
      { atMs: 4100, fx: 0.75, fy: 0.095, type: "click" }, // Cyber
      {
        atMs: 4800,
        durationMs: 300,
        path: [
          [0.75, 0.095],
          [0.886, 0.095],
        ],
      },
      { atMs: 5150, fx: 0.886, fy: 0.095, type: "click" }, // Sunset
      {
        atMs: 5850,
        durationMs: 350,
        path: [
          [0.886, 0.095],
          [0.852, 0.288],
        ],
      },
      { atMs: 6250, fx: 0.852, fy: 0.288, type: "click" }, // Volume
      {
        atMs: 7000,
        durationMs: 500,
        path: [
          [0.852, 0.288],
          [0.306, 0.095],
        ],
      },
      { atMs: 7550, fx: 0.306, fy: 0.095, type: "click" }, // SOL
      {
        atMs: 8200,
        durationMs: 1800,
        path: [
          [0.306, 0.095],
          [0.25, 0.55],
          [0.5, 0.62],
          [0.72, 0.55],
        ],
      },
      {
        atMs: 10050,
        durationMs: 350,
        path: [
          [0.72, 0.55],
          [0.659, 0.095],
        ],
      },
      { atMs: 10450, fx: 0.659, fy: 0.095, type: "click" }, // Neon
      {
        atMs: 10950,
        durationMs: 300,
        path: [
          [0.659, 0.095],
          [0.852, 0.288],
        ],
      },
      { atMs: 11300, fx: 0.852, fy: 0.288, type: "click" }, // Volume off
      {
        atMs: 11500,
        durationMs: 300,
        path: [
          [0.852, 0.288],
          [0.779, 0.216],
        ],
      },
      { atMs: 11850, fx: 0.779, fy: 0.216, type: "click" }, // 1h
      {
        atMs: 12000,
        durationMs: 400,
        path: [
          [0.779, 0.216],
          [0.095, 0.095],
        ],
      },
      { atMs: 12450, fx: 0.095, fy: 0.095, type: "click" }, // BTC
    ],
  },
};

export default captures;
