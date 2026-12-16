import { componentCategories } from "@/lib/component-categories";
import { guideHref, guideSections } from "@/config/docs";
import { componentIndex } from "@/generated/component-index";
import { getComponentDoc, getTemplateDocs } from "@/lib/component-docs";
import {
  EXAMPLE_INSTALL_COMMAND,
  EXAMPLE_URL_INSTALL_COMMAND,
  REGISTRY_HOMEPAGE,
} from "@/lib/cli-commands";
import { SITE_CONFIG } from "@/lib/site-config";
import {
  buildComponentMarkdown,
  buildTemplateMarkdown,
  nestMarkdownHeadings,
} from "@/lib/component-markdown";

export const dynamic = "force-static";

export function GET() {
  const lines: string[] = [];

  lines.push("# Kick UI");
  lines.push("");
  lines.push(
    `> ${SITE_CONFIG.description} Components use Tailwind CSS and Motion and can be installed as source code through the shadcn CLI.`,
  );
  lines.push("");
  lines.push("## How to install with the shadcn CLI / MCP");
  lines.push("");
  lines.push(`- Registry index: ${SITE_CONFIG.url}/r/registry.json`);
  lines.push("- MCP: `npx shadcn@latest mcp init`");
  lines.push(`- Add a component: \`${EXAMPLE_INSTALL_COMMAND}\``);
  lines.push(
    "  The `@kick-ui` namespace is listed in the shadcn registry directory, so any shadcn project installs with no registry setup. New app? Run `npx shadcn@latest init -d` first to create components.json.",
  );
  lines.push(
    `- Or use the full URL, e.g. for older shadcn CLI versions or if the directory is unreachable: \`${EXAMPLE_URL_INSTALL_COMMAND}\``,
  );
  lines.push(
    `- Optional components.json entry so MCP lists the registry: \`{ "registries": { "@kick-ui": "${REGISTRY_HOMEPAGE}/r/{name}.json" } }\``,
  );
  lines.push("");
  lines.push("## Guides");
  lines.push("");
  for (const section of guideSections) {
    for (const page of section.pages) {
      lines.push(`### ${page.title}`);
      lines.push("");
      lines.push(`- URL: ${SITE_CONFIG.url}${guideHref(page.slug)}`);
      lines.push(`- Description: ${page.description}`);
      lines.push("");
    }
  }

  lines.push("## Components");
  lines.push("");
  for (const category of componentCategories) {
    if ((category.id as string) === "templates") continue;
    const items = componentIndex.filter(
      (item) => (item.category as string) === (category.id as string),
    );
    if (items.length === 0) continue;
    lines.push(`### ${category.label}`);
    lines.push("");
    for (const item of items) {
      const doc = getComponentDoc(item.slug);
      if (!doc) continue;
      lines.push(
        `- Markdown page: ${SITE_CONFIG.url}/components/${item.slug}.md`,
      );
      lines.push("");
      lines.push(nestMarkdownHeadings(buildComponentMarkdown(doc)));
      lines.push("");
    }
  }

  const templateDocs = getTemplateDocs();
  if (templateDocs.length > 0) {
    lines.push("## Templates");
    lines.push("");
    for (const doc of templateDocs) {
      lines.push(
        `- Markdown page: ${SITE_CONFIG.url}/templates/${doc.slug}.md`,
      );
      lines.push("");
      lines.push(nestMarkdownHeadings(buildTemplateMarkdown(doc)));
      lines.push("");
    }
  }

  return new Response(lines.join("\n"), {
    headers: { "Content-Type": "text/plain; charset=utf-8" },
  });
}
