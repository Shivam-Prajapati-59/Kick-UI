"use client";

import { getImageProps } from "next/image";

import type { TemplateSectionImage } from "@/generated/template-shots";
import { cn } from "@/lib/utils";

export type ThumbnailSection = {
  id: string;
  label: string;
  alt: string;
  /** The section's card-sized crop, on desktop and on phones. */
  desktop: TemplateSectionImage;
  mobile: TemplateSectionImage;
};

type TemplateThumbnailsProps = {
  slug: string;
  sections: ThumbnailSection[];
};

// Below Tailwind's `sm`, cards use the phone-width crop.
const PHONE = "(width < 40rem)";

// The screenshot magnifies slightly inside its frame on hover.
const EASE =
  "duration-[420ms] ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none";

/** One section's crop for one theme: the browser picks the phone or desktop file. */
function SectionPicture({
  slug,
  section,
  theme,
  alt,
  loading,
  fetchPriority,
  className,
  pictureClassName,
}: {
  slug: string;
  section: ThumbnailSection;
  theme: "light" | "dark";
  alt: string;
  loading: "eager" | "lazy";
  fetchPriority?: "high";
  className?: string;
  pictureClassName?: string;
}) {
  const common = { alt, quality: 90 };
  const { props: phone } = getImageProps({
    ...common,
    src: `/templates/${slug}/${section.mobile[theme]}`,
    width: section.mobile.width,
    height: section.mobile.height,
    sizes: "80vw",
  });
  const { props: desktop } = getImageProps({
    ...common,
    src: `/templates/${slug}/${section.desktop[theme]}`,
    width: section.desktop.width,
    height: section.desktop.height,
    sizes: "(min-width:1024px) 380px, 33vw",
    loading,
    fetchPriority,
  });
  return (
    <picture className={cn("size-full", pictureClassName)}>
      <source
        media={PHONE}
        srcSet={phone.srcSet}
        sizes={phone.sizes}
        width={phone.width}
        height={phone.height}
      />
      <img {...desktop} alt={alt} className={className} />
    </picture>
  );
}

/** A row of section crops, one card per section. */
export function TemplateThumbnails({
  slug,
  sections,
}: TemplateThumbnailsProps) {
  return (
    <ul className="-mx-4 flex snap-x snap-mandatory [scrollbar-width:none] gap-3 overflow-x-auto px-4 pb-1 sm:mx-0 sm:grid sm:grid-cols-3 sm:gap-4 sm:overflow-visible sm:px-0 sm:pb-0">
      {sections.map((section, index) => (
        <li key={section.id} className="w-[78%] shrink-0 snap-start sm:w-auto">
          <a
            href={`/preview/${slug}#${section.id}`}
            target="_blank"
            rel="noopener noreferrer"
            className="group/thumb border-border/60 bg-background hover:border-foreground/60 focus-visible:border-foreground/60 focus-visible:ring-ring block rounded-[22px] border p-2 transition-colors outline-none focus-visible:ring-2"
          >
            <div className="bg-muted/30 relative aspect-[3/4] overflow-hidden rounded-[14px] sm:aspect-[16/11]">
              <div
                className={cn(
                  "absolute inset-0 transition-transform group-hover/thumb:scale-[1.04] group-focus-visible/thumb:scale-[1.04]",
                  EASE,
                )}
              >
                {/* The `.dark` class (set before first paint) picks the
                    theme, so there is no light-to-dark swap after hydration.
                    Lazy images that stay hidden are never fetched; only the
                    first card loads both themes up front. */}
                {(["light", "dark"] as const).map((theme) => (
                  <SectionPicture
                    key={theme}
                    slug={slug}
                    section={section}
                    theme={theme}
                    alt={section.alt}
                    loading={index === 0 ? "eager" : "lazy"}
                    fetchPriority={index === 0 ? "high" : undefined}
                    pictureClassName={
                      theme === "light"
                        ? "block dark:hidden"
                        : "hidden dark:block"
                    }
                    className="block size-full object-cover object-top"
                  />
                ))}
              </div>
            </div>
            <p className="flex items-baseline gap-2 px-2 pt-3 pb-1.5 text-[15px] font-semibold">
              <span className="text-muted-foreground font-mono text-xs font-normal tabular-nums">
                {String(index + 1).padStart(2, "0")}
              </span>{" "}
              {section.label}
            </p>
          </a>
        </li>
      ))}
    </ul>
  );
}
