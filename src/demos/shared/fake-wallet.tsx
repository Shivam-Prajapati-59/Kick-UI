"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { logoOf } from "@registry/new-york/components/connect-wallet/connect-wallet-apps";
import { toNetwork } from "@registry/new-york/components/connect-wallet/connect-wallet-networks";
import {
  openConnectWallet,
  useWalletTransactions,
  type WalletConnection,
  type WalletOption,
} from "@registry/new-york/components/connect-wallet/connect-wallet";

const WALLETS: WalletOption[] = [
  {
    id: "metamask",
    name: "MetaMask",
    icon: logoOf("MetaMask"),
    installed: true,
  },
  {
    id: "phantom",
    name: "Phantom",
    icon: logoOf("Phantom"),
    installed: true,
  },
  {
    id: "coinbase",
    name: "Coinbase Wallet",
    icon: logoOf("Coinbase Wallet"),
    installUrl: "https://www.coinbase.com/wallet",
  },
  {
    id: "solflare",
    name: "Solflare",
    icon: logoOf("Solflare"),
    installUrl: "https://solflare.com",
  },
];

const SOLANA_WALLETS: WalletOption[] = [
  {
    id: "phantom",
    name: "Phantom",
    icon: logoOf("Phantom"),
    installed: true,
  },
  {
    id: "solflare",
    name: "Solflare",
    icon: logoOf("Solflare"),
    installed: true,
  },
  {
    id: "coinbase",
    name: "Coinbase Wallet",
    icon: logoOf("Coinbase Wallet"),
    installUrl: "https://www.coinbase.com/wallet",
  },
];

const NETWORKS = [
  { id: 8453, name: "Base" },
  { id: 42161, name: "Arbitrum One" },
  { id: 10, name: "OP Mainnet" },
  { id: 137, name: "Polygon" },
].map(toNetwork);

const ADDRESS = "0x4a7c2E9d1B6f8035AeC41d7b9E2f6A0c8D3b5F17";
const SOLANA_ADDRESS = "7YttLkHDoNj9wyDur5tg6TzG3q7G9tU8c4H6d9Q2p1Zx";
// Generated illustration, not a real person.
const AVATAR = `data:image/svg+xml,${encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><defs><radialGradient id="g" cx="30%" cy="30%" r="75%"><stop stop-color="#f9a8d4"/><stop offset="1" stop-color="#f59e0b"/></radialGradient></defs><circle cx="32" cy="32" r="32" fill="url(#g)"/></svg>',
)}`;
const GOOGLE_ICON = `data:image/svg+xml,${encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24"><path fill="#4285F4" d="M23.5 12.27c0-.85-.08-1.67-.22-2.45H12v4.64h6.46a5.52 5.52 0 0 1-2.4 3.62v3h3.88c2.27-2.09 3.56-5.17 3.56-8.81z"/><path fill="#34A853" d="M12 24c3.24 0 5.96-1.07 7.94-2.91l-3.88-3c-1.07.72-2.45 1.15-4.06 1.15-3.12 0-5.77-2.11-6.71-4.95H1.28v3.1A12 12 0 0 0 12 24z"/><path fill="#FBBC05" d="M5.29 14.29a7.2 7.2 0 0 1 0-4.58v-3.1H1.28a12 12 0 0 0 0 10.78l4.01-3.1z"/><path fill="#EA4335" d="M12 4.77c1.76 0 3.34.61 4.59 1.8l3.44-3.44A11.96 11.96 0 0 0 12 0 12 12 0 0 0 1.28 6.61l4.01 3.1C6.23 6.88 8.88 4.77 12 4.77z"/></svg>',
)}`;
const QR_URI =
  "wc:7f6e504bfad60b485450578e05678ed3e8e8c4751d3c6160be17160d63ec90f9@2?relay-protocol=irn&symKey=587d5484ce2a2a6ee3ba1962fdd7e8588e06200c46823bd18fbd67def96ad303";

