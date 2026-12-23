import fs from "node:fs";
import path from "node:path";
import type { Metadata } from "next";
import { CatalogCardPreview } from "@/components/catalog/CatalogCardPreview";
import { ComponentCatalogCard } from "@/components/catalog/ComponentCatalogCard";
import {
  DocsBlock,
  headingId,
  labelOf,
  parseBlocks,
  type Block,
} from "@/components/docs/ComponentDocs";
import { DocsTopic } from "@/components/docs/ComponentNotes";
import {
  FixIcon,
  MotionIcon,
  NoteIcon,
  PlusIcon,
} from "@/components/svgs/icons/KickIcons";
import { componentIndex } from "@/generated/component-index";
import { SITE_CONFIG } from "@/lib/site-config";

const title = "Changelog";
const description =
  "New components, improvements and fixes in Kick UI, the free registry of animated React components for Web3 apps, grouped by release date.";

export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: `${SITE_CONFIG.url}/changelog` },
};

const NEW_COMPONENTS = "New components";
const SECTION_ICONS = {
  Added: PlusIcon,
  Changed: MotionIcon,
  Fixed: FixIcon,
};

/** CHANGELOG.md: `## 2026-12-23: Title`, an optional intro, `###` sections. */
function getReleases() {
  const file = fs
    .readFileSync(path.join(process.cwd(), "CHANGELOG.md"), "utf8")
    .replace(/\r\n/g, "\n");
  return file
    .split(/^## (?=\d{4}-\d{2}-\d{2}: )/m)
    .slice(1)
    .map((release) => {
      const [heading, ...body] = release.split("\n");
      const intro: Block[] = [];
      const sections: { heading: string; blocks: Block[] }[] = [];
      for (const block of parseBlocks(body.join("\n"))) {
        if (block.kind === "heading") {
          sections.push({ heading: block.text, blocks: [] });
        } else {
          (sections.at(-1)?.blocks ?? intro).push(block);
        }
      }
      return {
        date: heading.slice(0, 10),
        title: heading.slice(12),
        intro,
        components: sections
          .filter((section) => section.heading === NEW_COMPONENTS)
          .flatMap((section) => section.blocks)
          .flatMap((block) => (block.kind === "list" ? block.items : []))
          .map((item) => {
            const entry = labelOf(item);
            const component = componentIndex.find(
              ({ title }) => title === entry?.label,
            );
            if (!entry || !component) {
              throw new Error(`CHANGELOG.md: no component matches "${item}"`);
            }
            return { ...component, description: entry.text };
          }),
        sections: sections.filter(
          ({ heading }) => heading !== NEW_COMPONENTS && heading !== "Internal",
        ),
      };
    });
}

const formatDate = (date: string) =>
  new Date(date).toLocaleDateString("en-US", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });

export default function ChangelogPage() {
  return (
    <div className="space-y-12 py-4">
      <header className="max-w-3xl space-y-4">
        <h1 className="text-4xl font-bold tracking-tight">{title}</h1>
        <p className="text-muted-foreground text-lg">
          What is new, improved and fixed in Kick UI. Run the install command
          again to get the latest version of a component.
        </p>
      </header>

      {getReleases().map((release, index) => (
        <section
          key={release.date}
          aria-labelledby={release.date}
          className="space-y-5 border-t pt-10"
        >
          <div className="space-y-2">
            <time
              dateTime={release.date}
              className="text-primary text-sm font-medium"
            >
              {formatDate(release.date)}
            </time>
            <h2
              id={release.date}
              className="scroll-mt-24 text-2xl font-semibold tracking-tight"
            >
              {release.title}
            </h2>
            {release.intro.map((block, key) => (
              <DocsBlock key={key} block={block} />
            ))}
          </div>

          {release.components.length > 0 && (
            <div className="grid max-w-6xl gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {release.components.map(({ slug, title, description }) => (
                <ComponentCatalogCard
                  key={slug}
                  slug={slug}
                  title={title}
                  description={description}
                  preview={<CatalogCardPreview slug={slug} title={title} />}
                />
              ))}
            </div>
          )}

          {release.sections.length > 0 && (
            <div className="divide-y overflow-hidden rounded-xl border">
              {release.sections.map(({ heading, blocks }) => (
                <DocsTopic
                  key={heading}
                  id={`${release.date}-${headingId(heading)}`}
                  heading={heading}
                  icon={
                    SECTION_ICONS[heading as keyof typeof SECTION_ICONS] ??
                    NoteIcon
                  }
                  blocks={blocks}
                  open={index === 0}
                />
              ))}
            </div>
          )}
        </section>
      ))}
    </div>
  );
}
