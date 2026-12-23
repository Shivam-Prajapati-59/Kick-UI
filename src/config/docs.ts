/**
 * Single source of truth for installation guide pages.
 *
 * Everything below derives from this module — never redeclare a guide's
 * slug, title, description, sections, or snippets anywhere else:
 * - src/config/Sidebar.tsx builds the Installation sidebar section,
 * - each guide page reads its own entry for metadata and renders it
 *   through <GuidePage>,
 * - src/app/sitemap.ts lists the guide routes,
 * - tests/e2e/final-audit.mjs crawls them.
 *
 * Pure data, zero imports: pipeline scripts and e2e suites import this
 * file directly. Paragraphs support `code` spans and [label](href) links;
 * snippets are raw strings (no backticks or ${} inside, so they stay
 * valid inside template literals). Action blocks carry links
 * rendered as a row of buttons.
 */

export type GuideSnippetMode =
  "terminal" | "text" | "javascript" | "json" | "css" | "tsx";

export interface GuideSnippet {
  mode: GuideSnippetMode;
  code: string;
  /** Rendered above the block (outside the copyable code). */
  filename?: string;
}

export interface GuideCommand {
  command: string;
  snippetId: string;
}

/** A link rendered as a button (e.g. "Add to Cursor"). */
export interface GuideAction {
  label: string;
  icon: "cursor" | "vscode";
  href: string;
}

export type GuideBlock =
  | { kind: "paragraph"; text: string }
  | { kind: "snippet"; snippet: GuideSnippet }
  | { kind: "command"; command: GuideCommand }
  | { kind: "actions"; actions: GuideAction[] };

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