// Fake timers that can be cancelled and clear themselves on unmount.
export function useTimers() {
  const timers = useRef(new Set<number>());
  useEffect(
    () => () => {
      timers.current.forEach((id) => window.clearTimeout(id));
      timers.current.clear();
    },
    [],
  );
  const cancel = useCallback(() => {
    timers.current.forEach((id) => window.clearTimeout(id));
    timers.current.clear();
  }, []);
  const after = useCallback((ms: number, run: () => void) => {
    const id = window.setTimeout(() => {
      timers.current.delete(id);
      run();
    }, ms);
    timers.current.add(id);
  }, []);
  return [after, cancel] as const;
}

/** A pretend provider with the same shape a real connector returns. */
export function useFakeWallet({
  chain = "evm",
  signature = false,
  socialConnect = false,
  start = "disconnected",
}: {
  chain?: "evm" | "solana";
  signature?: boolean;
  /** Social login finishes without a wallet signature. */
  socialConnect?: boolean;
  /** The state it begins in, to show one screen on its own. */
  start?: WalletConnection["status"];
} = {}): WalletConnection {
  const solana = chain === "solana";
  const list = solana ? SOLANA_WALLETS : WALLETS;
  // What a finished connection is called until the wallet has signed.
  const linked = signature ? "needs-signature" : "connected";
  const [after, cancel] = useTimers();
  const [status, setStatus] = useState(start);
  const first = start === "disconnected" ? undefined : list[0];
  const linkedFirst =
    start === linked || start === "connected" ? first : undefined;
  const [wallet, setWallet] = useState(first);
  const [home, setHome] = useState(linkedFirst);
  const [homeStatus, setHomeStatus] = useState<WalletConnection["status"]>(
    start === "connected" ? "connected" : linked,
  );
  const [networkId, setNetworkId] = useState(
    linkedFirst && !solana ? NETWORKS[0].id : undefined,
  );
  const [uri, setUri] = useState<string>();
  const [step, setStep] =
    useState<NonNullable<WalletConnection["email"]>["step"]>("idle");
  const [mailError, setMailError] = useState<string>();
  const emailName = useRef("you@example.com");

  const connected = (next: WalletOption, needsSignature = signature) => {
    setWallet(next);
    setHome(next);
    setHomeStatus(needsSignature ? "needs-signature" : "connected");
    if (!solana) setNetworkId((now) => now ?? NETWORKS[0].id);
    setStatus(needsSignature ? "needs-signature" : "connected");
  };

  const reset = () => {
    cancel();
    setStatus(home ? homeStatus : "disconnected");
    setWallet(home);
    setUri(undefined);
    setStep("idle");
    setMailError(undefined);
  };

  const network = NETWORKS.find(({ id }) => id === networkId);
  // Signing in is still a connection, so the wallet shows its details.
  const live =
    status === "connected" ||
    status === "needs-signature" ||
    status === "signing";

  return {
    status,
    wallets: list,
    wallet,
    address: solana ? SOLANA_ADDRESS : ADDRESS,
    displayName: live && !solana ? "maya.eth" : undefined,
    avatar: live && !solana ? AVATAR : undefined,
    balance: live ? (solana ? "18.42 SOL" : "1.284 ETH") : undefined,
    network: solana ? "Solana" : (network?.name ?? "Base"),
    networkName: solana ? "Solana" : "Base",
    networks: solana ? undefined : NETWORKS,
    networkId: solana ? undefined : networkId,
    canSwitchWallet: true,
    explorerUrl: solana
      ? `https://solscan.io/account/${SOLANA_ADDRESS}`
      : `https://basescan.org/address/${ADDRESS}`,
    newWalletUrl: solana
      ? "https://solana.com/wallets"
      : "https://ethereum.org/wallets/find-wallet/",
    error: mailError ? { message: mailError } : undefined,
    connect: (id) => {
      const next = list.find((item) => item.id === id);
      if (!next) return;
      setMailError(undefined);
      setStep("idle");
      setWallet(next);
      setStatus("connecting");
      after(1600, () => connected(next));
    },
    disconnect: () => {
      cancel();
      setStatus("disconnected");
      setWallet(undefined);
      setHome(undefined);
      setHomeStatus("disconnected");
      setNetworkId(undefined);
      setUri(undefined);
      setStep("idle");
      setMailError(undefined);
    },
    reset,
    sign: signature
      ? () => {
          setStatus("signing");
          after(1400, () => setStatus("connected"));
        }
      : undefined,
    switchNetwork: solana
      ? undefined
      : (id = String(NETWORKS[0].id)) =>
          new Promise<void>((resolve) => {
            after(1000, () => {
              setNetworkId(id);
              // Switching network does not sign in.
              setStatus((now) =>
                now === "needs-signature" ? now : "connected",
              );
              resolve();
            });
          }),
    qr: {
      uri,
      start: () => {
        setStatus("connecting");
        after(500, () => {
          setUri(QR_URI);
          after(3500, () => connected(solana ? SOLANA_WALLETS[0] : WALLETS[2]));
        });
      },
    },
    email: {
      step,
      error: mailError,
      address: wallet?.name,
      send: (address) => {
        emailName.current = address || "you@example.com";
        setMailError(undefined);
        setStep("sending");
        setWallet({ id: "email", name: emailName.current });
        after(900, () => setStep("code"));
      },
      verify: (code) => {
        setMailError(undefined);
        setStep("checking");
        after(900, () => {
          if (code === "000000") {
            setStep("code");
            setMailError("That code didn’t work. Try again.");
            return;
          }
          setStep("idle");
          connected(
            { id: "email", name: emailName.current },
            signature && !socialConnect,
          );
        });
      },
    },
    logins: [
      {
        id: "google",
        label: "Google",
        icon: GOOGLE_ICON,
        onSelect: () => {
          const next = { id: "google", name: "Google", icon: GOOGLE_ICON };
          setWallet(next);
          setStatus("connecting");
          after(1600, () => connected(next, signature && !socialConnect));
        },
      },
    ],
  };
}

