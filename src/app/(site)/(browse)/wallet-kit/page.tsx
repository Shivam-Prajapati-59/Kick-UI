import type { Metadata } from "next";
import WalletKit from "@/components/wallet-kit/WalletKit";
import { CodeOptionsProvider } from "@/hooks/useCodeOptions";
import { SITE_CONFIG } from "@/lib/site-config";

export const metadata: Metadata = {
  title: "Wallet Kit",
  description:
    "Choose a wallet provider, customize the Connect Wallet pop-up, and copy setup code for your app. Preview your colors, corners, and wallet flow as you build.",
  alternates: {
    canonical: `${SITE_CONFIG.url}/wallet-kit`,
    types: { "text/markdown": "/wallet-kit.md" },
  },
};

export default async function WalletKitPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (Array.isArray(value)) value.forEach((item) => query.append(key, item));
    else if (value !== undefined) query.set(key, value);
  }
  return (
    <div data-wide className="space-y-5 py-4 xl:pt-0">
      <CodeOptionsProvider>
        <WalletKit initialSearch={query.size ? `?${query}` : ""} />
      </CodeOptionsProvider>
    </div>
  );
}
