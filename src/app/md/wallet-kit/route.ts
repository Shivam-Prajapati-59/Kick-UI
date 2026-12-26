import type { NextRequest } from "next/server";
import {
  KIT_DEFAULTS,
  kitActive,
  KIT_OPTIONS,
  KIT_PROVIDERS,
  KIT_TABS,
  kitChanges,
  kitIgnored,
  parseKitQuery,
} from "@/lib/wallet-kit";
import { SITE_CONFIG } from "@/lib/site-config";
import { colorList, KIT_THEMES } from "@/lib/wallet-kit-colors";
import { kitCode, kitLinks } from "@/lib/wallet-kit-code";
import { kitSteps } from "@/lib/wallet-kit-prompt";
import { KIT_LOOKS } from "@/lib/wallet-kit-looks";

const line = (value: string) =>
  value.replaceAll("|", "\\|").replaceAll("\n", " ");
const fence = (language: string, source: string) =>
  `\`\`\`${language}\n${source.trim()}\n\`\`\``;

const LOOK_DESCRIPTIONS: Record<keyof typeof KIT_LOOKS, string> = {
  sunrise: "Warm colors with the default layout.",
  midnight: "Dark violet glow with grain and rounded corners.",
  glass: "Ocean colors with a glass surface.",
  minimal: "Monochrome colors and quiet motion.",
  terminal: "Dark green colors with square edges.",
  candy: "Bright colors with a wallet grid and pill button.",
  vault: "Dark gold colors with outlined buttons.",
  grove: "Forest colors with a centered title.",
};

function choiceRow(
  key: string,
  values: string,
  fallback: unknown,
  what: string,
  providers?: readonly string[],
) {
  const note = providers
    ? providers.length === 1
      ? ` (${KIT_PROVIDERS[providers[0] as keyof typeof KIT_PROVIDERS]} only)`
      : ` (${providers.map((provider) => KIT_PROVIDERS[provider as keyof typeof KIT_PROVIDERS]).join(", ")} only)`
    : "";
  return `| \`${key}\` | ${line(values)} | ${line(String(fallback))} | ${line(what)}${note} |`;
}

export function GET(request: NextRequest) {
  const settings = kitActive(parseKitQuery(request.nextUrl.search));
  const links = kitLinks(settings);
  const code = kitCode(settings);
  const providerValues = Object.keys(KIT_PROVIDERS).join(", ");
  const themeValues = Object.keys(KIT_THEMES).join(", ");
  const colorDefault =
    Object.entries(KIT_THEMES).find(
      ([, colors]) =>
        JSON.stringify(colors) === JSON.stringify(KIT_DEFAULTS.colors),
    )?.[0] ?? "sunrise";
  const optionRows = Object.entries(KIT_OPTIONS).map(([key, option]) => {
    const values =
      option.type === "choice"
        ? Object.keys(option.options).join(", ")
        : option.type === "slider"
          ? `${option.min} to ${option.max}, step ${option.step}${"unit" in option ? option.unit : ""}`
          : option.type === "switch"
            ? "1 or 0"
            : option.type === "multi"
              ? `one or more of ${Object.keys(option.options).join(", ")}, joined with commas`
              : `text up to ${option.max} characters`;
    const fallback =
      option.type === "switch" ? Number(option.value) : option.value;
    return choiceRow(
      key,
      values,
      fallback,
      `${option.tab === "setup" ? "Setup" : KIT_TABS[option.tab]}: ${option.label}`,
      "for" in option ? option.for : undefined,
    );
  });
  const changes = [
    `- Provider: ${KIT_PROVIDERS[settings.provider]}`,
    `- Colors: ${settings.colors.glow.join(", ")}; buttons ${settings.colors.primary}; accent ${settings.colors.accent}`,
    ...kitChanges(settings).map(({ label, value }) => `- ${label}: ${value}`),
  ];
  const markdown = [
    "# Wallet Kit",
    "",
    "Build a Connect Wallet button and pop-up for the selected provider and look.",
    "",
    "## This look",
    "",
    ...(kitIgnored(request.nextUrl.search).length
      ? [`Ignored: ${kitIgnored(request.nextUrl.search).join(", ")}`, ""]
      : []),
    ...changes,
    `- Page: ${links.page}`,
    "",
    "Install with the project package manager:",
    "",
    fence("bash", `npx ${code.install}`),
    "",
    "Install with provider setup:",
    "",
    fence("bash", `npx ${code.installWithSetup}`),
    "",
    "## Change it",
    "",
    'Add these as query keys to the page address, to `/wallet-kit.md` or to `/r/wallet-kit.json`. They all read the same query. Anything unknown falls back to the default, so check "This look" after a change.',
    "",
    "### Looks",
    "",
    "Start from one, then change single settings: `look=glass&radius=16`.",
    "",
    "| Name | Description |",
    "| --- | --- |",
    ...Object.keys(KIT_LOOKS).map(
      (name) =>
        `| \`${name}\` | ${LOOK_DESCRIPTIONS[name as keyof typeof KIT_LOOKS]} |`,
    ),
    "",
    "### Settings",
    "",
    "| Key | Values | Default | What it does |",
    "| --- | --- | --- | --- |",
    choiceRow(
      "look",
      Object.keys(KIT_LOOKS).join(", "),
      "sunrise",
      "Named complete look",
    ),
    choiceRow(
      "provider",
      providerValues,
      KIT_DEFAULTS.provider,
      "Wallet provider",
    ),
    choiceRow("theme", themeValues, colorDefault, "Named color theme"),
    choiceRow(
      "colors",
      "five hex values without #, joined with -: top glow, left glow, bottom glow, buttons, accent",
      colorList(KIT_DEFAULTS.colors)
        .map((color) => color.slice(1))
        .join("-"),
      "Custom colors",
    ),
    ...optionRows,
    "",
    `Example: ${SITE_CONFIG.url}/wallet-kit.md?provider=solana&look=glass&radius=16`,
    "",
    "## Steps",
    "",
    ...kitSteps(settings).map((step, index) => `${index + 1}. ${step}`),
    "",
    "Never ask for, log or store a private key or recovery phrase.",
    "",
    "## components/wallet-button.tsx",
    "",
    fence("tsx", code.button),
    "",
    "## components/wallet-providers.tsx",
    "",
    fence("tsx", code.providers),
    "",
    `Props and states: ${SITE_CONFIG.url}/components/connect-wallet.md`,
    "",
  ].join("\n");
  return new Response(markdown, {
    headers: { "Content-Type": "text/markdown; charset=utf-8" },
  });
}
