import {
  POSTHOG_KEY,
  connectAnalytics,
  trackSelectedCode,
} from "@/lib/analytics";
import { SITE_CONFIG } from "@/lib/site-config";

// Only real visits: the production host, never localhost or Vercel previews,
// and never the /preview/* iframes that every component page embeds.
const isLiveSite = location.hostname === new URL(SITE_CONFIG.url).hostname;
const isEmbedded =
  window.self !== window.top || location.pathname.startsWith("/preview/");

if (isLiveSite && !isEmbedded) {
  // Loaded on demand so previews and local dev never download it.
  const loading = import("posthog-js").then(({ default: posthog }) =>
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
  connectAnalytics(loading);
  document.addEventListener("copy", trackSelectedCode);
}
