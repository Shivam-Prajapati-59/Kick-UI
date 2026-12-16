import { generateInstallCommands } from "@/lib/cli-commands";
import type { ComponentDoc } from "@/lib/component-docs";
import { SITE_CONFIG } from "@/lib/site-config";
import fs from "fs";
import path from "path";
import { isTemplate } from "@/lib/component-docs";

export function nestMarkdownHeadings(markdown: string, levels = 3) {
  // Open fence marker (e.g. "```" or "~~~~"); null outside code blocks.
  let fence: string | null = null;

  return markdown
    .split("\n")
    .map((line) => {
      // CommonMark: up to 3 spaces of indent, 3+ backticks or tildes.
      const marker = /^ {0,3}(`{3,}|~{3,})/.exec(line)?.[1];
      if (fence === null) {
        if (marker) fence = marker;
        else
          return line.replace(
            /^(#{1,6})(\s)/,
            (_match, hashes: string, space: string) => {
              return `${"#".repeat(Math.min(hashes.length + levels, 6))}${space}`;
            },
          );
        return line;
      }
      // A closer uses the same character, is at least as long, and has
      // nothing after it but whitespace.
      if (
        marker &&
        marker[0] === fence[0] &&
        marker.length >= fence.length &&
        /^ {0,3}[`~]+\s*$/.test(line)
      ) {
        fence = null;
      }
      return line;
    })
    .join("\n");
}

export function buildComponentMarkdown(component: ComponentDoc) {
  const lines: string[] = [];

  lines.push(`# ${component.title}`);
  lines.push("");
  if (component.description) {
    lines.push(component.description);
    lines.push("");
  }
  lines.push(`**Category:** ${component.category}`);
  lines.push("");

  lines.push("## Install");
  lines.push("");
  lines.push("```bash");
  lines.push(
    generateInstallCommands({
      name: component.slug,
      dependencies: [],
    }).shadcn.npm,
  );
  lines.push("```");
  lines.push("");
  lines.push(
    `Or use the full URL, e.g. for older shadcn CLI versions or if the directory is unreachable: \`npx shadcn@latest add ${SITE_CONFIG.url}/r/${component.slug}.json\``,
  );
  lines.push("");
  lines.push(
    isTemplate(component)
      ? "Requires a shadcn project. New project? Run `npx shadcn@latest init -d` first."
      : "Requires a shadcn project (Tailwind CSS v4 and the `cn` helper at `@/lib/utils`). New project? Run `npx shadcn@latest init -d` first.",
  );
  lines.push("");

  if (component.dependencies && component.dependencies.length > 0) {
    lines.push("## Dependencies");
    lines.push("");
    for (const dependency of component.dependencies) {
      lines.push(`- ${dependency}`);
    }
    lines.push("");
  }

  if (component.props && component.props.length > 0) {
    lines.push("## Props");
    lines.push("");
    lines.push("| Name | Type | Default | Description |");
    lines.push("| --- | --- | --- | --- |");
    for (const prop of component.props) {
      const type = String(prop.type).replace(/\|/g, "\\|");
      const defaultValue = prop.default
        ? String(prop.default).replace(/\|/g, "\\|")
        : "";
      const description = prop.description
        ? String(prop.description).replace(/\|/g, "\\|")
        : "";
      lines.push(
        `| ${prop.name} | ${type} | ${defaultValue} | ${description} |`,
      );
    }
    lines.push("");
  }

  if (component.usage && component.usage.trim().length > 0) {
    lines.push("## Usage");
    lines.push("");
    lines.push("```tsx");
    lines.push(component.usage.trim());
    lines.push("```");
    lines.push("");
  }

  if (component.body && component.body.trim().length > 0) {
    lines.push("## Documentation");
    lines.push("");
    lines.push(nestMarkdownHeadings(component.body.trim(), 1));
    lines.push("");
  }

  return lines.join("\n");
}

export function buildTemplateMarkdown(component: ComponentDoc) {
  const markdown = buildComponentMarkdown(component);
  const registry = JSON.parse(
    fs.readFileSync(path.join(process.cwd(), "registry.json"), "utf8"),
  ) as { items: { name: string; files?: { target: string }[] }[] };
  const targets =
    registry.items
      .find((item) => item.name === component.slug)
      ?.files?.map((file) => file.target) ?? [];
  return `${markdown}\n## Files written\n\n${targets.map((target) => `- \`${target}\``).join("\n")}\n`;
}
