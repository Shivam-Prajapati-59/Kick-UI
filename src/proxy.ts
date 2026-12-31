import { createHash, randomUUID } from "node:crypto";
import type { NextFetchEvent, NextRequest } from "next/server";
import { POSTHOG_KEY } from "@/lib/analytics";
import { SITE_CONFIG } from "@/lib/site-config";

// Counts installs and AI reads, which never run the site's own JavaScript.
// Browsers skip the /r/ entry: the Code tab loads the same files.
export const config = {
  matcher: [
    {
      source: "/r/:path*",
      has: [
        { type: "header", key: "user-agent", value: "(shadcn|node-fetch).*" },
      ],
    },
    "/llms.txt",
    "/llms-full.txt",
    "/wallet-kit.md",
    "/(components|templates|docs)/(.*)\\.md",
    {
      source: "/(components|templates|docs|wallet-kit)/:path*",
      has: [{ type: "header", key: "accept", value: ".*text/markdown.*" }],
    },
  ],
};

const AI_AGENTS =
  /Claude-User|Claude-SearchBot|ClaudeBot|Claude-Code|ChatGPT-User|OAI-SearchBot|GPTBot|Perplexity-User|PerplexityBot|MistralAI-User|DuckAssistBot|Meta-ExternalAgent|Bytespider|CCBot|Amazonbot|Applebot|Cursor|Copilot/i;

// The CLI asks for each file twice, so both requests share an id: count unique
// visitors in PostHog, not events. The salt lives in memory only, so the id
// can't be traced to an address.
const salt = randomUUID();

function describe(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const userAgent = request.headers.get("user-agent") ?? "";

  if (pathname.startsWith("/r/")) {
    const item = pathname.slice(3).replace(/\.json$/, "");
    // The index is read by searches, not installs.
    if (item === "registry") return;
    // shadcn 3 and older only say "node-fetch".
    const cli = userAgent.startsWith("shadcn") ? "current" : "old";
    return { event: "cli download", properties: { item, cli } };
  }

  const agent = userAgent.match(AI_AGENTS)?.[0];
  const wantsMarkdown = request.headers.get("accept")?.includes("markdown");
  // Our own copy buttons fetch these pages from a normal browser.
  if (!agent && !wantsMarkdown && userAgent.includes("Mozilla")) return;
  return {
    event: "ai read",
    properties: {
      page: pathname.replace(/\.md$/, ""),
      agent: agent ?? "other",
    },
  };
}

export function proxy(request: NextRequest, event: NextFetchEvent) {
  const isLiveSite =
    request.headers.get("host") === new URL(SITE_CONFIG.url).host;
  if (!isLiveSite || request.method !== "GET") return;

  const found = describe(request);
  if (!found) return;

  const visitor = createHash("sha256")
    .update(
      [
        salt,
        request.headers.get("x-forwarded-for"),
        request.headers.get("user-agent"),
      ].join("|"),
    )
    .digest("hex");

  // Sent after the response, so a slow or failed count never delays an install.
  event.waitUntil(
    fetch("https://us.i.posthog.com/i/v0/e/", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        api_key: POSTHOG_KEY,
        event: found.event,
        distinct_id: visitor,
        properties: {
          ...found.properties,
          $process_person_profile: false,
          // The address PostHog sees is our server's, not the visitor's.
          $geoip_disable: true,
        },
      }),
      signal: AbortSignal.timeout(3000),
    }).catch(() => {}),
  );
}
