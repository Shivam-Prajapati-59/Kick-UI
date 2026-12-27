import type { NextRequest } from "next/server";
import { SITE_CONFIG } from "@/lib/site-config";
import {
  KIT_PROVIDERS,
  kitActive,
  kitIgnored,
  parseKitQuery,
} from "@/lib/wallet-kit";
import { kitCode } from "@/lib/wallet-kit-code";

/** The look in the address as a shadcn item, so one command installs it. */
export function GET(request: NextRequest) {
  const settings = kitActive(parseKitQuery(request.nextUrl.search));
  const setup = request.nextUrl.searchParams.get("setup") === "1";
  const code = kitCode(settings);
  const provider = KIT_PROVIDERS[settings.provider];
  const button = settings.transactions
    ? "<WalletButton to={...} amount={...} />, with your real recipient and amount,"
    : "<WalletButton />";
  const addon =
    settings.provider === "solana"
      ? "connect-wallet-solana"
      : settings.provider === "privy"
        ? "connect-wallet-privy"
        : "connect-wallet-wagmi";
  const files = [
    {
      path: "components/wallet-button.tsx",
      type: "registry:component",
      content: code.button,
    },
    ...(setup
      ? [
          {
            path: "components/wallet-providers.tsx",
            type: "registry:component",
            content: code.providers,
          },
        ]
      : []),
  ];
  return Response.json({
    $schema: "https://ui.shadcn.com/schema/registry-item.json",
    name: "wallet-kit",
    type: "registry:block",
    title: `Connect Wallet for ${provider}`,
    description: "A Connect Wallet button generated from your Wallet Kit look.",
    registryDependencies: [`${SITE_CONFIG.url}/r/${addon}.json`],
    dependencies: [
      ...code.dependencies,
      ...(setup ? code.setupDependencies : []),
    ],
    files,
    docs: `${kitIgnored(request.nextUrl.search).length ? `Ignored: ${kitIgnored(request.nextUrl.search).join(", ")}. ` : ""}${
      setup
        ? `Wrap your root layout in <WalletProviders> and render ${button} inside it. ${settings.provider === "solana" ? "Set your own RPC address in wallet-providers.tsx." : settings.provider === "privy" ? "Replace YOUR_PRIVY_APP_ID in wallet-providers.tsx, and turn on the same logins under Login Methods in the Privy dashboard." : "Replace YOUR_PROJECT_ID in wallet-providers.tsx."}`
        : `Render ${button} inside your ${provider} setup. Not set up yet? Add "setup=1" to the address.`
    }`,
  });
}
