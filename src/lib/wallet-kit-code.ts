import {
  KIT_DEFAULTS,
  kitButtonClass,
  kitHidden,
  kitTheme,
} from "./wallet-kit";
import type { KitProvider, KitSettings } from "./wallet-kit";

const SETUP: Record<KitProvider, string> = {
  rainbowkit:
    "npm install @rainbow-me/rainbowkit wagmi@2 viem@2 @tanstack/react-query",
  connectkit: "npm install connectkit wagmi@2 viem@2 @tanstack/react-query",
  reown:
    "npm install @reown/appkit @reown/appkit-adapter-wagmi wagmi viem @tanstack/react-query",
  solana:
    "npm install @solana/wallet-adapter-base @solana/wallet-adapter-react @solana/web3.js@1",
};

const INSTALL: Record<KitProvider, string> = {
  rainbowkit: "npx shadcn@latest add @kick-ui/connect-wallet-wagmi",
  connectkit: "npx shadcn@latest add @kick-ui/connect-wallet-wagmi",
  reown: "npx shadcn@latest add @kick-ui/connect-wallet-wagmi",
  solana: "npx shadcn@latest add @kick-ui/connect-wallet-solana",
};

const quote = (value: string) => JSON.stringify(value);

const themeSource = (settings: KitSettings) => {
  const theme = kitTheme(settings);
  if (!theme) return { declaration: [], prop: [] };
  const declaration = [
    "const theme: ConnectWalletTheme = {",
    ...Object.entries(theme).map(
      ([name, value]) =>
        `  ${name}: ${Array.isArray(value) ? `[${value.map(quote).join(", ")}]` : typeof value === "string" ? quote(value) : value},`,
    ),
    "};",
  ];
  return { declaration, prop: ["theme={theme}"] };
};

