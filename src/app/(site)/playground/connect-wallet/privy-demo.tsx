"use client";

import { PrivyProvider } from "@privy-io/react-auth";
import { base, mainnet } from "viem/chains";
import { ConnectWallet } from "@registry/new-york/components/connect-wallet/connect-wallet";
import { usePrivyWallet } from "./connect-wallet-privy";

// What a developer already has in their own app.
export function PrivyDemo({ appId }: { appId: string }) {
  return (
    <PrivyProvider appId={appId} config={{ supportedChains: [mainnet, base] }}>
      <Button />
    </PrivyProvider>
  );
}

const CHAINS = [mainnet, base] as const;

function Button() {
  return (
    <ConnectWallet
      wallet={usePrivyWallet({
        chains: CHAINS,
        logins: ["email", "google"],
        createWallet: true,
      })}
    />
  );
}
