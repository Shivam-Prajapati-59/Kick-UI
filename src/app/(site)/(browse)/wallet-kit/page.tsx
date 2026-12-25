import type { Metadata } from "next";
import WalletKit from "@/components/wallet-kit/WalletKit";
import { SITE_CONFIG } from "@/lib/site-config";

export const metadata: Metadata = {
  title: "Wallet Kit",
  description:
    "Choose a wallet provider, customize the Connect Wallet pop-up, and copy setup code for your app. Preview your colors, corners, and wallet flow as you build.",
  alternates: { canonical: `${SITE_CONFIG.url}/wallet-kit` },
};

export default function WalletKitPage() {
  return (
    <div data-wide className="space-y-5 py-4 xl:pt-0">
      <header className="space-y-1.5">
        <h1 className="text-3xl font-bold tracking-tight">Wallet Kit</h1>
        <p className="text-muted-foreground">
          Pick your wallet provider, make the pop-up look like your app, then
          copy the code or a prompt for your coding agent.
        </p>
      </header>
      <WalletKit />
    </div>
  );
}
