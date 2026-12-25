import { SITE_CONFIG } from "./site-config";
import { KIT_PROVIDERS, kitChanges, type KitSettings } from "./wallet-kit";
import { kitCode } from "./wallet-kit-code";
import { kitThemeName } from "./wallet-kit-colors";

const block = (language: string, source: string) =>
  `\`\`\`${language}\n${source.trim()}\n\`\`\``;

const LIBRARY = {
  rainbowkit: "wagmi",
  connectkit: "wagmi",
  reown: "wagmi",
  solana: "the Solana wallet adapter",
} as const;

/** The visitor's exact choices as one job for a coding agent. */
export function kitPrompt(settings: KitSettings) {
  const provider = KIT_PROVIDERS[settings.provider];
  const code = kitCode(settings);
  const { glow, primary, accent } = settings.colors;
  const changes = kitChanges(settings);
  const themeName = kitThemeName(settings.colors);
  const steps = [
    "Look at the project first: framework, package manager, `components.json`, React version and any wallet setup it already has. If there is no `components.json`, run `npx shadcn@latest init -d` and keep the styles the project already has.",
    `If ${provider} is already set up, keep that setup and its config, and skip to step 4.${
      settings.transactions && settings.provider !== "solana"
        ? " The payment runs on Ethereum mainnet: if that config does not include `mainnet`, ask me before you add it."
        : ""
    } If the project uses a different wallet library, stop and ask me.`,
    `Otherwise install ${provider} with the setup command, create \`components/providers.tsx\` from the code below and wrap the app's root layout with \`<Providers>\`.${
      settings.provider === "solana"
        ? " Tell me to set my own RPC address before launch."
        : " Leave `YOUR_PROJECT_ID` as a value I must fill in, and tell me to get a free one at https://cloud.reown.com."
    }${
      settings.provider === "connectkit"
        ? " ConnectKit lists React 18; on React 19 add `--legacy-peer-deps`."
        : ""
    }`,
    "Run the Kick UI install command with this project's package manager. It copies the source into `components/ui/`. If the `@kick-ui` name does not resolve, use the full URL version. If it wants to overwrite a file I already have, stop and ask me.",
    "Create `components/wallet-button.tsx` from the code below without changing its settings. Change the import paths only if this project uses another alias.",
    settings.transactions
      ? "Render `<WalletButton to={...} amount={...} />` where the payment starts, with the real recipient and amount from this project. If you do not know them, ask me. It sends real money on mainnet, so never fill in an address yourself."
      : "Render `<WalletButton />` in the site header, or where I asked.",
    ...(settings.signature
      ? [
          "The signature only proves something once a server checks it. If this project has a backend, tell me what the check needs (a one-time code, the site's address and an expiry). Do not treat a visitor as signed in on the browser's word alone.",
        ]
      : []),
    ...(settings.terms
      ? ["Point the Terms link at this project's real terms page."]
      : []),
    "Run the type check and lint, then check the button and pop-up in light and dark mode and at phone width (about 400px).",
    "Tell me which files changed and what I still have to fill in.",
  ];

  return [
    `Add a Connect Wallet button to this project with Kick UI and ${provider}. Kick UI is a shadcn registry: it adds the button and pop-up on top of ${LIBRARY[settings.provider]}, which keeps doing the connecting.`,
    "",
    "## My choices",
    "",
    `- Provider: ${provider}`,
    `- Colors: ${themeName ? `${themeName[0].toUpperCase()}${themeName.slice(1)} theme` : `custom, glow ${glow.join(", ")}, buttons ${primary}, accent ${accent}`}`,
    ...(changes.length
      ? changes.map(({ label, value }) => `- ${label}: ${value}`)
      : ["- Everything else: the default look"]),
    "",
    "## Steps",
    "",
    ...steps.map((step, index) => `${index + 1}. ${step}`),
    "",
    "Never ask for, log or store a private key or recovery phrase.",
    "",
    `## Setup command (only if ${provider} is missing)`,
    "",
    block("bash", code.setup),
    "",
    "## Kick UI install command",
    "",
    block("bash", code.install),
    "",
    `Full URL version: \`${code.install.split("\n")[0].replace(/@kick-ui\/(\S+)/, `${SITE_CONFIG.url}/r/$1.json`)}\``,
    "",
    "## components/providers.tsx",
    "",
    block("tsx", code.providers),
    "",
    "## components/wallet-button.tsx",
    "",
    block("tsx", code.button),
    "",
    `All props and states: ${SITE_CONFIG.url}/components/connect-wallet.md`,
    "",
  ].join("\n");
}
