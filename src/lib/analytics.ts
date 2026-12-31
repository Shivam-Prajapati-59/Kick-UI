import type { PostHog } from "posthog-js";

// Project keys are public by design: they ship in every page anyway.
export const POSTHOG_KEY = "phc_rrKDHJE6thvZ7hsAZtbx2G38p6Mc4enpzPdwbeeiyAC3";

type CopiedThing =
  | "install"
  | "dependencies"
  | "command"
  | "code"
  | "usage"
  | "prompt"
  | "page"
  | "markdown";

let client: Promise<PostHog> | undefined;

/** Called once on the live site. Until then, tracking does nothing. */
export function connectAnalytics(loading: Promise<PostHog>) {
  client = loading;
}

/** Counts a copy. Sends what kind of thing it was, never the copied text. */
export function trackCopy(
  what: CopiedThing,
  {
    // "/components/pill-button" -> "pill-button"
    item = location.pathname.split("/").filter(Boolean).pop() ?? "home",
    how = "button",
  }: { item?: string; how?: "button" | "selection" } = {},
) {
  void client?.then(
    (posthog) => posthog.capture("copied", { what, item, how }),
    () => {}, // Blocked or offline: copying still works.
  );
}

/** Counts code that was selected and copied by hand. */
export function trackSelectedCode() {
  const selection = getSelection();
  const node = selection?.anchorNode;
  const element = node instanceof Element ? node : node?.parentElement;
  if (!selection || selection.isCollapsed || !element?.closest("pre, code"))
    return;
  const isInstall = /\bshadcn(@\S+)? add\b/.test(selection.toString());
  trackCopy(isInstall ? "install" : "code", { how: "selection" });
}
