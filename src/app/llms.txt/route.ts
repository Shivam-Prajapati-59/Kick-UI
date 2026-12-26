import { componentCategories } from "@/lib/component-categories";
import { guideHref, guideSections } from "@/config/docs";
import { componentIndex } from "@/generated/component-index";
import { SITE_CONFIG } from "@/lib/site-config";
import { getTemplateDocs } from "@/lib/component-docs";

export const dynamic = "force-static";

export function GET() {
  const lines: string[] = [];

  lines.push("# Kick UI");
  lines.push("");
  lines.push(
    `> ${SITE_CONFIG.description} Components use Tailwind CSS and Motion and can be installed as source code through the shadcn CLI.`,
  );
  lines.push("");
  lines.push(
    `Every component has a usage example at \`${SITE_CONFIG.url}/r/<name>-demo.json\`, also reachable through the shadcn MCP.`,
  );
  lines.push("");
  lines.push("## Start here");
  lines.push("");
  lines.push(
    `- [Component catalog](${SITE_CONFIG.url}/components): Browse components and live previews.`,
  );
  lines.push(
    `- [Wallet Kit](${SITE_CONFIG.url}/wallet-kit.md): Add a Connect Wallet button for RainbowKit, ConnectKit, Reown, Solana or Privy. Settings go in the address, and the same query on ${SITE_CONFIG.url}/r/wallet-kit.json installs that look with the shadcn CLI.`,
  );
  for (const section of guideSections) {
    for (const page of section.pages) {
      lines.push(
        `- [${page.title}](${SITE_CONFIG.url}${guideHref(page.slug)}.md): ${page.description}`,
      );
    }
  }
  lines.push("");
  lines.push("## Install with the shadcn CLI");
  lines.push("");
  lines.push(
    `- Kick UI is in the shadcn registry directory, so install any component by namespace: \`npx shadcn@latest add @kick-ui/pill-button\` (swap in any slug from the catalog). Works in any shadcn project with no registry setup. New app? Run \`npx shadcn@latest init -d\` first to create components.json.`,
  );
  lines.push(
    `- Or use the full URL, e.g. for older shadcn CLI versions or if the directory is unreachable: \`npx shadcn@latest add ${SITE_CONFIG.url}/r/pill-button.json\``,
  );
  lines.push("");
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
      lines.push(
        `- [${item.title}](${SITE_CONFIG.url}/components/${item.slug}.md): ${item.description}`,
      );
    }
    lines.push("");
  }

  const templates = getTemplateDocs();
  if (templates.length > 0) {
    lines.push("## Templates");
    lines.push("");
    for (const doc of templates) {
      lines.push(
        `- [${doc.title}](${SITE_CONFIG.url}/templates/${doc.slug}.md): ${doc.description}`,
      );
    }
    lines.push("");
  }
  lines.push("## Source and registry");
  lines.push("");
  lines.push(
    `- [GitHub repository](${SITE_CONFIG.github}): Source code, license, and contribution details.`,
  );
  lines.push(
    `- [Registry index](${SITE_CONFIG.url}/r/registry.json): Available registry items.`,
  );
  lines.push(
    `- [Full documentation](${SITE_CONFIG.url}/llms-full.txt): Every component with description, install command, dependencies and usage.`,
  );
  lines.push(
    `- [MCP server](${SITE_CONFIG.url}/docs/mcp): shadcn MCP setup (\`npx shadcn@latest mcp init\`).`,
  );
  lines.push(
    `- [Agent skill](${SITE_CONFIG.url}/docs/skills): the Kick UI agent skill (\`npx skills add Shivam-Prajapati-59/Kick-UI\`).`,
  );
  lines.push(
    "- Markdown pages: every component, template and docs page also answers at its URL plus `.md`, or at the same URL with an `Accept: text/markdown` header.",
  );

  return new Response(lines.join("\n"), {
    headers: { "Content-Type": "text/plain; charset=utf-8" },
  });
}
