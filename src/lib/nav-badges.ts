import { componentIndex } from "@/generated/component-index";

export type NavBadgeKind = "new" | "updated";
export type NavBadges = Record<string, NavBadgeKind>;

const DAY = 86_400_000;
const WINDOW_DAYS = { new: 21, updated: 14 } as const;
const MAX_BADGES = 5;

/**
 * Slugs that get a New/Updated chip, from the `added`/`updated` doc dates.
 * Only the newer date counts, and only the most recent few show, so badges
 * expire on their own. Call it on the server and pass the result down: it
 * depends on today, so the browser could disagree with the prerendered HTML.
 */
export function getNavBadges(now = Date.now()): NavBadges {
  const live = componentIndex.flatMap(({ slug, added, updated }) => {
    const kind: NavBadgeKind =
      updated && (!added || updated > added) ? "updated" : "new";
    const date = kind === "updated" ? updated : added;
    if (!date) return [];
    const time = Date.parse(date);
    const age = now - time;
    return age >= 0 && age < WINDOW_DAYS[kind] * DAY
      ? [{ slug, kind, time }]
      : [];
  });

  return Object.fromEntries(
    live
      .sort((a, b) => b.time - a.time)
      .slice(0, MAX_BADGES)
      .map(({ slug, kind }) => [slug, kind]),
  );
}
