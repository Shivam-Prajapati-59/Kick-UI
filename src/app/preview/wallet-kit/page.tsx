import type { Metadata } from "next";
import { PreviewThemeSync } from "@/components/docs/PreviewThemeSync";
import WalletKitPreview from "./wallet-kit-preview";

export const metadata: Metadata = {
  robots: { index: false, follow: false },
  alternates: { canonical: null },
};

export default function Page() {
  return (
    <main className="bg-background component-preview relative flex min-h-screen w-full items-center justify-center overflow-hidden p-6 sm:p-8">
      {/* This preview never scrolls, so the reserved scrollbar gutter is only a strip. */}
      <style>{"html { scrollbar-gutter: auto; }"}</style>
      <PreviewThemeSync />
      <WalletKitPreview />
    </main>
  );
}
