import type { ReactNode } from "react";
// The index file also loads the browser-only highlighters, so import directly.
import bash from "react-syntax-highlighter/dist/esm/languages/prism/bash";
import css from "react-syntax-highlighter/dist/esm/languages/prism/css";
import tsx from "react-syntax-highlighter/dist/esm/languages/prism/tsx";
import SyntaxHighlighter from "react-syntax-highlighter/dist/esm/prism-light";
import { codeTheme } from "@/lib/code-theme";
import { cn } from "@/lib/utils";
import { DocsCodeFrame } from "./DocsCodeFrame";
import { parseGuideInline } from "./inline-markup";

const MAX_LINES = 25;

SyntaxHighlighter.registerLanguage("bash", bash);
SyntaxHighlighter.registerLanguage("css", css);
SyntaxHighlighter.registerLanguage("tsx", tsx);

/** The frame around the code already renders the <pre>. */
const Bare = ({ children }: { children?: ReactNode }) => children;

export type Block =
  | { kind: "heading" | "paragraph"; text: string }
  | { kind: "list"; items: string[] }
  | { kind: "code"; language: string; text: string };

/**
 * shortcut: covers only the Markdown our docs use (headings, paragraphs, flat
 * lists, fences); switch to a Markdown library if they need tables or nesting.
 */
export function parseBlocks(markdown: string): Block[] {
  const blocks: Block[] = [];
  const lines = markdown.replace(/\r\n/g, "\n").split("\n");
  let open: Block | null = null;

  for (let index = 0; index < lines.length; index += 1) {
    const line = lines[index];
    const fence = /^```(\w*)/.exec(line);
    if (fence) {
      const end = lines.indexOf("```", index + 1);
      const close = end === -1 ? lines.length : end;
      const text = lines.slice(index + 1, close).join("\n");
      blocks.push({ kind: "code", language: fence[1], text });
      index = close;
      open = null;
    } else if (!line.trim()) {
      open = null;
    } else if (/^#{2,} /.test(line)) {
      blocks.push({ kind: "heading", text: line.replace(/^#+ /, "") });
      open = null;
    } else if (line.startsWith("- ")) {
      if (open?.kind !== "list") {
        open = { kind: "list", items: [] };
        blocks.push(open);
      }
      open.items.push(line.slice(2));
    } else if (open?.kind === "list") {
      open.items[open.items.length - 1] += ` ${line.trim()}`;
    } else if (open?.kind === "paragraph") {
      open.text += ` ${line.trim()}`;
    } else {
      open = { kind: "paragraph", text: line.trim() };
      blocks.push(open);
    }
  }
  return blocks;
}

/** Highlighted on the server, so the code is in the HTML and costs no JS. */
export function HighlightedCode({
  code,
  language,
}: {
  code: string;
  language: string;
}) {
  return (
    <SyntaxHighlighter language={language} style={codeTheme} PreTag={Bare}>
      {code}
    </SyntaxHighlighter>
  );
}

function DocsCode({ code, language }: { code: string; language: string }) {
  return (
    <DocsCodeFrame collapsible={code.split("\n").length > MAX_LINES}>
      <HighlightedCode code={code} language={language} />
    </DocsCodeFrame>
  );
}

export const headingId = (text: string) =>
  text
    .toLowerCase()
    .replace(/'/g, "")
    .replace(/[^a-z0-9]+/g, "-");

export function DocsHeading({ children }: { children: string }) {
  return (
    <h2
      id={headingId(children)}
      className="scroll-mt-24 text-2xl font-semibold tracking-tight"
    >
      {children}
    </h2>
  );
}

/** Splits a list item that opens with `**Label:**` or `` `name`: ``. */
export function labelOf(item: string) {
  const match =
    /^(?:\*\*([^*]+):\*\*|(`[^`]+`(?:(?:,| and| or) `[^`]+`)*):) /.exec(item);
  if (!match) return undefined;
  const text = item.slice(match[0].length);
  return {
    label: match[1] ?? match[2].replaceAll("`", ""),
    isCode: !match[1],
    text: text[0].toUpperCase() + text.slice(1),
  };
}

function DocsList({ items }: { items: string[] }) {
  const rows = items.map(labelOf);
  if (rows.some((row) => !row)) {
    return (
      <ul className="text-muted-foreground marker:text-muted-foreground/60 max-w-3xl list-disc space-y-2 pl-5 leading-7 text-pretty wrap-anywhere">
        {items.map((item, index) => (
          <li key={index}>{parseGuideInline(item)}</li>
        ))}
      </ul>
    );
  }
  return (
    <dl className="divide-y">
      {rows.map((row) => (
        <div
          key={row!.label}
          className="grid gap-x-8 gap-y-1 py-2.5 first:pt-0 last:pb-0 sm:grid-cols-[13rem_minmax(0,1fr)]"
        >
          <dt
            className={cn(
              "text-foreground leading-7 wrap-anywhere",
              row!.isCode ? "font-mono text-sm leading-7" : "font-medium",
            )}
          >
            {row!.label}
          </dt>
          <dd className="text-muted-foreground leading-7 text-pretty wrap-anywhere">
            {parseGuideInline(row!.text)}
          </dd>
        </div>
      ))}
    </dl>
  );
}

export function DocsBlock({ block }: { block: Block }): ReactNode {
  switch (block.kind) {
    case "heading":
      return null; // ComponentNotes turns headings into topics.
    case "paragraph":
      return (
        <p className="text-muted-foreground max-w-3xl leading-7 text-pretty wrap-anywhere">
          {parseGuideInline(block.text)}
        </p>
      );
    case "list":
      return <DocsList items={block.items} />;
    case "code":
      return <DocsCode code={block.text} language={block.language || "text"} />;
  }
}

/** The doc's `usage` snippet, shown between the preview and the props. */
export function ComponentUsage({ usage }: { usage?: string }) {
  if (!usage?.trim()) return null;
  return (
    <section className="space-y-4">
      <DocsHeading>Usage</DocsHeading>
      <DocsCode code={usage.trim()} language="tsx" />
    </section>
  );
}
