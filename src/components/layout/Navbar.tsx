"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { Link } from "next-view-transitions";
import { usePathname } from "next/navigation";
import { Github, Search, Star } from "lucide-react";

// Internal Config & Components
import { navbarConfig } from "@/config/Navbar";
import { formatStarCount } from "@/lib/github-stars";
import Container from "../common/Container";
import { ThemeToggleButton } from "../custom/ThemeToggle";
import { KickButton, KickButtonSeparator } from "../custom/KickButton";
import { KickMark } from "../svgs/brand/KickMark";
import { MobileNav } from "./MobileNav";
import { useCommandMenu } from "../command/CommandMenu";
import { StarArrow } from "../landing/StarArrow";
import type { NavBadges } from "@/lib/nav-badges";

// Extract static derivations outside the component to prevent recreation on every render
const mobileNavItems = navbarConfig.mobileNavItems.map((item) => ({
  title: item.label,
  href: item.href,
}));

const subscribeToPlatform = () => () => {};
const getShortcutModifier = () =>
  /Mac|iPhone|iPad|iPod/.test(navigator.userAgent) ? "⌘" : "Ctrl";

export default function Navbar({
  starCount = null,
  badges,
}: {
  starCount?: number | null;
  badges: NavBadges;
}) {
  const { setOpen: setMenuOpen } = useCommandMenu();
  const pathname = usePathname();
  const isHome = pathname === "/";
  // Desktop nav hover pill: measured from the hovered/focused link so a single
  // element can slide between them with a CSS transition instead of a
  // shared-layout animation. It keeps its last position while hidden and only
  // slides when moving between links; appearing, it fades in where it lands.
  const [pill, setPill] = useState({
    left: 0,
    width: 0,
    visible: false,
    slide: false,
  });
  const hidePill = () =>
    setPill((current) => ({ ...current, visible: false, slide: false }));
  const shortcutModifier = useSyncExternalStore(
    subscribeToPlatform,
    getShortcutModifier,
    () => "Ctrl",
  );
  // Blur the navbar only once the page scrolls — at rest it stays fully
  // transparent so the hero gradient shows through cleanly.
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const update = () => setScrolled(window.scrollY > 8);
    update();
    window.addEventListener("scroll", update, { passive: true });
    return () => window.removeEventListener("scroll", update);
  }, []);

  const showPill = (element: HTMLElement) =>
    setPill((current) => ({
      left: element.offsetLeft,
      width: element.offsetWidth,
      visible: true,
      slide: current.visible,
    }));

  return (
    <nav
      className={`fixed top-0 left-0 z-50 w-full transition-[backdrop-filter] duration-300 ${
        scrolled
          ? "[@media(prefers-reduced-transparency:reduce)]:bg-background contrast-more:border-border contrast-more:bg-background backdrop-blur-xl backdrop-saturate-150 contrast-more:border-b contrast-more:backdrop-blur-none contrast-more:backdrop-saturate-100 [@media(prefers-reduced-transparency:reduce)]:backdrop-blur-none [@media(prefers-reduced-transparency:reduce)]:backdrop-saturate-100"
          : ""
      }`}
    >
      <Container className="py-3">
        <div className="flex items-center justify-between">
          {/* Left Side */}
          <div className="flex items-center gap-8">
            {/* Logo */}
            <div>
              {/* The mark is the "K" of "Kick UI": it sits on the text
                  baseline and rises a little above the capitals, so it reads
                  as a logo and as the first letter. */}
              <Link
                href="/"
                aria-label="Kick UI home"
                className="group/logo text-foreground flex items-baseline text-xl font-medium tracking-tight"
              >
                <KickMark className="mr-px h-[1.15em] w-auto translate-y-[0.1em] self-baseline" />
                <span>ick UI</span>
              </Link>
            </div>

            {/* Desktop Nav Links */}
            <nav
              className="relative hidden items-center gap-1 lg:flex"
              onMouseLeave={hidePill}
              onBlur={(event) => {
                if (
                  !event.currentTarget.contains(event.relatedTarget as Node)
                ) {
                  hidePill();
                }
              }}
            >
              <span
                aria-hidden="true"
                className={`pointer-events-none absolute top-0 bottom-0 left-0 rounded-md border bg-transparent motion-reduce:transition-none ${
                  pill.slide
                    ? "[transition:transform_300ms_ease-out,width_300ms_ease-out,opacity_200ms_ease-out]"
                    : "[transition:opacity_200ms_ease-out]"
                }`}
                style={{
                  width: pill.width,
                  transform: `translateX(${pill.left}px)`,
                  opacity: pill.visible ? 1 : 0,
                }}
              />
              {navbarConfig.navItems.map((item) => {
                const isActive =
                  !item.href.startsWith("http") &&
                  (pathname === item.href ||
                    pathname.startsWith(`${item.href}/`));
                return (
                  <Link
                    key={item.label}
                    href={item.href}
                    aria-current={isActive ? "page" : undefined}
                    onMouseEnter={(event) => showPill(event.currentTarget)}
                    onFocus={(event) => showPill(event.currentTarget)}
                    className={`text-md relative z-10 rounded-(--kick-radius) px-3 py-1.5 font-medium transition-colors duration-200 ${
                      isActive
                        ? "text-foreground"
                        : "text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    <span className="relative z-20">{item.label}</span>
                  </Link>
                );
              })}
            </nav>
          </div>

          {/* Right Side - Actions */}
          <div className="flex items-center gap-2">
            {/* Search Button */}
            <button
              type="button"
              aria-label="Search"
              data-search-trigger
              onClick={() => setMenuOpen(true)}
              className="kick-well text-muted-foreground hover:text-foreground focus-visible:outline-ring flex h-8 items-center gap-2 rounded-(--kick-radius) pr-1 pl-3 text-sm transition-colors outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-solid max-sm:w-8 max-sm:justify-center max-sm:px-0"
            >
              <Search className="size-4 shrink-0" />
              <span className="hidden sm:inline">Search Components</span>
              <span aria-hidden="true" className="ml-3 hidden gap-1 sm:flex">
                <kbd className="kick-key text-foreground grid h-6 min-w-6 place-items-center rounded-[calc(var(--kick-radius)-4px)] px-1.5 font-mono text-[11px]">
                  {shortcutModifier}
                </kbd>
                <kbd className="kick-key text-foreground grid h-6 min-w-6 place-items-center rounded-[calc(var(--kick-radius)-4px)] px-1.5 font-mono text-[11px]">
                  K
                </kbd>
              </span>
            </button>

            {/* GitHub link + star count (icon only on phones) */}
            <div className="relative">
              <KickButton
                asChild
                variant="soft"
                size="sm"
                bezel
                className="group text-muted-foreground hover:text-foreground flex items-center gap-2 max-sm:w-8 max-sm:has-[>svg]:px-0"
              >
                <Link
                  href={navbarConfig.links.github}
                  target="_blank"
                  rel="noreferrer"
                  aria-label={
                    starCount === null
                      ? "View Kick UI on GitHub"
                      : `View Kick UI on GitHub — ${starCount.toLocaleString()} ${
                          starCount === 1 ? "star" : "stars"
                        }`
                  }
                >
                  {/* Lucide rather than public/assets/svgs/github1.svg: the
                    asset hardcodes fill="#161614" and an <image href> cannot
                    inherit currentColor, so it vanishes in dark mode. */}
                  <Github className="h-4 w-4" />
                  {starCount !== null && (
                    <span className="contents max-sm:hidden">
                      {/* Divider — inset from the button padding so it reads as
                        an internal split rather than an outer border. */}
                      <KickButtonSeparator />
                      <Star
                        className="group-hover:text-primary h-3.5 w-3.5 transition-colors"
                        data-icon="inline-start"
                      />
                      <span className="text-sm font-medium tabular-nums">
                        {formatStarCount(starCount)}
                      </span>
                    </span>
                  )}
                </Link>
              </KickButton>
              {isHome && (
                <div className="hidden lg:block">
                  <StarArrow show={!scrolled} />
                </div>
              )}
            </div>
            <ThemeToggleButton />

            <div className="lg:hidden">
              <MobileNav items={mobileNavItems} badges={badges} />
            </div>
          </div>
        </div>
      </Container>
    </nav>
  );
}
