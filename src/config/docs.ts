/**
 * Single source of truth for guide pages.
 *
 * Everything below derives from this module — never redeclare a guide's
 * slug, title, description, sections, or snippets anywhere else:
 * - src/config/Sidebar.tsx builds the Get Started sidebar section,
 * - each guide page reads its own entry for metadata and renders it
 *   through <GuidePage>,
 * - src/app/sitemap.ts lists the guide routes.
 *
 * Pure data, zero imports: pipeline scripts and e2e suites import this
 * file directly. Paragraphs support `code` spans and [label](href) links;
 * snippets are raw strings (no backticks or ${} inside, so they stay
 * valid inside template literals). Commands that follow each other share
 * one card. Mode "text" is output to read, so it has no copy button.
 */

export type GuideSnippetMode =
  "terminal" | "text" | "javascript" | "json" | "css" | "tsx";

export interface GuideSnippet {
  mode: GuideSnippetMode;
  code: string;
  /** Shown above the code, next to its copy button. */
  filename?: string;
}

export interface GuideCommand {
  command: string;
  /** What this one does, shown in front of it. */
  label?: string;
}

/** One line to copy: a command or a prompt. */
export interface GuideRow {
  icon: "terminal" | "prompt" | "claude" | "cursor" | "vscode" | "codex";
  label?: string;
  text: string;
  /** Link that adds it to a desktop app in one click. */
  addHref?: string;
}

/** A page to go to next. */
export interface GuideLink {
  href: string;
  label: string;
  text: string;
}

export type GuideBlock =
  | { kind: "paragraph"; text: string }
  | { kind: "snippet"; snippet: GuideSnippet }
  | { kind: "command"; command: GuideCommand }
  /** The Kick UI skill: its install command and the SKILL.md file. */
  | { kind: "skill"; command: string }
  | { kind: "rows"; rows: GuideRow[] }
  | { kind: "links"; links: GuideLink[] };

export interface GuideContentSection {
  heading: string;
  blocks: GuideBlock[];
}

export interface GuidePage {
  slug: string;
  title: string;
  description: string;
  tagline?: string;
  sections: GuideContentSection[];
}

export interface GuideSection {
  title: string;
  pages: GuidePage[];
}

