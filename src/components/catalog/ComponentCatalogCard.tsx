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
      className="group border-border/60 bg-card hover:border-foreground/60 focus-within:border-foreground/60 focus-within:ring-ring flex h-full min-h-[300px] cursor-pointer flex-col overflow-hidden rounded-[28px] border transition-colors focus-within:ring-2"
    >
      <div className="relative flex aspect-[4/3] w-full items-center justify-center overflow-hidden p-5">
        {preview}
        {badge && (
          <NavBadge badge={badge} className="absolute top-4 right-4 ml-0" />
        )}
      </div>

      <div className="mt-auto space-y-2 px-5 pb-6">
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