/** A text as a JSX attribute. Anything JSX would read differently goes in braces. */
const attribute = (name: string, value: string) =>
  /["{}<>&\\]/.test(value) ? `${name}={${quote(value)}}` : `${name}="${value}"`;

/** The connector's wallet, without the parts that are switched off. */
const walletSource = (hook: string, hidden: string[]) =>
  hidden.length
    ? ["  const wallet = {", `    ...${hook}(),`, ...hidden, "  };"]
    : [`  const wallet = ${hook}();`];

const lookSource = (settings: KitSettings) => {
  const { label, title, max } = settings;
  const className = kitButtonClass(settings);
  return [
    ...(!label || label === KIT_DEFAULTS.label
      ? []
      : [attribute("label", label)]),
    ...(!title || title === KIT_DEFAULTS.title
      ? []
      : [attribute("title", title)]),
    ...(max === KIT_DEFAULTS.max ? [] : [`maxWallets={${max}}`]),
    ...(className ? [attribute("className", className)] : []),
  ];
};

const termsSource = (enabled: boolean) =>
  enabled
    ? [
        "terms={",
        "  <>",
        '    By connecting, you agree to our <a href="/terms">Terms</a>.',
        "  </>",
        "}",
      ]
    : [];

/** The look, the parts left out and the props, the same for every provider. */
const shared = (settings: KitSettings) => {
  const theme = themeSource(settings);
  const propIndent = settings.transactions ? "        " : "      ";
  return {
    theme,
    propIndent,
    hidden: kitHidden(settings).map((field) => `    ${field}: undefined,`),
    options: [
      ...theme.prop,
      ...termsSource(settings.terms),
      ...lookSource(settings),
    ].map((line) => `${propIndent}${line}`),
  };
};

const wagmiButton = (settings: KitSettings) => {
  const signing = settings.signature;
  const transactions = settings.transactions;
  const { theme, hidden, propIndent, options } = shared(settings);
  const connectWalletImports = ["  ConnectWallet"];
  if (transactions) {
    connectWalletImports.push("  openConnectWallet", "  useWalletTransactions");
  }
  if (theme.declaration.length)
    connectWalletImports.push("  type ConnectWalletTheme");
  const imports = [
    ...(signing ? ['import { useState } from "react";'] : []),
    ...(transactions ? ['import { parseEther } from "viem";'] : []),
    ...(signing || transactions
      ? ['import { useAccount, useConfig } from "wagmi";']
      : []),
    ...(signing || transactions
      ? [
          `import { ${[
            ...(transactions ? ["getPublicClient", "sendTransaction"] : []),
            ...(signing ? ["signMessage"] : []),
          ].join(", ")} } from "wagmi/actions";`,
        ]
      : []),
    ...(transactions ? ['import { mainnet } from "wagmi/chains";'] : []),
    connectWalletImports.length === 1
      ? 'import { ConnectWallet } from "@/components/ui/connect-wallet";'
      : `import {\n${connectWalletImports.join(",\n")},\n} from "@/components/ui/connect-wallet";`,
    'import { useWagmiWallet } from "@/components/ui/connect-wallet-wagmi";',
  ];
  const body: string[] = ['"use client";', "", ...imports, ""];
  if (theme.declaration.length) body.push(...theme.declaration, "");
  if (!signing && !transactions && !options.length && !hidden.length) {
    body.push(
      "export function WalletButton() {",
      "  return <ConnectWallet wallet={useWagmiWallet()} />;",
      "}",
    );
    return body.join("\n") + "\n";
  }
  if (signing) {
    body.push(
      "export function WalletButton() {",
      "  const config = useConfig();",
      "  const { address } = useAccount();",
      "  const [signedAs, setSignedAs] = useState<string>();",
      "  const connection = useWagmiWallet({",
      "    signedIn: Boolean(address) && signedAs === address,",
      "    signIn: async () => {",
      "      // Check this signature on your server before you trust it.",
      '      await signMessage(config, { message: "Sign in to My App" });',
      "      setSignedAs(address);",
      "    },",
      "  });",
      "  const wallet = {",
      "    ...connection,",
      ...hidden,
      "    disconnect: () => {",
      "      setSignedAs(undefined);",
      "      connection.disconnect();",
      "    },",
      "  };",
    );
  } else {
    body.push("export function WalletButton() {");
    if (!transactions) body.push(...walletSource("useWagmiWallet", hidden));
  }
  if (!transactions && !options.length) {
    body.push("  return <ConnectWallet wallet={wallet} />;", "}");
    return body.join("\n") + "\n";
  }
  if (transactions) {
    if (!signing)
      body.push(
        "  const config = useConfig();",
        "  const { address } = useAccount();",
        ...walletSource("useWagmiWallet", hidden),
      );
    body.push(
      "  const { transaction, activity, start } = useWalletTransactions<Sent>({",
      "    account: address,",
      "    watch: async ({ hash }, replace) => {",
      "      let swapped = false;",
      "      const client = getPublicClient(config, { chainId: mainnet.id });",
      '      if (!client) throw new Error("Add mainnet to your wagmi config.");',
      "      const receipt = await client.waitForTransactionReceipt({",
      "        hash,",
      "        // Never give up: a slow transaction can still go through.",
      "        timeout: 0,",
      "        onReplaced: ({ reason, transaction: next }) => {",
      "          // Speeding up keeps the payment the same. Anything else is not this one.",
      '          swapped = reason !== "repriced";',
      "          replace(sent(next.hash));",
      "        },",
      "      });",
      '      if (swapped) return "It was cancelled or replaced in your wallet.";',
      '      if (receipt.status !== "success") return "The network turned it down.";',
      "    },",
      "  });",
      '  const connected = wallet.status === "connected";',
      "  const send = () =>",
      "    start({",
      "      title: `Send ${amount} ETH`,",
      "      detail: `to ${to.slice(0, 6)}…${to.slice(-4)}`,",
      "      send: async () =>",
      "        sent(",
      "          await sendTransaction(config, {",
      "            to,",
      "            value: parseEther(amount),",
      "            chainId: mainnet.id,",
      "          }),",
      "        ),",
      "    });",
    );
  }
  if (!transactions && options.length === 1 && theme.prop.length) {
    body.push("  return <ConnectWallet wallet={wallet} theme={theme} />;", "}");
    return body.join("\n") + "\n";
  }
  const props = [
    `${propIndent}wallet={wallet}`,
    ...(transactions
      ? [
          `${propIndent}transaction={transaction}`,
          `${propIndent}activity={activity}`,
        ]
      : []),
    ...options,
  ];
  body.push("", "  return (");
  if (transactions) {
    body.push(
      "    <>",
      "      <ConnectWallet",
      ...props,
      "      />",
      "      <button",
      '        type="button"',
      '        disabled={transaction?.status === "confirm"}',
      "        onClick={connected ? send : openConnectWallet}",
      "      >",
      '        {connected ? `Send ${amount} ETH` : "Connect to send"}',
      "      </button>",
      "    </>",
    );
  } else {
    body.push("    <ConnectWallet", ...props, "    />");
  }
  body.push("  );", "}");
  const prefix = body.join("\n");
  const withHelpers = transactions
    ? prefix.replace(
        "export function WalletButton() {",
        "type Sent = { hash: `0x${string}`; explorerUrl: string };\nconst sent = (hash: `0x${string}`): Sent => ({\n  hash,\n  explorerUrl: `${mainnet.blockExplorers.default.url}/tx/${hash}`,\n});\n\nexport function WalletButton() {",
      )
    : prefix;
  return transactions
    ? withHelpers.replace(
        "export function WalletButton() {",
        'export function WalletButton({\n  to,\n  amount,\n}: {\n  to: `0x${string}`;\n  /** In ETH, like "0.05". */\n  amount: string;\n}) {',
      ) + "\n"
    : withHelpers + "\n";
};

const solanaButton = (settings: KitSettings) => {
  const signing = settings.signature;
  const transactions = settings.transactions;
  const { theme, hidden, propIndent, options } = shared(settings);
  const imports = [
    ...(signing ? ['import { useState } from "react";'] : []),
    ...(transactions ? ['import bs58 from "bs58";'] : []),
    ...(transactions
      ? [
          'import { useConnection, useWallet } from "@solana/wallet-adapter-react";',
        ]
      : signing
        ? ['import { useWallet } from "@solana/wallet-adapter-react";']
        : []),
    ...(transactions
      ? [
          "import {",
          "  SendTransactionError,",
          "  SystemProgram,",
          "  Transaction,",
          "  TransactionExpiredBlockheightExceededError,",
          "  LAMPORTS_PER_SOL,",
          "  PublicKey,",
          "  type BlockhashWithExpiryBlockHeight,",
          '} from "@solana/web3.js";',
        ]
      : []),
    transactions || theme.declaration.length
      ? `import {\n  ConnectWallet,\n${transactions ? "  openConnectWallet,\n  useWalletTransactions,\n" : ""}${theme.declaration.length ? "  type ConnectWalletTheme,\n" : ""}} from "@/components/ui/connect-wallet";`
      : 'import { ConnectWallet } from "@/components/ui/connect-wallet";',
    'import { useSolanaWallet } from "@/components/ui/connect-wallet-solana";',
  ];
  const body: string[] = ['"use client";', "", ...imports, ""];
  if (theme.declaration.length) body.push(...theme.declaration, "");
  if (!signing && !transactions && !options.length && !hidden.length) {
    body.push(
      "export function WalletButton() {",
      "  return <ConnectWallet wallet={useSolanaWallet()} />;",
      "}",
    );
    return body.join("\n") + "\n";
  }
  if (signing) {
    body.push(
      "export function WalletButton() {",
      `  const { publicKey, signMessage${transactions ? ", signTransaction" : ""} } = useWallet();`,
      "  const address = publicKey?.toBase58();",
      "  const [signedAs, setSignedAs] = useState<string>();",
      "  const walletConnection = useSolanaWallet({",
      "    signedIn: Boolean(address) && signedAs === address,",
      "    signIn: async () => {",
      "      // Check this signature on your server before you trust it.",
      '      if (!signMessage) throw new Error("This wallet cannot sign messages.");',
      '      await signMessage(new TextEncoder().encode("Sign in to My App"));',
      "      setSignedAs(address);",
      "    },",
      "  });",
      "  const wallet = {",
      "    ...walletConnection,",
      ...hidden,
      "    disconnect: () => {",
      "      setSignedAs(undefined);",
      "      walletConnection.disconnect();",
      "    },",
      "  };",
    );
  } else {
    body.push("export function WalletButton() {");
    if (!transactions) body.push(...walletSource("useSolanaWallet", hidden));
  }
  if (!transactions && !options.length) {
    body.push("  return <ConnectWallet wallet={wallet} />;", "}");
    return body.join("\n") + "\n";
  }
  if (transactions) {
    if (!signing)
      body.push(
        "  const { connection } = useConnection();",
        "  const { publicKey, signTransaction } = useWallet();",
        ...walletSource("useSolanaWallet", hidden),
      );
    else body.push("  const { connection } = useConnection();");
    body.push(
      '  const connected = wallet.status === "connected";',
      "  const { transaction, activity, start } = useWalletTransactions<Sent>({",
      "    account: publicKey?.toBase58(),",
      "    watch: async ({ signature, ...block }) => {",
      "      const outcome = (err: unknown) =>",
      '        err ? "The network turned it down." : undefined;',
      "      try {",
      "        const { value } = await connection.confirmTransaction(",
      "          { signature, ...block },",
      '          "confirmed",',
      "        );",
      "        return outcome(value.err);",
      "      } catch (cause) {",
      "        if (!(cause instanceof TransactionExpiredBlockheightExceededError))",
      "          throw cause;",
      "        // No block can take it anymore, but an earlier one may have.",
      "        const { value } = await connection.getSignatureStatus(signature, {",
      "          searchTransactionHistory: true,",
      "        });",
      "        // Not final yet, so ask again.",
      '        if (value?.confirmationStatus === "processed") throw cause;',
      "        return value",
      "          ? outcome(value.err)",
      '          : "It expired before the network took it. Nothing was sent.";',
      "      }",
      "    },",
      "  });",
      "  const send = async (from: PublicKey): Promise<Sent> => {",
      "    if (!signTransaction)",
      '      throw new Error("This wallet cannot sign transactions.");',
      "    const latest = await connection.getLatestBlockhash();",
      "    const signed = await signTransaction(",
      "      new Transaction({ feePayer: from, ...latest }).add(",
      "        SystemProgram.transfer({",
      "          fromPubkey: from,",
      "          toPubkey: new PublicKey(to),",
      "          lamports: Math.round(amount * LAMPORTS_PER_SOL),",
      "        }),",
      "      ),",
      "    );",
      "    const signature = bs58.encode(signed.signature!);",
      "    try {",
      "      await connection.sendRawTransaction(signed.serialize());",
      "    } catch (cause) {",
      "      // The network refused it, so nothing was sent. After any other error, like a",
      "      // lost connection, it may have arrived: watch it instead of offering to send it twice.",
      "      if (cause instanceof SendTransactionError)",
      "        throw new Error(cause.transactionError.message);",
      "    }",
      "    return {",
      "      ...latest,",
      "      signature,",
      "      explorerUrl: `https://solscan.io/tx/${signature}`,",
      "    };",
      "  };",
    );
  }
  if (!transactions && options.length === 1 && theme.prop.length) {
    body.push("  return <ConnectWallet wallet={wallet} theme={theme} />;", "}");
    return body.join("\n") + "\n";
  }
  const props = [
    `${propIndent}wallet={wallet}`,
    ...(transactions
      ? [
          `${propIndent}transaction={transaction}`,
          `${propIndent}activity={activity}`,
        ]
      : []),
    ...options,
  ];
  body.push("", "  return (");
  if (transactions) {
    body.push(
      "    <>",
      "      <ConnectWallet",
      ...props,
      "      />",
      "      <button",
      '        type="button"',
      '        disabled={transaction?.status === "confirm"}',
      "        onClick={",
      "          connected && publicKey",
      "            ? () =>",
      "                start({",
      "                  title: `Send ${amount} SOL`,",
      "                  detail: `to ${to.slice(0, 6)}…${to.slice(-4)}`,",
      "                  send: () => send(publicKey),",
      "                })",
      "            : openConnectWallet",
      "        }",
      "      >",
      '        {connected ? `Send ${amount} SOL` : "Connect to send"}',
      "      </button>",
      "    </>",
    );
  } else body.push("    <ConnectWallet", ...props, "    />");
  body.push("  );", "}");
  const result = body.join("\n");
  return transactions
    ? result.replace(
        "export function WalletButton() {",
        "type Sent = BlockhashWithExpiryBlockHeight & {\n  signature: string;\n  explorerUrl: string;\n};\n\nexport function WalletButton({ to, amount }: { to: string; amount: number }) {",
      ) + "\n"
    : result + "\n";
};

const rainbowProviders = `"use client";

import "@rainbow-me/rainbowkit/styles.css";
import { getDefaultConfig, RainbowKitProvider } from "@rainbow-me/rainbowkit";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { type ReactNode } from "react";
import { WagmiProvider } from "wagmi";
import { base, mainnet } from "wagmi/chains";

const projectId = "YOUR_PROJECT_ID"; // Free at https://cloud.reown.com
const config = getDefaultConfig({
  appName: "My App",
  projectId,
  chains: [mainnet, base],
  ssr: true,
});
const queryClient = new QueryClient();

export function Providers({ children }: { children: ReactNode }) {
  return (
    <WagmiProvider config={config}>
      <QueryClientProvider client={queryClient}>
        <RainbowKitProvider>{children}</RainbowKitProvider>
      </QueryClientProvider>
    </WagmiProvider>
  );
}`;

const connectKitProviders = `"use client";

import { getDefaultConfig, ConnectKitProvider } from "connectkit";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { type ReactNode } from "react";
import { createConfig, http, WagmiProvider } from "wagmi";
import { base, mainnet } from "wagmi/chains";

const projectId = "YOUR_PROJECT_ID"; // Free at https://cloud.reown.com
const chains = [mainnet, base] as const;
const config = createConfig(
  getDefaultConfig({
    chains,
    transports: { [mainnet.id]: http(), [base.id]: http() },
    walletConnectProjectId: projectId,
    appName: "My App",
    ssr: true,
  }),
);
const queryClient = new QueryClient();

export function Providers({ children }: { children: ReactNode }) {
  return (
    <WagmiProvider config={config}>
      <QueryClientProvider client={queryClient}>
        <ConnectKitProvider>{children}</ConnectKitProvider>
      </QueryClientProvider>
    </WagmiProvider>
  );
}`;

const reownProviders = `"use client";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { type ReactNode } from "react";
import { type AppKitNetwork, base, mainnet } from "@reown/appkit/networks";
import { WagmiAdapter } from "@reown/appkit-adapter-wagmi";
import { createAppKit } from "@reown/appkit/react";
import { WagmiProvider } from "wagmi";

const projectId = "YOUR_PROJECT_ID"; // Free at https://cloud.reown.com
const networks: [AppKitNetwork, ...AppKitNetwork[]] = [mainnet, base];
const adapter = new WagmiAdapter({ networks, projectId, ssr: true });
createAppKit({ adapters: [adapter], networks, projectId });
const queryClient = new QueryClient();

export function Providers({ children }: { children: ReactNode }) {
  return (
    <WagmiProvider config={adapter.wagmiConfig}>
      <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
    </WagmiProvider>
  );
}`;

const solanaProviders = `"use client";

import {
  ConnectionProvider,
  WalletProvider,
} from "@solana/wallet-adapter-react";
import { clusterApiUrl } from "@solana/web3.js";
import { type ReactNode } from "react";

const endpoint = clusterApiUrl("mainnet-beta"); // Use your own RPC address here before you launch.
const wallets: [] = []; // installed wallets show up by themselves

export function Providers({ children }: { children: ReactNode }) {
  return (
    <ConnectionProvider endpoint={endpoint}>
      <WalletProvider wallets={wallets} autoConnect>
        {children}
      </WalletProvider>
    </ConnectionProvider>
  );
}`;

const PROVIDERS: Record<KitProvider, string> = {
  rainbowkit: rainbowProviders,
  connectkit: connectKitProviders,
  reown: reownProviders,
  solana: solanaProviders,
};

export function kitCode(settings: KitSettings) {
  return {
    install: `${INSTALL[settings.provider]}${settings.provider === "solana" && settings.transactions ? "\nnpm install bs58" : ""}`,
    setup: SETUP[settings.provider],
    button:
      settings.provider === "solana"
        ? solanaButton(settings)
        : wagmiButton(settings),
    providers: `${PROVIDERS[settings.provider]}\n`,
  };
}
