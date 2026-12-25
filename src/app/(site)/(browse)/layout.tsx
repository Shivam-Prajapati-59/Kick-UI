import Container from "@/components/common/Container";
import Sidebar from "@/components/navs/Sidebar";
import { SponsorCard } from "@/components/docs/SponsorCard";
import { OnThisPage } from "@/components/docs/OnThisPage";
import { getNavBadges } from "@/lib/nav-badges";

/**
 * Shared docs-browsing chrome for /components/* and /docs/*. One layout
 * instance persists across section switches, so the sidebar, container
 * and their entrance animations mount once instead of replaying like a
 * full page reload on every docs<->components navigation.
 */
export default function BrowseLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <Container className="group/browse flex-1 items-start lg:grid lg:grid-cols-[270px_minmax(0,1fr)] lg:gap-x-8 min-[87.5rem]:grid-cols-[270px_minmax(0,1fr)_228px] min-[87.5rem]:has-[[data-wide]]:grid-cols-[270px_minmax(0,1fr)]">
      <aside className="fixed top-(--navbar-height) z-30 hidden h-[calc(100vh-var(--navbar-height))] w-full shrink-0 lg:sticky lg:block">
        <div className="h-full w-full pr-3">
          <Sidebar badges={getNavBadges()} />
        </div>
      </aside>
      <div data-docs-content className="relative">
        {children}
      </div>
      <aside
        aria-label="Sponsors and page contents"
        className="mt-12 max-w-sm group-has-[[data-wide]]/browse:hidden lg:col-start-2 min-[87.5rem]:sticky min-[87.5rem]:top-[calc(var(--navbar-height)+1rem)] min-[87.5rem]:col-start-auto min-[87.5rem]:mt-4 min-[87.5rem]:max-w-none min-[87.5rem]:self-start min-[87.5rem]:pl-7"
      >
        <SponsorCard />
        <OnThisPage />
      </aside>
    </Container>
  );
}
