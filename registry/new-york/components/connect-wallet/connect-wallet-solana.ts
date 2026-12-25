"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { WalletReadyState, type Adapter } from "@solana/wallet-adapter-base";
import { useConnection, useWallet } from "@solana/wallet-adapter-react";
import type { WalletConnection, WalletOption } from "./connect-wallet";
import { withPhoneApps } from "./connect-wallet-apps";

export type UseSolanaWalletOptions = {
  /** Asks for the login signature and checks it on your server. */
  signIn?: () => Promise<unknown>;
  /** Whether your server already accepted a signature from this wallet. */
  signedIn?: boolean;
};

type Pending = {
  step: "connecting" | "signing" | "error";
  adapter: Adapter;
  error?: WalletConnection["error"];
};

const subscribe = () => () => {};

function describe(cause: unknown): WalletConnection["error"] {
  // The adapter wraps the wallet's own error in `error`.
  for (
    let error = cause as { code?: number; error?: unknown } | undefined;
    error;
    error = error.error as typeof error
  )
    if (error.code === 4001) return { rejected: true };
  const { message } = (cause ?? {}) as Error;
  return /reject|denied|declin|cancel/i.test(message)
    ? { rejected: true }
    : { message };
}

/**
 * Resolves on the adapter's own event. Its `connect()` returns early when a
 * request is already open, for instance from the provider's `autoConnect`.
 */
function connectAdapter(adapter: Adapter) {
  return new Promise<void>((resolve, reject) => {
    const onConnect = () => settle(resolve);
    const onError = (cause: unknown) => settle(() => reject(cause));
    const settle = (done: () => void) => {
      adapter.off("connect", onConnect);
      adapter.off("error", onError);
      done();
    };
    if (adapter.connected) return resolve();
    adapter.on("connect", onConnect);
    adapter.on("error", onError);
    // The provider subscribes in an effect that runs after ours, and some
    // wallets answer at once. A microtask lets it hear that answer too.
    Promise.resolve()
      .then(() => (adapter.connected ? undefined : adapter.connect()))
      .catch(onError);
  });
}

function toOption({
  adapter,
  readyState,
}: {
  adapter: Adapter;
  readyState: WalletReadyState;
}): WalletOption {
  return {
    id: adapter.name,
    name: adapter.name,
    icon: adapter.icon,
    installed: readyState === WalletReadyState.Installed,
    installUrl:
      readyState === WalletReadyState.NotDetected ? adapter.url : undefined,
  };
}

function clusterOf(endpoint: string) {
  return /devnet|testnet/.exec(endpoint)?.[0];
}

/** Feeds ConnectWallet from the Solana WalletProvider already in your app. */
export function useSolanaWallet({
  signIn,
  signedIn = false,
}: UseSolanaWalletOptions = {}): WalletConnection {
  const { connection } = useConnection();
  const { wallets, wallet, publicKey, connecting, select, disconnect } =
    useWallet();
  // The server cannot know which wallets a visitor has.
  const mounted = useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  );

  const [pending, setPending] = useState<Pending>();
  const [wanted, setWanted] = useState<{ adapter: Adapter; id: number }>();
  const [balance, setBalance] = useState<{ key: string; text: string }>();
  // Raised to ignore answers to a request the visitor walked away from.
  const attempt = useRef(0);
  const started = useRef<typeof wanted>(undefined);
  // The wallet picked last, known before the provider has rendered it.
  const latest = useRef<typeof wanted>(undefined);

  // The provider only listens to a wallet once it is selected and rendered, so
  // connecting has to wait for that.
  useEffect(() => {
    if (!wanted || wallet?.adapter !== wanted.adapter) return;
    if (started.current === wanted) return;
    started.current = wanted;
    const { adapter, id } = wanted;
    connectAdapter(adapter).then(
      () => {
        if (id === attempt.current) setPending(undefined);
        // Approved late, after someone picked another wallet. Without one it
        // still counts, also when the pop-up is closed by now.
        else if (latest.current?.adapter !== adapter) void adapter.disconnect();
      },
      (cause) => {
        if (id === attempt.current)
          setPending({ step: "error", adapter, error: describe(cause) });
        else if (latest.current !== wanted) return;
        setWanted(undefined);
        select(null);
      },
    );
  }, [wanted, wallet, select]);

  const address = publicKey?.toBase58();
  const balanceKey = `${connection.rpcEndpoint}:${address}`;
  useEffect(() => {
    if (!publicKey) return;
    let current = true;
    connection
      .getBalance(publicKey)
      .then((lamports) => {
        if (current)
          setBalance({
            key: `${connection.rpcEndpoint}:${publicKey.toBase58()}`,
            text: `${(lamports / 1e9).toLocaleString("en-US", { maximumFractionDigits: 4 })} SOL`,
          });
      })
      // Many public servers refuse browsers. The balance is left out then.
      .catch(() => {});
    return () => {
      current = false;
    };
  }, [connection, publicKey]);

  function reset() {
    attempt.current += 1;
    setPending(undefined);
    // Letting go of the wallet now would undo an approval that is still open.
    if (pending?.step === "connecting") return;
    setWanted(undefined);
    if (!publicKey) select(null);
  }

  let status: WalletConnection["status"] = "disconnected";
  if (!mounted) status = "checking";
  else if (pending) status = pending.step;
  else if (address)
    status = signIn && !signedIn ? "needs-signature" : "connected";
  // The provider is reconnecting a returning visitor.
  else if (connecting && !wanted) status = "checking";

  const cluster = clusterOf(connection.rpcEndpoint);
  const active = pending
    ? wallets.find(({ adapter }) => adapter === pending.adapter)
    : address
      ? wallet
      : undefined;
  return {
    status,
    wallets: mounted
      ? withPhoneApps(
          wallets
            .map(toOption)
            .sort((a, b) => Number(b.installed) - Number(a.installed)),
          ["phantom", "solflare"],
        )
      : [],
    wallet: active ? toOption(active) : undefined,
    address,
    balance: balance?.key === balanceKey ? balance.text : undefined,
    network: cluster ? `Solana ${cluster}` : "Solana",
    explorerUrl:
      address &&
      `https://solscan.io/account/${address}${cluster ? `?cluster=${cluster}` : ""}`,
    newWalletUrl: "https://solana.com/solana-wallets",
    error: pending?.error,
    // The provider lets go of the old wallet before the new one says yes.
    canSwitchWallet: true,
    connect: (id) => {
      const adapter = wallets.find(
        ({ adapter }) => adapter.name === id,
      )?.adapter;
      if (!adapter) return;
      setPending({ step: "connecting", adapter });
      latest.current = { adapter, id: ++attempt.current };
      setWanted(latest.current);
      select(adapter.name);
    },
    disconnect: () => {
      reset();
      setWanted(undefined);
      latest.current = undefined;
      void disconnect().catch(() => {});
    },
    reset,
    sign:
      signIn &&
      (async () => {
        if (!wallet) return;
        const id = ++attempt.current;
        const { adapter } = wallet;
        setPending({ step: "signing", adapter });
        try {
          await signIn();
          if (id === attempt.current) setPending(undefined);
        } catch (cause) {
          if (id === attempt.current)
            setPending({ step: "error", adapter, error: describe(cause) });
        }
      }),
  };
}
