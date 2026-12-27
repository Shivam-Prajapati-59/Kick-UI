import { SITE_CONFIG } from "./site-config";
import {
  KIT_PROVIDERS,
  KIT_DEFAULTS,
  KIT_OPTIONS,
  kitActive,
  kitChanges,
  type KitSettings,
} from "./wallet-kit";
import { kitCode, kitLinks } from "./wallet-kit-code";
import { kitThemeName } from "./wallet-kit-colors";
import { kitLookName } from "./wallet-kit-looks";

const LIBRARY = {
  rainbowkit: "wagmi",
  connectkit: "wagmi",
  reown: "wagmi",
  solana: "the Solana wallet adapter",
  privy: "Privy",
} as const;

/** Setup and safety instructions shared by the prompt and markdown route. */
export function kitSteps(settings: KitSettings) {
  settings = kitActive(settings);
  const provider = KIT_PROVIDERS[settings.provider];
  return [
    "Look at the project first: framework, package manager, `components.json`, React version and any wallet setup it already has. If there is no `components.json`, run `npx shadcn@latest init -d` and keep the styles the project already has.",
    `If ${provider} is already set up, keep that setup and its config, and run the install command below.${
      settings.chains !== KIT_DEFAULTS.chains &&
      ["rainbowkit", "connectkit", "reown"].includes(settings.provider)
        ? ` The selected networks are ${settings.chains
            .split(",")
            .map(
              (chain) =>
                KIT_OPTIONS.chains.options[
                  chain as keyof typeof KIT_OPTIONS.chains.options
                ],
            )
            .join(", ")}; ask me before changing the existing config.`
        : ""
    }${settings.provider === "privy" ? " The `chains` in wallet-button.tsx must match the app's `supportedChains`." : ""}${
      settings.transactions && settings.provider !== "solana"
        ? settings.provider === "privy"
          ? " The payment runs on Ethereum mainnet: make sure `mainnet` is in `supportedChains` in wallet-providers.tsx; ask me before adding it."
          : " The payment runs on Ethereum mainnet: if that config does not include `mainnet`, ask me before you add it."
        : ""
    }${
      settings.provider === "privy"
        ? ` Turn on external Ethereum wallets${settings.email || settings.google ? ` and ${[settings.email && "email", settings.google && "Google"].filter(Boolean).join(" and ")} login` : ""} in Login Methods too.`
        : ""
    } If the project uses a different wallet library, stop and ask me.`,
    `If ${provider} is missing, run the setup install command instead and wrap the app's root layout in \`<WalletProviders>\` from \`components/wallet-providers.tsx\`.${
      settings.provider === "solana"
        ? " Tell me to set my own RPC address before launch."
        : settings.provider === "privy"
          ? ` Leave \`YOUR_PRIVY_APP_ID\` for me to fill in. Tell me to create a free app at https://dashboard.privy.io, copy its App ID, turn on external Ethereum wallets${settings.email || settings.google ? ` and ${[settings.email && "email", settings.google && "Google"].filter(Boolean).join(" and ")} login` : ""} under Login Methods, and add my site's address to the allowed domains. The app secret is not needed.`
          : " Leave `YOUR_PROJECT_ID` as a value I must fill in, and tell me to get a free one at https://cloud.reown.com."
    }${
      settings.provider === "connectkit"
        ? " ConnectKit lists React 18. On React 19 with npm, add `legacy-peer-deps=true` to `.npmrc` first."
        : ""
    }`,
    ...(settings.provider === "privy" && settings.google
      ? [
          "Tell me that Privy's shared Google login is fine for testing; use my own Google credentials for launch.",
        ]
      : []),
    "Use this project's package manager for the command. It writes `components/wallet-button.tsx` with my settings and the pop-up into `components/ui/`. If it wants to overwrite a file I already have, stop and ask me.",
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
}

/** Short enough for a link: the steps and commands are on the page it names. */
export function kitLinkPrompt(settings: KitSettings) {
  return [
    `Add a Connect Wallet button to my project with Kick UI and ${KIT_PROVIDERS[settings.provider]}, in the design I made.`,
    `My design, the steps and the install commands: ${kitLinks(settings).markdown}`,
    "Read that page first, then follow the steps that fit my setup.",
  ].join("\n");
}

/** The visitor's exact choices as one job for a coding agent. */
export function kitPrompt(settings: KitSettings) {
  const provider = KIT_PROVIDERS[settings.provider];
  const { glow, primary, accent } = settings.colors;
  const changes = kitChanges(settings);
  const themeName = kitThemeName(settings.colors);
  const look = kitLookName(settings);
  const links = kitLinks(settings);
  const code = kitCode(settings);
  return [
    `Add a Connect Wallet button to this project with Kick UI and ${provider}. Kick UI is a shadcn registry: it adds the button and pop-up on top of ${LIBRARY[settings.provider]}, which keeps doing the connecting.`,
    "",
    "## My choices",
    "",
    `- Provider: ${provider}`,
    ...(look ? [`- Look: ${look}`] : []),
    `- Colors: ${themeName ? `${themeName[0].toUpperCase()}${themeName.slice(1)} theme` : `custom, glow ${glow.join(", ")}, buttons ${primary}, accent ${accent}`}`,
    ...(changes.length
      ? changes.map(({ label, value }) => `- ${label}: ${value}`)
      : ["- Everything else: the default look"]),
    `- This design: ${links.page}`,
    "",
    "## Steps",
    "",
    ...kitSteps(settings).map((step, index) => `${index + 1}. ${step}`),
    "",
    "Never ask for, log or store a private key or recovery phrase.",
    "",
    "## Install command (provider already set up)",
    "",
    "```bash",
    `npx ${code.install}`,
    "```",
    "",
    "## Setup install command (provider missing)",
    "",
    "```bash",
    `npx ${code.installWithSetup}`,
    "```",
    "",
    `If the command cannot run, use the same files at ${links.markdown}.`,
    "",
    `All props and states: ${SITE_CONFIG.url}/components/connect-wallet.md`,
    "",
  ].join("\n");
}
