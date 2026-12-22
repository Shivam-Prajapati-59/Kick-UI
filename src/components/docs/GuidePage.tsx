import { FileLabel } from "../code/CodeOptions";
import CodeHighlighter from "../code/CodeHighlighter";
import CommandTabs from "../code/CommandTabs";
import { CodeOptionsProvider } from "@/hooks/useCodeOptions";
import { CursorLogo } from "./ai-links";
import { parseGuideInline } from "./inline-markup";
import { KickButton } from "@/components/custom/KickButton";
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
        <p className="text-muted-foreground">{parseGuideInline(block.text)}</p>
      );
    case "snippet": {
      const { mode, code: source } = block.snippet;
      const code = (
        <CodeHighlighter
          codeString={source}
          language={mode === "terminal" ? "bash" : mode}
          showLineNumbers={false}
          className="my-0"
        />
      );
      // Label and code stay paired in one tight unit so section rhythm
      // never wedges them apart.
      return (
        <div className="space-y-2">
          {block.snippet.filename && (
            <FileLabel filename={block.snippet.filename} />
          )}
          {code}
        </div>
      );
    }
    case "command":
      return (
        <CommandTabs
          command={block.command.command}
          snippetId={block.command.snippetId}
        />
      );
    case "action": {
      const { label, href } = block.action;
      return (
        <KickButton variant="soft" bezel size="sm" asChild>
          <a href={href}>
            <CursorLogo className="text-foreground size-4" />
            {label}
          </a>
        </KickButton>
      );
    }
  }
}

function GuideContentSectionView({
  section,
}: {
  section: GuideContentSection;
}) {
  return (
    <section className="space-y-6">
      <h2 className="text-2xl font-semibold tracking-tight">
        {section.heading}
      </h2>
      {section.blocks.map((block, index) => (
        <GuideBlockView key={index} block={block} />
      ))}
    </section>
  );
}

/**
 * Full guide page: component-page shell (full column width for prose,
 * snippets and commands alike), header from config, sections rendered
 * uniformly. Every guide page file is metadata plus this component.
 */
export default function GuidePage({ slug }: { slug: string }) {
  const page = getGuidePage(slug);
  return (
    <CodeOptionsProvider>
      <article className="w-full space-y-8 py-4">
        <header className="space-y-2">
          <h1 className="text-4xl font-bold tracking-tight">{page.title}</h1>
          {page.tagline && (
            <p className="text-muted-foreground text-lg">{page.tagline}</p>
          )}
        </header>
        {page.sections.map((section, index) => (
          <GuideContentSectionView key={index} section={section} />
        ))}
      </article>
    </CodeOptionsProvider>
  );
}
