"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

type Entry = { id: string; text: string; nested: boolean };

/** Every section with an id, plus the topic rows inside a doc's notes. */
const HEADINGS = "h2[id], [data-toc] h3[id]";
/** Jumped-to headings rest at scroll-mt-24 (96px), so read a little below it. */
const READ_LINE = 128;

/** Right-rail list of the page's own headings; it marks the one being read. */
export function OnThisPage() {
  const pathname = usePathname();
  const navRef = useRef<HTMLElement>(null);
  const [entries, setEntries] = useState<Entry[]>([]);
  const [activeId, setActiveId] = useState("");

  useEffect(() => {
    const content = document.querySelector("[data-docs-content]");
    if (!content) return;
    let headings: HTMLElement[] = [];

    const track = () => {
      const { scrollHeight } = document.documentElement;
      const atEnd = window.innerHeight + window.scrollY >= scrollHeight - 2;
      const top = (heading: HTMLElement) => heading.getBoundingClientRect().top;
      // Near the end a clicked section cannot reach the top; mark it anyway.
      const clicked = headings.find(
        (heading) =>
          `#${heading.id}` === window.location.hash && top(heading) > READ_LINE,
      );
      const current =
        atEnd && clicked
          ? clicked
          : atEnd && window.scrollY > 0
            ? headings.at(-1)
            : headings.findLast((heading) => top(heading) <= READ_LINE);
      setActiveId((current ?? headings[0])?.id ?? "");
    };
    const read = () => {
      headings = [...content.querySelectorAll<HTMLElement>(HEADINGS)].filter(
        (heading) => !heading.closest('[aria-hidden="true"], [inert]'),
      );
      setEntries(
        headings.map((heading) => ({
          id: heading.id,
          text: heading.textContent ?? "",
          nested: heading.tagName === "H3",
        })),
      );
      track();
    };

    const frame = requestAnimationFrame(read);
    // The Code tab removes the sections, so follow the page's content.
    const observer = new MutationObserver(read);
    observer.observe(content, { childList: true, subtree: true });
    window.addEventListener("scroll", track, { passive: true });
    window.addEventListener("hashchange", track);
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      window.removeEventListener("scroll", track);
      window.removeEventListener("hashchange", track);
    };
  }, [pathname]);

  // A long list (the changelog) scrolls by itself to keep the mark in view.
  useEffect(() => {
    const nav = navRef.current;
    const link = nav?.querySelector<HTMLElement>("[aria-current]");
    if (nav && link) nav.scrollTop = link.offsetTop - nav.clientHeight / 2;
  }, [activeId]);

  if (entries.length < 2) return null;

  return (
    <nav
      ref={navRef}
      aria-label="On this page"
      className="scrollbar-hide relative mt-6 hidden max-h-[calc(100vh-var(--navbar-height)-16rem)] overflow-y-auto min-[87.5rem]:block"
    >
      <p className="mb-2 text-[13px] font-semibold">On this page</p>
      <ul className="before:bg-border/70 relative before:absolute before:inset-y-0 before:left-0 before:w-[1.7px]">
        {entries.map(({ id, text, nested }) => {
          const isActive = id === activeId;
          return (
            <li key={id}>
              <a
                href={`#${id}`}
                aria-current={isActive ? "location" : undefined}
                onClick={() =>
                  document
                    .getElementById(id)
                    ?.closest("details")
                    ?.setAttribute("open", "")
                }
                className={cn(
                  "group focus-visible:ring-ring relative block rounded-md py-1 pr-1 text-[13px] leading-5 transition-colors duration-150 outline-none focus-visible:ring-2 focus-visible:ring-inset",
                  nested ? "pl-7" : "pl-4",
                  isActive
                    ? "text-primary"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                <span
                  aria-hidden="true"
                  className={cn(
                    "bg-primary absolute top-[9px] left-0 h-2.5 w-0.5 rounded-full transition-[opacity,scale] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] motion-reduce:transition-[opacity]",
                    !isActive &&
                      "scale-y-50 opacity-0 group-hover:scale-y-100 group-hover:opacity-100 motion-reduce:scale-y-100",
                  )}
                />
                {text}
              </a>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
