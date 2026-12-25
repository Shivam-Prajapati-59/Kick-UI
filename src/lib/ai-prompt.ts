type PromptKind = "component" | "template" | "guide";

const INTRO: Record<PromptKind, (title: string) => string> = {
  component: (title) =>
    `Add the Kick UI ${title} component to this project. Kick UI is a shadcn registry: the install command copies the component's source into the project, so there is no package to import from.`,
  template: (title) =>
    `Add the Kick UI ${title} template to this project as a new page. Kick UI is a shadcn registry: the install command copies the page and its sections into the project.`,
  guide: (title) =>
    `Follow the Kick UI "${title}" guide in this project. Kick UI is a shadcn registry of animated React components.`,
};

const LOOK =
  "Look at the project first: framework, package manager, `components.json`, Tailwind version and import alias. If there is no `components.json`, run the init command from the reference and keep the styles the project already has.";
const INSTALL =
  "Run the install command from the reference with this project's package manager. If the `@kick-ui` name does not resolve, use the full URL version. If it wants to overwrite a file I already have, stop and ask me.";
const CHECK =
  "Run the project's type check and lint, then check the result in light and dark mode and at phone width (about 400px). Fix anything your change broke.";
const REPORT =
  "Tell me which files you added or changed, and what still uses sample data.";

const STEPS: Record<PromptKind, string[]> = {
  component: [
    LOOK,
    INSTALL,
    "Put the component where I asked. If I did not say where, ask me before you place it.",
    "Start from the usage example. Replace its sample data and placeholder handlers with this project's own data and functions. Where the project has none yet, keep the sample and mark it with a TODO comment.",
    "Change the look with props and the project's theme tokens. Edit the installed file only when no prop does the job. Use only props listed in the reference.",
    CHECK,
    REPORT,
  ],
  template: [
    LOOK,
    'Check the files listed under "Files written". If the page route is already taken in this project, ask me which route to use.',
    INSTALL,
    "Change the text, numbers and links in the template's `data.ts` before touching the section files. Replace the brand name and sample copy with this project's own. Ask me for anything you do not know instead of making up numbers, customers or quotes.",
    "Point every placeholder link and form at something real, or list the ones that are left.",
    CHECK,
    REPORT,
  ],
  guide: [
    "Read the guide below, then look at the project: framework, package manager, `components.json` and config files. Skip the steps that are already done.",
    "Do the remaining steps in order with this project's package manager. If a step would overwrite something I already have, stop and ask me.",
    "Check that it works, then tell me what you ran, which files changed and what is left for me to do.",
  ],
};

/** The whole job for a coding agent: what to do, in order, then the page's docs. */
export function buildFullPrompt({
  kind,
  title,
  url,
  markdown,
}: {
  kind: PromptKind;
  title: string;
  /** The page's Markdown address, so the agent can read it again. */
  url: string;
  markdown: string;
}) {
  const parts: string[] = [
    INTRO[kind](title),
    "",
    "## Steps",
    "",
    ...STEPS[kind].map((step, index) => `${index + 1}. ${step}`),
  ];
  if (kind !== "guide") {
    parts.push(
      "",
      "## Keep",
      "",
      "- Keep the component's keyboard support, labels and reduced motion behavior.",
      "- Never ask for, log or store a private key or recovery phrase.",
    );
  }
  parts.push(
    "",
    "## Reference",
    "",
    `Everything below is from ${url}`,
    "",
    markdown.trim(),
    "",
  );
  return parts.join("\n");
}