/** Guides by group, in sidebar order (Setup guides stay out of the sidebar). Route: `/docs/<slug>`. */
export const guideSections: GuideSection[] = [
  {
    title: "Get Started",
    pages: [
      {
        slug: "introduction",
        title: "Introduction",
        description:
          "Kick UI is a free, open source set of animated React components for Web3 apps. Install the source with the shadcn CLI and edit it in your project.",
        tagline:
          "Animated React components for Web3 apps, installed as source you own.",
        sections: [
          {
            heading: "What Kick UI is",
            blocks: [
              {
                kind: "paragraph",
                text: "Kick UI is a free, open source collection of animated components for wallets, swaps, token cards, carousels, text and backgrounds. There is no package to depend on: the shadcn CLI copies a component's source into your project, and from then on the code is yours to change.",
              },
            ],
          },
          {
            heading: "What it is built with",
            blocks: [
              {
                kind: "paragraph",
                text: "React, TypeScript, Tailwind CSS and Motion. Components read your theme's colors and fonts, work in light and dark mode, and calm down when someone has reduced motion turned on.",
              },
            ],
          },
          {
            heading: "What you bring",
            blocks: [
              {
                kind: "paragraph",
                text: "The Web3 components are the interface only. Prices, balances and transactions come from your own app, and the examples use made-up data. Connect Wallet works with the wagmi or Solana provider you already have; try it in the [Wallet Kit](/wallet-kit).",
              },
            ],
          },
          {
            heading: "Where to go next",
            blocks: [
              {
                kind: "links",
                links: [
                  {
                    href: "/docs/cli",
                    label: "Install a component",
                    text: "One command, and the code is in your project.",
                  },
                  {
                    href: "/components",
                    label: "Browse components",
                    text: "Try every component live before you add it.",
                  },
                  {
                    href: "/docs/mcp",
                    label: "Connect your agent",
                    text: "Let Claude Code, Cursor or Codex add components for you.",
                  },
                  {
                    href: "/templates",
                    label: "Start from a template",
                    text: "Whole pages, ready to edit.",
                  },
                ],
              },
            ],
          },
        ],
      },
      {
        slug: "cli",
        title: "Installation",
        description:
          "Install Kick UI React components with the shadcn CLI using the @kick-ui namespace, then edit the source in your project.",
        tagline: "Add a component to your project with one command.",
        sections: [
          {
            heading: "Before you start",
            blocks: [
              {
                kind: "paragraph",
                text: "Kick UI needs a React project with Tailwind CSS and the `cn` helper. Starting from nothing? Follow [Install Next.js](/docs/nextjs). Already have an app? Check [Install Tailwind CSS](/docs/tailwind-css) and [Add Utilities](/docs/utilities), or let the command below set both up.",
              },
            ],
          },
          {
            heading: "Set up shadcn",
            blocks: [
              {
                kind: "command",
                command: {
                  command: "shadcn@latest init -d",
                },
              },
              {
                kind: "paragraph",
                text: "`-d` accepts the defaults: the `base-nova` style with Base UI. Leave it out to answer the questions yourself. Any style works, because Kick UI components use your theme and only need the `cn` helper at `@/lib/utils`.",
              },
            ],
          },
          {
            heading: "Add a component",
            blocks: [
              {
                kind: "paragraph",
                text: "Kick UI is listed in the [shadcn registry directory](https://ui.shadcn.com/docs/registry/registry-index), so `@kick-ui` works in any shadcn project without extra setup. Swap in any name from the [component catalog](/components):",
              },
              {
                kind: "command",
                command: {
                  command: "shadcn@latest add @kick-ui/pill-button",
                },
              },
              {
                kind: "paragraph",
                text: "On an older shadcn CLI, use the full URL instead. This adds the same component:",
              },
              {
                kind: "command",
                command: {
                  command:
                    "shadcn@latest add https://www.kickui.xyz/r/pill-button.json",
                },
              },
              {
                kind: "paragraph",
                text: "You can also set the address of `@kick-ui` yourself. This is optional:",
              },
              {
                kind: "snippet",
                snippet: {
                  mode: "json",
                  filename: "components.json",
                  code: `{
  "registries": {
    "@kick-ui": "https://www.kickui.xyz/r/{name}.json"
  }
}`,
                },
              },
            ],
          },
          {
            heading: "Useful flags",
            blocks: [
              {
                kind: "paragraph",
                text: "Add these to the end of the command when you need them:",
              },
              {
                kind: "command",
                command: {
                  label: "Skip questions",
                  command: "shadcn@latest add @kick-ui/pill-button -y",
                },
              },
              {
                kind: "command",
                command: {
                  label: "Overwrite files",
                  command: "shadcn@latest add @kick-ui/pill-button -o",
                },
              },
              {
                kind: "command",
                command: {
                  label: "Pick a folder",
                  command:
                    "shadcn@latest add @kick-ui/pill-button -c ./apps/web",
                },
              },
            ],
          },
          {
            heading: "Search and discovery",
            blocks: [
              {
                kind: "paragraph",
                text: "Browse the registry without installing anything:",
              },
              {
                kind: "command",
                command: {
                  label: "Overview",
                  command: "shadcn@latest view @kick-ui",
                },
              },
              {
                kind: "command",
                command: {
                  label: "Search",
                  command: 'shadcn@latest search @kick-ui -q "card"',
                },
              },
              {
                kind: "command",
                command: {
                  label: "List all",
                  command: "shadcn@latest list @kick-ui",
                },
              },
            ],
          },
          {
            heading: "AI agents and MCP",
            blocks: [
              {
                kind: "paragraph",
                text: "Coding agents can search and install Kick UI components for you through the [shadcn MCP server](/docs/mcp) and the [Kick UI agent skill](/docs/skills). For the full command reference, see the [shadcn CLI docs](https://ui.shadcn.com/docs/cli).",
              },
            ],
          },
        ],
      },
      {
        slug: "mcp",
        title: "MCP Server",
        description:
          "Connect Claude Code, Cursor, VS Code or Codex to the Kick UI registry with the shadcn MCP server, then ask for components in plain words.",
        tagline: "Let your coding agent browse and install Kick UI components.",
        sections: [
          {
            heading: "What it does",
            blocks: [
              {
                kind: "paragraph",
                text: "The shadcn MCP server lets AI assistants interact with registry items directly. You can browse available components, search for specific ones, and install them into your project using natural language.",
              },
            ],
          },
          {
            heading: "Add the registry",
            blocks: [
              {
                kind: "paragraph",
                text: "The MCP server reads its registries from `components.json`, so add Kick UI there. New app without that file? Run `npx shadcn@latest init -d` first.",
              },
              {
                kind: "snippet",
                snippet: {
                  mode: "json",
                  filename: "components.json",
                  code: `{
  "registries": {
    "@kick-ui": "https://www.kickui.xyz/r/{name}.json"
  }
}`,
                },
              },
            ],
          },
          {
            heading: "Add the server",
            blocks: [
              {
                kind: "paragraph",
                text: "Run the command for the agent you use, in your project folder.",
              },
              {
                kind: "rows",
                rows: [
                  {
                    icon: "claude",
                    label: "Claude Code",
                    text: "npx shadcn@latest mcp init --client claude",
                  },
                  {
                    icon: "cursor",
                    label: "Cursor",
                    text: "npx shadcn@latest mcp init --client cursor",
                    addHref:
                      "cursor://anysphere.cursor-deeplink/mcp/install?name=shadcn&config=eyJjb21tYW5kIjoibnB4IiwiYXJncyI6WyJzaGFkY25AbGF0ZXN0IiwibWNwIl19",
                  },
                  {
                    icon: "vscode",
                    label: "VS Code",
                    text: "npx shadcn@latest mcp init --client vscode",
                    addHref: `vscode:mcp/install?${encodeURIComponent(
                      JSON.stringify({
                        name: "shadcn",
                        command: "npx",
                        args: ["shadcn@latest", "mcp"],
                      }),
                    )}`,
                  },
                  {
                    icon: "codex",
                    label: "Codex",
                    text: "npx shadcn@latest mcp init --client codex",
                  },
                  {
                    icon: "terminal",
                    label: "OpenCode",
                    text: "npx shadcn@latest mcp init --client opencode",
                  },
                ],
              },
            ],
          },
          {
            heading: "Try it",
            blocks: [
              {
                kind: "paragraph",
                text: "Restart your agent, then ask in plain words:",
              },
              {
                kind: "rows",
                rows: [
                  {
                    icon: "prompt",
                    text: "Find me a carousel from the Kick UI registry",
                  },
                  {
                    icon: "prompt",
                    text: "Add @kick-ui/pill-button to my project",
                  },
                ],
              },
              {
                kind: "paragraph",
                text: "Agents can also install `https://www.kickui.xyz/r/pill-button.json` directly. See the [shadcn MCP docs](https://ui.shadcn.com/docs/mcp) for client-specific setup.",
              },
            ],
          },
        ],
      },
      {
        slug: "skills",
        title: "Agent Skills",
        description:
          "Teach Claude Code, Cursor and Codex how to find, install and combine Kick UI components with one agent skill, plus docs written for AI tools.",
        tagline:
          "One command that teaches your coding agent how to use Kick UI.",
        sections: [
          {
            heading: "Kick UI skill",
            blocks: [
              {
                kind: "paragraph",
                text: "The Kick UI skill teaches coding agents such as Claude Code, Cursor and Codex where the live component list lives, how to install components and templates, and which components to combine for common screens like a swap or a deposit flow. Install it into your project:",
              },
              {
                kind: "skill",
                command: "npx skills add Shivam-Prajapati-59/Kick-UI",
              },
              {
                kind: "paragraph",
                text: "To add it by hand, download `SKILL.md` into your agent's skills folder. For Claude Code that is `.claude/skills/kick-ui/`.",
              },
              {
                kind: "paragraph",
                text: "The skill's component list is generated from these docs on every release, so it stays in step with the catalog.",
              },
            ],
          },
          {
            heading: "LLM-readable docs",
            blocks: [
              {
                kind: "paragraph",
                text: "Agents that browse the web can read the docs directly: [llms.txt](https://www.kickui.xyz/llms.txt) is a compact index, [llms-full.txt](https://www.kickui.xyz/llms-full.txt) has every component in one file, and [registry.json](https://www.kickui.xyz/r/registry.json) is the machine-readable registry.",
              },
              {
                kind: "paragraph",
                text: "Every component page also has a markdown version at `/components/<slug>.md` with its install command, dependencies, props and usage. Agents that send an `Accept: text/markdown` header get the same version at the normal page URL, for components, templates and docs pages.",
              },
            ],
          },
        ],
      },
    ],
  },
  {
    title: "Setup guides",
    pages: [
      {
        slug: "nextjs",
        title: "Install Next.js",
        description:
          "Set up a Next.js app for Kick UI components with the App Router, TypeScript, and Tailwind CSS. Follow the prompts and start the dev server.",
        tagline:
          "Create a Next.js App Router project with the settings used by Kick UI examples.",
        sections: [
          {
            heading: "Create a new project",
            blocks: [
              {
                kind: "snippet",
                snippet: {
                  mode: "terminal",
                  code: "npx create-next-app@latest my-app",
                },
              },
            ],
          },
          {
            heading: "Answer the prompts",
            blocks: [
              {
                kind: "paragraph",
                text: "Choose the recommended defaults to enable TypeScript, ESLint, Tailwind CSS, and the App Router:",
              },
              {
                kind: "snippet",
                snippet: {
                  mode: "text",
                  code: `What is your project named? my-app
Would you like to use the recommended Next.js defaults?
  Yes, use recommended defaults - TypeScript, ESLint, Tailwind CSS, App Router, AGENTS.md
  No, reuse previous settings
  No, customize settings - Choose your own preferences`,
                },
              },
            ],
          },
          {
            heading: "If you customize settings",
            blocks: [
              {
                kind: "paragraph",
                text: "Choose these answers to stay compatible with Kick UI examples:",
              },
              {
                kind: "snippet",
                snippet: {
                  mode: "text",
                  code: `Would you like to use TypeScript? Yes
Which linter would you like to use? ESLint
Would you like to use React Compiler? No
Would you like to use Tailwind CSS? Yes
Would you like your code inside a src/ directory? Yes
Would you like to use App Router? (recommended) Yes
Would you like to customize the import alias (@/* by default)? No
Would you like to include AGENTS.md to guide coding agents? Yes`,
                },
              },
            ],
          },
          {
            heading: "Initialize shadcn",
            blocks: [
              {
                kind: "paragraph",
                text: "Kick UI installs through the shadcn CLI, which needs a `components.json` in the project root. Enter the project, then accept the defaults with `-d`:",
              },
              {
                kind: "snippet",
                snippet: { mode: "terminal", code: "cd my-app" },
              },
              {
                kind: "command",
                command: {
                  command: "shadcn@latest init -d",
                },
              },
              {
                kind: "paragraph",
                text: "See [Installation](/docs/cli) for what `init` creates and how to add a component.",
              },
            ],
          },
          {
            heading: "Start the app",
            blocks: [
              {
                kind: "snippet",
                snippet: {
                  mode: "terminal",
                  code: "npm run dev",
                },
              },
            ],
          },
        ],
      },
      {
        slug: "tailwind-css",
        title: "Install Tailwind CSS",
        description:
          "Install Tailwind CSS v4 and configure its PostCSS plugin and CSS import for Kick UI components. Add theme tokens to match your app.",
        tagline:
          "Configure Tailwind CSS v4 for Kick UI with its PostCSS plugin, CSS import, and theme tokens.",
        sections: [
          {
            heading: "Install the packages",
            blocks: [
              {
                kind: "snippet",
                snippet: {
                  mode: "terminal",
                  code: "npm install tailwindcss @tailwindcss/postcss",
                },
              },
            ],
          },
          {
            heading: "Register the PostCSS plugin",
            blocks: [
              {
                kind: "paragraph",
                text: "In v4 the PostCSS plugin lives in its own package. Pointing the config at bare `tailwindcss` is the old v3 setup and fails with “trying to use tailwindcss directly as a PostCSS plugin”.",
              },
              {
                kind: "snippet",
                snippet: {
                  mode: "javascript",
                  filename: "postcss.config.mjs",
                  code: `const config = {
  plugins: {
    "@tailwindcss/postcss": {},
  },
};

export default config;`,
                },
              },
            ],
          },
          {
            heading: "Import it in your CSS",
            blocks: [
              {
                kind: "paragraph",
                text: "A single import replaces the old three-line `@tailwind base/components/utilities` block, and no `tailwind.config` file is needed to start:",
              },
              {
                kind: "snippet",
                snippet: {
                  mode: "css",
                  filename: "app/globals.css",
                  code: `@import "tailwindcss";`,
                },
              },
            ],
          },
          {
            heading: "Create your CSS file",
            blocks: [
              {
                kind: "paragraph",
                text: "v4 is CSS-first: variants and theme tokens live in the stylesheet itself. This mirrors the top of Kick UI's own `globals.css`: import, dark variant, then tokens:",
              },
              {
                kind: "snippet",
                snippet: {
                  mode: "css",
                  filename: "app/globals.css",
                  code: `@import "tailwindcss";

@custom-variant dark (&:is(.dark *));

@theme inline {
  --font-mono: "DM Mono", monospace;
  --color-background: var(--background);
  --color-foreground: var(--foreground);
}`,
                },
              },
            ],
          },
          {
            heading: "Start your build process",
            blocks: [
              {
                kind: "snippet",
                snippet: { mode: "terminal", code: "npm run dev" },
              },
            ],
          },
          {
            heading: "Start using Tailwind",
            blocks: [
              {
                kind: "paragraph",
                text: "Drop a utility-first component into `app/page.tsx` and confirm the styles apply:",
              },
              {
                kind: "snippet",
                snippet: {
                  mode: "tsx",
                  filename: "app/page.tsx",
                  code: `export default function Home() {
  return <h1 className="text-3xl font-bold underline">Hello world!</h1>;
}`,
                },
              },
            ],
          },
          {
            heading: "What changed from v3",
            blocks: [
              {
                kind: "paragraph",
                text: "Drop `autoprefixer` and `postcss-import` if you are migrating, because v4 handles vendor prefixing and imports internally. Theme tokens move into CSS with `@theme`, which is exactly how Kick UI defines its palette.",
              },
            ],
          },
        ],
      },
      {
        slug: "utilities",
        title: "Add Utilities",
        description:
          "Install clsx, tailwind-merge, and Motion, then add the `cn` utility used in Kick UI examples to merge conditional Tailwind classes.",
        tagline:
          "Add the class-merging helper and Motion dependency used by Kick UI examples.",
        sections: [
          {
            heading: "Install dependencies",
            blocks: [
              {
                kind: "snippet",
                snippet: {
                  mode: "terminal",
                  code: "npm install clsx tailwind-merge motion",
                },
              },
            ],
          },
          {
            heading: "Add the util file",
            blocks: [
              {
                kind: "paragraph",
                text: "This is the exact helper Kick UI examples import:",
              },
              {
                kind: "snippet",
                snippet: {
                  mode: "tsx",
                  filename: "lib/utils.ts",
                  code: `import { clsx, type ClassValue } from "clsx"
import { twMerge } from "tailwind-merge"

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}`,
                },
              },
            ],
          },
          {
            heading: "Use the utility",
            blocks: [
              {
                kind: "paragraph",
                text: "Use `cn` anywhere you need conditional classes that still merge Tailwind conflicts cleanly:",
              },
              {
                kind: "snippet",
                snippet: {
                  mode: "tsx",
                  filename: "example.tsx",
                  code: `import { cn } from "@/lib/utils";

export function Example({ active }: { active: boolean }) {
  return (
    <div
      className={cn(
        "rounded-md border px-4 py-2 text-sm",
        active && "border-neutral-950 bg-neutral-950 text-white"
      )}
    >
      Kick UI
    </div>
  );
}`,
                },
              },
            ],
          },
          {
            heading: "Motion on React 19",
            blocks: [
              {
                kind: "paragraph",
                text: "Kick UI uses stable `motion` (v12), which supports React 19 out of the box, with no alpha builds and no `overrides` block. That workaround belonged to the Next 15 / React 19 release-candidate era; do not copy it into a current project. Components that need anything beyond these three packages show their exact install command on their own component page.",
              },
            ],
          },
        ],
      },
    ],
  },
];

export function guideHref(slug: string): string {
  return `/docs/${slug}`;
}

/** Landing target for the retired `/docs` index route. */
export const DEFAULT_GUIDE_SLUG = "introduction";

export function getGuidePage(slug: string): GuidePage {
  const page = guideSections
    .flatMap((section) => section.pages)
    .find((entry) => entry.slug === slug);
  if (!page) {
    throw new Error(
      `Unknown guide slug "${slug}". Add it to src/config/docs.ts first.`,
    );
  }
  return page;
}
