"use client";

import type { MouseEvent, ReactNode } from "react";
import { Link, useTransitionRouter } from "next-view-transitions";
import { NavBadge } from "@/components/navs/NavBadge";
import type { NavBadgeKind } from "@/lib/nav-badges";

type ComponentCatalogCardProps = {
  slug: string;
  title: string;
  description: string;
  preview: ReactNode;
  badge?: NavBadgeKind;
  href?: string;
};

export function ComponentCatalogCard({
  slug,
  title,
  description,
  preview,
  badge,
  href: hrefProp,
}: ComponentCatalogCardProps) {
  const router = useTransitionRouter();
  const href = hrefProp ?? `/components/${slug}`;

  function handleCardClick(event: MouseEvent<HTMLElement>) {
    if (
      event.defaultPrevented ||
      event.button !== 0 ||
      event.metaKey ||
      event.ctrlKey ||
      event.shiftKey ||
      event.altKey
    ) {
      return;
    }

    const target = event.target;
    if (!(target instanceof Element)) return;

    if (
      target.closest(
        'a, button, input, select, textarea, label, summary, [role="button"], [role="link"], [role="checkbox"], [role="radio"], [role="switch"], [contenteditable]:not([contenteditable="false"])',
      )
    ) {
      return;
    }

    router.push(href);
  }

  return (
    <article
      onClick={handleCardClick}
      className="group border-border/60 bg-card focus-within:ring-ring [@media(hover:hover)_and_(pointer:fine)]:hover:bg-muted/50 flex h-full min-h-[300px] cursor-pointer flex-col overflow-hidden rounded-[28px] border [transition:background-color_200ms_cubic-bezier(0.23,1,0.32,1),border-color_200ms_cubic-bezier(0.23,1,0.32,1),transform_120ms_cubic-bezier(0.23,1,0.32,1)] focus-within:ring-2 motion-safe:active:scale-[0.99]"
    >
      <div className="p-2 pb-0">
        <div className="bg-background relative flex aspect-[4/3] w-full items-center justify-center overflow-hidden rounded-[20px] p-3">
          {preview}
          {badge && (
            <NavBadge badge={badge} className="absolute top-3 right-3 ml-0" />
          )}
        </div>
      </div>

      <div className="mt-auto space-y-2 px-5 pt-4 pb-6">
        <h3 className="text-base font-semibold">
          <Link href={href} className="rounded-sm focus-visible:outline-none">
            {title}
          </Link>
        </h3>
        <p className="text-muted-foreground line-clamp-2 text-[15px] leading-[22px]">
          {description}
        </p>
      </div>
    </article>
  );
}