/** A pretend send for each chain, shared by the demo and the Wallet Kit. */
export const FAKE_SENDS = {
  evm: {
    title: "Send 0.05 ETH",
    detail: "to leo.eth",
    hash: "0x4a7c2E9d1B6f8035AeC41d7b9E2f6A0c8D3b5F175c1e9b2d4860af37c1d95e20b",
    explorerUrl: "https://basescan.org",
  },
  solana: {
    title: "Send 0.5 SOL",
    detail: "to leo.sol",
    hash: "4Yd7mN2qVb8KxR3pLw9TzHc1Fs6JgE5aUo0iBnMvQe7WtXy2Rk8PdZh3CjSf6GlAuNb1Ym9Vr4Dq2Lt5Hw8Kp3",
    explorerUrl: "https://solscan.io",
  },
};

/** Sends a pretend transaction and tracks it for ConnectWallet. */
export function useFakeSend(
  wallet: WalletConnection,
  { title, detail, hash, explorerUrl }: (typeof FAKE_SENDS)["evm"],
) {
  const [after] = useTimers();
  const wait = useCallback(
    (ms: number) => new Promise<void>((resolve) => after(ms, resolve)),
    [after],
  );
  const { transaction, activity, start } = useWalletTransactions<{
    hash: string;
    explorerUrl: string;
  }>({
    account: wallet.status === "connected" ? wallet.address : undefined,
    watch: async () => {
      await wait(4200);
      return undefined;
    },
  });
  const busy =
    wallet.status === "connected" &&
    (transaction?.status === "confirm" || transaction?.status === "pending");

  return {
    transaction,
    activity,
    busy,
    title,
    send: () =>
      start({
        title,
        detail,
        send: async () => {
          await wait(1500);
          return { hash, explorerUrl };
        },
      }),
  };
}

/** Sends once connected, otherwise opens the Connect Wallet pop-up. */
export function FakeSendButton({
  wallet,
  title,
  busy,
  onSend,
}: {
  wallet: WalletConnection;
  title: string;
  busy: boolean;
  onSend: () => void;
}) {
  const connected = wallet.status === "connected";
  return (
    <button
      type="button"
      disabled={busy}
      onClick={connected ? onSend : openConnectWallet}
      className="border-border h-11 rounded-[15px] border px-4 text-[15px] font-medium transition-[scale,opacity] duration-150 active:scale-[0.97] disabled:opacity-50"
    >
      {connected ? title : "Connect to send"}
    </button>
  );
}
