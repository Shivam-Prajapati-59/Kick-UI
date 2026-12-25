import { CodeOptionsProvider } from "@/hooks/useCodeOptions";
import { PageAiActions } from "./PageAiActions";
import {
  CommandCard,
  CopyCard,
  CopyRows,
  FileCard,
  LinkCard,
  SkillCard,
  type CommandLine,
} from "./CopyCard";
import { headingId, HighlightedCode } from "./ComponentDocs";
import { parseGuideInline } from "./inline-markup";
import {
  getGuidePage,
  type GuideBlock,
  type GuideContentSection,
} from "@/config/docs";

export { parseGuideInline };

function GuideBlockView({ block }: { block: GuideBlock }) {
  switch (block.kind) {
    case "paragraph":
      return (
        <p className="text-muted-foreground leading-7 text-pretty wrap-anywhere">
          {parseGuideInline(block.text)}
        </p>
      );
    case "snippet": {
      const { mode, code, filename } = block.snippet;
      return (
        <FileCard filename={filename} code={code}>
          <HighlightedCode
            code={code}
            // The tsx grammar also covers plain JavaScript and JSON.
            language={mode === "css" || mode === "text" ? mode : "tsx"}
          />
        </FileCard>
      );
    }
    case "skill":
      return <SkillCard command={block.command} />;
    case "rows":
      return (
        <CopyCard>
          <CopyRows rows={block.rows} />
        </CopyCard>
      );
    case "links":
      return <LinkCard links={block.links} />;
    case "command":
      return null; // Grouped into a CommandCard below.
  }
}

/** The command in a block, if it is one. */
function commandLine(block: GuideBlock): CommandLine | undefined {
  if (block.kind === "command") return { ...block.command, managed: true };
  if (block.kind === "snippet" && block.snippet.mode === "terminal")
    return { command: block.snippet.code, managed: false };
}

/** Commands that follow each other share one card. */
function groupBlocks(blocks: GuideBlock[]) {
  const groups: (GuideBlock | CommandLine[])[] = [];
  for (const block of blocks) {
    const line = commandLine(block);
    const last = groups.at(-1);
    if (!line) groups.push(block);
    else if (Array.isArray(last)) last.push(line);
    else groups.push([line]);
  }
  return groups;
}

function GuideContentSectionView({
  section,
  picker,
}: {
  section: GuideContentSection;
  /** Shows the package manager choice above the first card that uses it. */
  picker: boolean;
}) {
  const groups = groupBlocks(section.blocks);
  const first = groups.findIndex(
    (group) => Array.isArray(group) && group.some(({ managed }) => managed),
  );
  return (
    <section className="space-y-4">
      <h2
        id={headingId(section.heading)}
        className="scroll-mt-24 text-2xl font-semibold tracking-tight"
      >
        {section.heading}
      </h2>
      {groups.map((group, index) =>
        Array.isArray(group) ? (
          <CommandCard
            key={index}
            lines={group}
            picker={picker && index === first}
          />
        ) : (
          <GuideBlockView key={index} block={group} />
        ),
      )}
    </section>
  );
}

/**
 * Full guide page: one column, so the title, text and code share both edges.
 * Every guide page file is metadata plus this component.
 */
export default function GuidePage({ slug }: { slug: string }) {
  const page = getGuidePage(slug);
  const picker = page.sections.findIndex(({ blocks }) =>
    blocks.some(({ kind }) => kind === "command"),
  );
  return (
    <CodeOptionsProvider>
      <article className="mx-auto max-w-3xl space-y-12 py-4">
        <header className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">
              {page.title}
            </h1>
            <PageAiActions slug={page.slug} title={page.title} guide />
          </div>
          {page.tagline && (
            <p className="text-muted-foreground text-lg text-pretty">
              {page.tagline}
            </p>
          )}
        </header>
        {page.sections.map((section, index) => (
          <GuideContentSectionView
            key={index}
            section={section}
            picker={index === picker}
          />
        ))}
      </article>
    </CodeOptionsProvider>
  );
}
