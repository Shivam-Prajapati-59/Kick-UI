import SiteChrome from "@/providers/site-chrome";
import { getNavBadges } from "@/lib/nav-badges";
import { getGithubStars } from "@/lib/github-stars";

/**
 * Docs chrome for every page except /preview/*, which lives outside this group
 * so its iframes never download the navbar. Imported statically (not
 * next/dynamic) so the navbar hydrates with the page instead of after it.
 */
export default async function SiteLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  // Fetched here rather than inside Navbar: Navbar is a client component, and
  // a browser-side fetch would hit GitHub's per-IP rate limit on every visit.
  // `getGithubStars` returns null on any failure, so the badge simply hides.
  const starCount = await getGithubStars();

  return (
    <SiteChrome starCount={starCount} badges={getNavBadges()}>
      {children}
    </SiteChrome>
  );
}