/** Installation guides, in sidebar order. Route: `/docs/<slug>`. */
export const guideSections: GuideSection[] = [
  {
    title: "Installation",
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
                  mode: "terminal",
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
                  mode: "terminal",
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
                  snippetId: "nextjs-shadcn-init",
                },
              },
              {
                kind: "paragraph",
                text: "See [Install Components with shadcn CLI](/docs/cli) for what `init` creates and how to add a component.",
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
                text: "In v4 the PostCSS plugin lives in its own package — pointing the config at bare `tailwindcss` is the old v3 setup and fails with “trying to use tailwindcss directly as a PostCSS plugin”.",
              },
              {
                kind: "snippet",
                snippet: {
                  mode: "javascript",
                  code: `// postcss.config.mjs
const config = {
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
                snippet: { mode: "css", code: `@import "tailwindcss";` },
              },
            ],
          },
          {
            heading: "Create your CSS file",
            blocks: [
              {
                kind: "paragraph",
                text: "v4 is CSS-first: variants and theme tokens live in the stylesheet itself. This mirrors the top of Kick UI's own `globals.css` — import, dark variant, then tokens:",
              },
              {
                kind: "snippet",
                snippet: {
                  mode: "css",
                  code: `/* app/globals.css */
@import "tailwindcss";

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
                text: "Drop `autoprefixer` and `postcss-import` if you are migrating — v4 handles vendor prefixing and imports internally. Theme tokens move into CSS with `@theme`, which is exactly how Kick UI defines its palette.",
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
                text: "Save this as `lib/utils.ts` — it is the exact helper Kick UI examples import:",
              },
              {
                kind: "snippet",
                snippet: {
                  mode: "tsx",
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
                text: "Kick UI uses stable `motion` (v12), which supports React 19 out of the box — no alpha builds and no `overrides` block needed. That workaround belonged to the Next 15 / React 19 release-candidate era; do not copy it into a current project. Components that need anything beyond these three packages show their exact install command on their own component page.",
              },
            ],
          },
        ],
      },
      {
        slug: "cli",
        title: "Install Components with shadcn CLI",
        description:
          "Install Kick UI React components with the shadcn CLI using the @kick-ui namespace, then edit the source in your project.",
        tagline: "Install a Kick UI component with the @kick-ui namespace.",
        sections: [
          {
            heading: "Initialization",
            blocks: [
              {
                kind: "command",
                command: {
                  command: "shadcn@latest init -d",
                  snippetId: "cli-init",
                },
              },
              {
                kind: "paragraph",
                text: "`-d` accepts the defaults, creating a project with the `base-nova` style and Base UI primitives. Prefer the prompts? Run `npx shadcn@latest init` without `-d` and accept the defaults. Any style works — Kick UI components use theme tokens and only need the `cn` helper at `@/lib/utils`.",
              },
            ],
          },
          {
            heading: "Installing Kick UI with the shadcn CLI",
            blocks: [
              {
                kind: "paragraph",
                text: "Kick UI is listed in the [shadcn registry directory](https://ui.shadcn.com/docs/registry/registry-index), so the `@kick-ui` namespace works in any shadcn project — no registry setup. Swap in any slug from the catalog:",
              },
              {
                kind: "command",
                command: {
                  command: "shadcn@latest add @kick-ui/pill-button",
                  snippetId: "cli-add-ns",
                },
              },
              {
                kind: "paragraph",
                text: "Or use the full URL, e.g. for older shadcn CLI versions or if the directory is unreachable. The pattern is `.../r/[component].json` — for example, `mag-dock.json` installs as `@kick-ui/mag-dock`:",
              },
              {
                kind: "command",
                command: {
                  command:
                    "shadcn@latest add https://www.kickui.xyz/r/pill-button.json",
                  snippetId: "cli-add-url",
                },
              },
              {
                kind: "paragraph",
                text: "Optional: pin the namespace in `components.json` yourself.",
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
              {
                kind: "paragraph",
                text: "Browse every slug in the [component catalog](/components).",
              },
            ],
          },
          {
            heading: "Useful flags",
            blocks: [
              {
                kind: "paragraph",
                text: "`-y` skips confirmation, `-o` overwrites existing files, and `-c` targets a workspace — handy in monorepos.",
              },
              {
                kind: "command",
                command: {
                  command: "shadcn@latest add @kick-ui/pill-button -y",
                  snippetId: "cli-flag-yes",
                },
              },
              {
                kind: "command",
                command: {
                  command: "shadcn@latest add @kick-ui/pill-button -o",
                  snippetId: "cli-flag-overwrite",
                },
              },
              {
                kind: "command",
                command: {
                  command:
                    "shadcn@latest add @kick-ui/pill-button -c ./apps/web",
                  snippetId: "cli-flag-cwd",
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
                  command: "shadcn@latest view @kick-ui",
                  snippetId: "cli-view",
                },
              },
              {
                kind: "command",
                command: {
                  command: 'shadcn@latest search @kick-ui -q "card"',
                  snippetId: "cli-search",
                },
              },
              {
                kind: "command",
                command: {
                  command: "shadcn@latest list @kick-ui",
                  snippetId: "cli-list",
                },
              },
            ],
          },
          {
            heading: "AI agents and MCP",
            blocks: [
              {
                kind: "paragraph",
                text: "Coding agents can search and install Kick UI components for you through the shadcn MCP server and the Kick UI agent skill. See [Use with AI Agents](/docs/ai) for the setup. For the full command reference, see the [shadcn CLI docs](https://ui.shadcn.com/docs/cli).",
              },
            ],
          },
        ],
      },
    ],
  },
  {
    title: "AI & Agents",
    pages: [
      {
        slug: "ai",
        title: "Use with AI Agents",
        description:
          "Set up coding agents to find and install Kick UI components with the shadcn MCP server, Kick UI agent skill, and LLM-readable docs.",
        tagline:
          "Connect coding agents to the Kick UI registry, setup skill, and component documentation.",
        sections: [
          {
            heading: "MCP server",
            blocks: [
              {
                kind: "paragraph",
                text: "The shadcn MCP server lets AI assistants interact with registry items directly. You can browse available components, search for specific ones, and install them into your project using natural language.",
              },
              {
                kind: "paragraph",
                text: "The `registries` entry in `components.json` is optional for the CLI, because the `@kick-ui` namespace resolves through the shadcn directory (`npx shadcn@latest init -d` creates the file in a new app). The MCP server reads registries from `components.json`, though, so add Kick UI there to let agents browse and install it by namespace:",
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
              {
                kind: "paragraph",
                text: "Then add the MCP server. The command asks which agent you use. To skip the question, add `--client` with `claude`, `cursor`, `vscode`, `codex` or `opencode`:",
              },
              {
                kind: "command",
                command: {
                  command: "shadcn@latest mcp init",
                  snippetId: "ai-mcp",
                },
              },
              {
                kind: "actions",
                actions: [
                  {
                    label: "Add to Cursor",
                    icon: "cursor",
                    href: "cursor://anysphere.cursor-deeplink/mcp/install?name=shadcn&config=eyJjb21tYW5kIjoibnB4IiwiYXJncyI6WyJzaGFkY25AbGF0ZXN0IiwibWNwIl19",
                  },
                  {
                    label: "Add to VS Code",
                    icon: "vscode",
                    href: `vscode:mcp/install?${encodeURIComponent(
                      JSON.stringify({
                        name: "shadcn",
                        command: "npx",
                        args: ["shadcn@latest", "mcp"],
                      }),
                    )}`,
                  },
                ],
              },
              {
                kind: "paragraph",
                text: "Then ask, for example: “Find me a carousel from the Kick UI registry” or “Add @kick-ui/pill-button to my project.” Agents can also install `https://www.kickui.xyz/r/pill-button.json` directly. See the [shadcn MCP docs](https://ui.shadcn.com/docs/mcp) for client-specific setup.",
              },
            ],
          },
          {
            heading: "Agent skill",
            blocks: [
              {
                kind: "paragraph",
                text: "The Kick UI skill teaches coding agents such as Claude Code, Cursor and Codex where the live component list lives, how to install components and templates, and which components to combine for common screens like a swap or a deposit flow. Install it into your project:",
              },
              {
                kind: "snippet",
                snippet: {
                  mode: "terminal",
                  code: "npx skills add Shivam-Prajapati-59/Kick-UI",
                },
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
];

export function guideHref(slug: string): string {
  return `/docs/${slug}`;
}

/** Landing target for the retired `/docs` index route. */
export const DEFAULT_GUIDE_SLUG = "cli";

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
