"use client";

import { useState } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { erc20Abi } from "viem";
import {
  createConfig,
  createStorage,
  http,
  injected,
  useAccount,
  useConfig,
  WagmiProvider,
} from "wagmi";
import {
  getBalance,
  getPublicClient,
  readContract,
  sendTransaction,
  signMessage,
  writeContract,
} from "wagmi/actions";
import { base, mainnet, sepolia } from "wagmi/chains";
import {
  ConnectWallet,
  useWalletTransactions,
} from "@registry/new-york/components/connect-wallet/connect-wallet";
import { useWagmiWallet } from "@registry/new-york/components/connect-wallet/connect-wallet-wagmi";
import { TestTransactionButton } from "./test-transaction";

// What a developer already has in their own app.
// Finds wallets that do not introduce themselves, as in some phone apps.
const connectors = [injected()];
const transports = { [mainnet.id]: http(), [base.id]: http() };
const anyNetwork = createConfig({
  chains: [mainnet, base],
  connectors,
  transports,
  ssr: true,
});
const baseOnly = createConfig({
  chains: [base],
  connectors,
  transports,
  ssr: true,
  storage: createStorage({
    key: "wagmi-base",
    storage: typeof window === "undefined" ? undefined : window.localStorage,
  }),
});
// Knows no other network, so nothing here can reach real money.
const testOnly = createConfig({
  chains: [sepolia],
  connectors,
  // The default public server turns most visitors away.
  transports: {
    [sepolia.id]: http("https://ethereum-sepolia-rpc.publicnode.com"),
  },
  ssr: true,
  storage: createStorage({
    key: "wagmi-test",
    storage: typeof window === "undefined" ? undefined : window.localStorage,
  }),
});
const CONFIGS = {
  connect: anyNetwork,
  sign: anyNetwork,
  network: baseOnly,
  allow: testOnly,
  send: testOnly,
};
const queryClient = new QueryClient();

type Need = keyof typeof CONFIGS;

export function WagmiDemo({ need }: { need: Need }) {
  return (
    <WagmiProvider config={CONFIGS[need]}>
      <QueryClientProvider client={queryClient}>
        {need === "send" || need === "allow" ? (
          <SendButton allow={need === "allow"} />
        ) : need === "sign" ? (
          <SignInButton />
        ) : (
          <PlainButton />
        )}
      </QueryClientProvider>
    </WagmiProvider>
  );
}

function PlainButton() {
  return <ConnectWallet wallet={useWagmiWallet()} />;
}

const sepoliaTransaction = (hash: `0x${string}`) => ({
  hash,
  explorerUrl: `${sepolia.blockExplorers.default.url}/tx/${hash}`,
});

// Test USDC on Sepolia (6 decimals) and Permit2, a well-known spender.
const USDC = "0x1c7D4B196Cb0C7B01d743Fbc6116a902379C7238" as const;
const PERMIT2 = "0x000000000022D473030F116dDEE9F6B43aC78BA3" as const;

function SendButton({ allow = false }: { allow?: boolean }) {
  const config = useConfig();
  const { address } = useAccount();
  const wallet = useWagmiWallet();
  const { transaction, activity, start } = useWalletTransactions({
    account: address,
    watch: async ({ hash }: ReturnType<typeof sepoliaTransaction>, replace) => {
      let swapped = false;
      const client = getPublicClient(testOnly, { chainId: sepolia.id });
      const receipt = await client.waitForTransactionReceipt({
        hash,
        // Never give up: a slow transaction can still go through.
        timeout: 0,
        onReplaced: ({ reason, transactionReceipt }) => {
          swapped = reason !== "repriced";
          replace(sepoliaTransaction(transactionReceipt.transactionHash));
        },
      });
      if (swapped) return "It was cancelled or replaced in your wallet.";
      if (receipt.status !== "success") return "The network turned it down.";
    },
  });
  const network = { chainId: sepolia.id };
  const checkFee = async (owner: `0x${string}`) => {
    const balance = await getBalance(config, { address: owner, ...network });
    if (!balance.value)
      throw new Error("You need a little free Sepolia ETH for the fee.");
  };
  const sendEth = async (to: `0x${string}`) => {
    await checkFee(to);
    return sepoliaTransaction(
      await sendTransaction(config, { to, value: BigInt(0), ...network }),
    );
  };
  const approve = async (amount: bigint) =>
    sepoliaTransaction(
      await writeContract(config, {
        abi: erc20Abi,
        address: USDC,
        functionName: "approve",
        args: [PERMIT2, amount],
        ...network,
      }),
    );
  const request = (owner: `0x${string}`) =>
    start({
      title: allow ? "Allow 1 test USDC" : "Send 0 test ETH",
      detail: allow
        ? "then take it back, on Sepolia"
        : "to yourself, on Sepolia",
      allow: allow
        ? {
            token: "USDC",
            amount: "1",
            needed: async () => {
              const limit = await readContract(config, {
                abi: erc20Abi,
                address: USDC,
                functionName: "allowance",
                args: [owner, PERMIT2],
                ...network,
              });
              return limit < BigInt(1_000_000);
            },
            send: async () => {
              await checkFee(owner);
              return approve(BigInt(1_000_000));
            },
          }
        : undefined,
      send: allow
        ? async () => {
            await checkFee(owner);
            // A real app would swap here. Taking the limit back to zero
            // leaves nothing open and lets the test run again.
            return approve(BigInt(0));
          }
        : () => sendEth(owner),
    });
  return (
    <>
      <ConnectWallet
        wallet={wallet}
        transaction={transaction}
        activity={activity}
      />
      <TestTransactionButton
        status={wallet.status}
        transaction={transaction}
        title={allow ? "Allow 1 test USDC" : "Send 0 test ETH"}
        onClick={() => address && request(address)}
      />
    </>
  );
}

function SignInButton() {
  const config = useConfig();
  const { address } = useAccount();
  // A real app keeps this on its server.
  const [signedAs, setSignedAs] = useState<string>();
  const wallet = useWagmiWallet({
    signedIn: Boolean(address) && signedAs === address,
    signIn: async () => {
      await signMessage(config, {
        message:
          "Kick UI playground: test signature. This sends no transaction and costs nothing.",
      });
      setSignedAs(address);
    },
  });
  return (
    <ConnectWallet
      wallet={{
        ...wallet,
        disconnect: () => {
          setSignedAs(undefined);
          wallet.disconnect();
        },
      }}
    />
  );
}
