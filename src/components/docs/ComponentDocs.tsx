import type { ReactNode } from "react";
import {
  terminalTokens,
  tokenizeText,
  tsxTokens,
  type CodeToken,
} from "@/lib/code-tokens";
import { DocsCodeFrame } from "./DocsCodeFrame";
import { parseGuideInline } from "./inline-markup";

const MAX_LINES = 25;

type Block =
  | { kind: "heading" | "paragraph"; text: string }
  | { kind: "list"; items: string[] }
  | { kind: "code"; language: string; text: string };

/**
 * shortcut: covers only the Markdown our docs use (headings, paragraphs, flat
 * lists, fences); switch to a Markdown library if they need tables or nesting.
 */
function parseBlocks(markdown: string): Block[] {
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
function DocsCode({ code, tokens }: { code: string; tokens: CodeToken[] }) {
  return (
    <DocsCodeFrame collapsible={code.split("\n").length > MAX_LINES}>
      <code>{tokenizeText(code, tokens, "code")}</code>
    </DocsCodeFrame>
  );
}

function DocsHeading({ children }: { children: string }) {
  return (
    <h2
      id={children
        .toLowerCase()
        .replace(/'/g, "")
        .replace(/[^a-z0-9]+/g, "-")}
      className="scroll-mt-24 pt-4 text-2xl font-semibold tracking-tight first:pt-0"
    >
      {children}
    </h2>
  );
}

function DocsBlock({ block }: { block: Block }): ReactNode {
  switch (block.kind) {
    case "heading":
      return <DocsHeading>{block.text}</DocsHeading>;
    case "paragraph":
      return (
        <p className="text-muted-foreground max-w-3xl leading-7 wrap-anywhere">
          {parseGuideInline(block.text)}
        </p>
      );
    case "list":
      return (
        <ul className="text-muted-foreground max-w-3xl list-disc space-y-2 pl-5 leading-7 wrap-anywhere">
          {block.items.map((item, index) => (
            <li key={index}>{parseGuideInline(item)}</li>
          ))}
        </ul>
      );
    case "code":
      return (
        <DocsCode
          code={block.text}
          tokens={block.language === "bash" ? terminalTokens : tsxTokens}
        />
      );
  }
}

/** The doc's `usage` snippet, shown between the preview and the props. */
export function ComponentUsage({ usage }: { usage?: string }) {
  if (!usage?.trim()) return null;
  return (
    <section className="space-y-4">
      <DocsHeading>Usage</DocsHeading>
      <DocsCode code={usage.trim()} tokens={tsxTokens} />
    </section>
  );
}

/** The doc's MDX body, which the `.md` pages for AI agents also serve. */
export function ComponentNotes({ body }: { body: string }) {
  const blocks = parseBlocks(body);
  if (blocks.length === 0) return null;
  return (
    <section className="space-y-4 py-6">
      {blocks[0].kind !== "heading" && <DocsHeading>How it works</DocsHeading>}
      {blocks.map((block, index) => (
        <DocsBlock key={index} block={block} />
      ))}
    </section>
  );
}
