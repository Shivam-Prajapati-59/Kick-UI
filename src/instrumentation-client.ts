import { SITE_CONFIG } from "@/lib/site-config";

// Project keys are public by design: they ship in every page anyway.
const POSTHOG_KEY = "phc_rrKDHJE6thvZ7hsAZtbx2G38p6Mc4enpzPdwbeeiyAC3";

// Only real visits: the production host, never localhost or Vercel previews,
// and never the /preview/* iframes that every component page embeds.
const isLiveSite = location.hostname === new URL(SITE_CONFIG.url).hostname;
const isEmbedded =
  window.self !== window.top || location.pathname.startsWith("/preview/");

if (isLiveSite && !isEmbedded) {
  // Loaded on demand so previews and local dev never download it.
  void import("posthog-js").then(({ default: posthog }) =>
    posthog.init(POSTHOG_KEY, {
      // Same-origin route (next.config.ts rewrites) so ad blockers don't drop it.
      api_host: "/kxp",
      ui_host: "https://us.posthog.com",
      defaults: "2026-08-30",
      // We don't run surveys; skips the ~52 KB surveys script on every page.
      disable_surveys: true,
      // Nothing is stored on the visitor's device, so no cookie banner: each
      // visit counts as a new person, but replays and pageviews still work.
      persistence: "memory",
    }),
  );
}
