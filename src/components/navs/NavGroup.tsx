"use client";

import { useLayoutEffect, useRef, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import { ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";

const STORAGE_KEY = "kick-ui-folded-groups";

function readFolded(): string[] {
  try {
    const value: unknown = JSON.parse(
      localStorage.getItem(STORAGE_KEY) ?? "[]",
    );
    return Array.isArray(value) ? (value as string[]) : [];
  } catch {
    return [];
  }
}

/** The DOM owns both values; the JSX ones stay constant so hydration matches. */
function setOpen(group: HTMLElement, open: boolean) {
  group.dataset.open = String(open);
  const button = group.querySelector("button");
  if (button) button.setAttribute("aria-expanded", String(open));
}

/** A collapsible sidebar group. Its children stay mounted while folded. */
export function NavGroup({
  id,
  active,
  heading,
  className,
  children,
}: {
  id: string;
  active: boolean;
  heading: ReactNode;
  className?: string;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const pathname = usePathname();

  // The group you are in is always open on arrival, even when folded before.
  // Only a click animates (data-toggled), so the sidebar can reveal the active
  // link in one step.
  useLayoutEffect(() => {
    if (ref.current) {
      delete ref.current.dataset.toggled;
      setOpen(ref.current, active || !readFolded().includes(id));
    }
  }, [active, id, pathname]);

  return (
    <div
      ref={ref}
      data-nav-group={id}
      data-open="true"
      suppressHydrationWarning
      className={cn("group/nav", className)}
    >
      <button
        type="button"
        aria-expanded="true"
        suppressHydrationWarning
        className="group/summary focus-visible:ring-ring flex w-full cursor-pointer items-center gap-2 rounded-md text-left transition-colors duration-150 outline-none focus-visible:ring-2"
        onClick={() => {
          const group = ref.current;
          if (!group) return;
          const open = group.dataset.open !== "true";
          group.dataset.toggled = "";
          setOpen(group, open);
          // Store: drop this id, then re-add it when the group is now closed.
          const next = readFolded().filter((entry) => entry !== id);
          if (!open) next.push(id);
          try {
            localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
          } catch {}
        }}
      >
        {heading}
        <ChevronRight
          aria-hidden="true"
          className="text-muted-foreground/70 group-hover/summary:text-foreground ml-auto size-3.5 transition-[rotate,color] duration-200 ease-[ease] group-data-[open=true]/nav:rotate-90 group-data-[open=true]/nav:duration-240 motion-reduce:transition-none"
        />
      </button>
      <div className="nav-group-body">
        <div>{children}</div>
      </div>
    </div>
  );
}

const NAV_GROUP_SCRIPT = `try{var f=JSON.parse(localStorage.getItem("${STORAGE_KEY}")||"[]");if(Array.isArray(f))document.querySelectorAll("[data-nav-group]").forEach(function(g){var b=g.querySelector("button");if(f.indexOf(g.dataset.navGroup)!==-1&&!g.querySelector("[data-sidebar-active]")){g.dataset.open="false";if(b)b.setAttribute("aria-expanded","false")}})}catch(e){}`;

/** Folds stored groups before first paint; render once after the groups. */
export function NavGroupScript() {
  return (
    <script
      type={typeof window === "undefined" ? "text/javascript" : "text/plain"}
      suppressHydrationWarning
      dangerouslySetInnerHTML={{ __html: NAV_GROUP_SCRIPT }}
    />
  );
}
