import type { Metadata } from "next";
import { ConnectWalletDemo } from "./connect-wallet/connect-wallet-demo";

export const metadata: Metadata = {
  title: "Playground",
  robots: {
    index: false,
    follow: false,
  },
};

export default function PlaygroundPage() {
  return (
    <div className="bg-background flex min-h-screen flex-wrap items-start justify-center gap-[30px] px-6 pt-24 pb-6">
      <ConnectWalletDemo />
    </div>
  );
}
