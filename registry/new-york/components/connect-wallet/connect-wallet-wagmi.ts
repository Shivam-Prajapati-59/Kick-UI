"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { formatUnits } from "viem";
import { normalize } from "viem/ens";
import {
  useAccount,
  useBalance,
  useConfig,
  useConnectors,
  useEnsAvatar,
  useEnsName,
  type Config,
  type Connector,
} from "wagmi";
// Actions, not mutation hooks: their names are the same in wagmi 2 and 3.
import { connect, disconnect, switchChain } from "wagmi/actions";
import type { WalletConnection, WalletOption } from "./connect-wallet";
import { logoOf, withPhoneApps } from "./connect-wallet-apps";
import { toNetwork } from "./connect-wallet-networks";
import { recentWallet } from "./connect-wallet-recent";

export type UseWagmiWalletOptions = {
  /** Asks for the login signature and checks it on your server. */
  signIn?: () => Promise<unknown>;
  /** Whether your server already accepted a signature from this wallet. */
  signedIn?: boolean;
};

type Pending = {
  step: "connecting" | "signing" | "error";
  connector?: Connector;
  uri?: string;
  error?: WalletConnection["error"];
};

// RainbowKit keeps a wallet's real name and logo here instead of on the connector.
type RainbowKitDetails = {
  name: string;
  iconUrl: string | (() => Promise<string>);
  isWalletConnectModalConnector?: boolean;
};

const subscribe = () => () => {};

function detailsOf(connector: Connector) {
  return (connector as { rkDetails?: RainbowKitDetails }).rkDetails;
}

/** The browser extension behind a connector, if it is installed. */
function extensionOf(config: Config, connector: Connector) {
  const ids = [connector.id, connector.rdns ?? []].flat();
  return config._internal.mipd
    ?.getProviders()
    .find(({ info }) => ids.includes(info.rdns));
}

function describe(cause: unknown): WalletConnection["error"] {
  const { shortMessage, message } = (cause ?? {}) as Error & {
    shortMessage?: string;
  };
  // The wallet's own code can sit a few errors down.
  for (
    let error = cause as { code?: number; cause?: unknown } | undefined;
    error;
    error = error.cause as typeof error
  ) {
    if (error.code === 4001) return { rejected: true };
    if (error.code === -32002)
      return {
        message: "A request is already open. Answer it in your wallet first.",
      };
  }
  return { message: shortMessage ?? message };
}

/** Feeds ConnectWallet from the wagmi config already set up in your app. */
export function useWagmiWallet({
  signIn,
  signedIn = false,
}: UseWagmiWalletOptions = {}): WalletConnection {
  const config = useConfig();
  const connectors = useConnectors();
  const account = useAccount();
  const { address, chainId, chain } = account;
  const { data: balance } = useBalance({
    address,
    chainId,
    query: { enabled: Boolean(address && chain) },
  });
  // ENS lives on Ethereum mainnet, which an app may not have configured.
  const mainnet = config.chains.some(({ id }) => id === 1);
  const { data: name } = useEnsName({
    address,
    chainId: 1,
    query: {
      enabled: mainnet && Boolean(address),
      staleTime: 3_600_000,
      // Keeps the saved name while the lookup runs after a reload.
      placeholderData: () => {
        const saved = recentWallet();
        return saved?.address === address ? saved?.displayName : undefined;
      },
    },
  });
  let displayName: string | undefined;
  if (mainnet && name) {
    try {
      displayName = normalize(name);
    } catch {
      // An invalid name is no name.
    }
  }
  const { data: avatar } = useEnsAvatar({
    name: displayName,
    chainId: 1,
    query: { enabled: Boolean(displayName), staleTime: 3_600_000 },
  });
  // The server cannot know which wallets a visitor has.
  const mounted = useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  );

  const [pending, setPending] = useState<Pending>();
  const [icons, setIcons] = useState<Record<string, string>>({});
  // Raised to ignore answers to a request the visitor walked away from.
  const attempt = useRef(0);
  // The wallet picked last. Approving it still counts after closing the pop-up.
  const picked = useRef<Connector>(undefined);

  useEffect(() => {
    let current = true;
    for (const connector of connectors) {
      const icon = detailsOf(connector)?.iconUrl;
      if (typeof icon === "function")
        void icon().then((url) => {
          if (current) setIcons((now) => ({ ...now, [connector.uid]: url }));
        });
    }
    return () => {
      current = false;
    };
  }, [connectors]);

  function toOption(connector: Connector): WalletOption {
    const details = detailsOf(connector);
    const extension = extensionOf(config, connector);
    // The unnamed wallet of this browser. Inside a wallet app it is that app.
    const unnamed = connector.id === "injected";
    const name = details?.name ?? (unnamed ? "Browser wallet" : connector.name);
    const icon =
      connector.icon ??
      extension?.info.icon ??
      // ConnectKit's own MetaMask has no logo, the installed one does.
      config._internal.mipd
        ?.getProviders()
        .find(({ info }) => info.name === name)?.info.icon ??
      (typeof details?.iconUrl === "string"
        ? details.iconUrl
        : icons[connector.uid]);
    return {
      id: connector.uid,
      name,
      icon: icon?.trim() || logoOf(name),
      installed: unnamed || Boolean(extension),
    };
  }

  const wallets = mounted
    ? connectors
        .filter(
          ({ id, type }) =>
            // Phone wallets go through the QR code. The unnamed browser wallet
            // is only useful when no extension introduced itself.
            type !== "walletConnect" &&
            // Reown lists its own email login as a wallet.
            type !== "AUTH" &&
            // Safe only answers when the site is open inside the Safe app.
            (type !== "safe" || window.parent !== window) &&
            (id !== "injected" ||
              ("ethereum" in window &&
                !config._internal.mipd?.getProviders().length)),
        )
        .filter((connector, index, all) => {
          // Two connectors can point at the same extension.
          const extension = extensionOf(config, connector);
          return (
            !extension ||
            all.findIndex(
              (other) => extensionOf(config, other) === extension,
            ) === index
          );
        })
        .map(toOption)
        .sort((a, b) => Number(b.installed) - Number(a.installed))
        // ConnectKit adds its own MetaMask next to the installed one.
        .filter(
          ({ name }, index, all) =>
            all.findIndex((other) => other.name === name) === index,
        )
    : [];
  const phone = connectors.find(
    (connector) =>
      connector.type === "walletConnect" &&
      !detailsOf(connector)?.isWalletConnectModalConnector,
  );

  /** Runs one wallet request and drops the answer if the visitor moved on. */
  async function ask(waiting: Pending, run: () => Promise<unknown>) {
    const id = ++attempt.current;
    const { connector } = waiting;
    const onMessage = ({ type, data }: { type: string; data?: unknown }) => {
      if (type === "display_uri" && id === attempt.current)
        setPending({ ...waiting, uri: String(data) });
    };
    setPending(waiting);
    connector?.emitter.on("message", onMessage);
    try {
      await run();
      if (id === attempt.current) setPending(undefined);
    } catch (cause) {
      if (id === attempt.current)
        setPending({ step: "error", connector, error: describe(cause) });
    } finally {
      connector?.emitter.off("message", onMessage);
    }
  }

  function start(connector?: Connector) {
    if (!connector) return;
    const previous = account.connector;
    picked.current = connector;
    void ask({ step: "connecting", connector }, async () => {
      // Another phone goes through the connector that is already in use.
      if (previous?.uid === connector.uid)
        await disconnect(config, { connector });
      await connect(config, { connector });
      // Approved late, after someone picked another wallet.
      // wagmi's action would restore an old copy of the connections.
      if (picked.current !== connector) {
        await connector.disconnect();
        connector.emitter.emit("disconnect");
        return;
      }
      // wagmi keeps both, and would fall back to the old one on disconnect.
      if (previous && previous.uid !== connector.uid)
        await disconnect(config, { connector: previous }).catch(() =>
          // The old wallet refused, so tell wagmi to forget it anyway.
          previous.emitter.emit("disconnect"),
        );
      // Also clears "a request is already open" once that request is approved.
      reset();
    });
  }

  function reset() {
    attempt.current += 1;
    setPending(undefined);
  }

  let status: WalletConnection["status"] = "disconnected";
  if (!mounted) status = "checking";
  else if (pending) status = pending.step;
  else if (address)
    status = !chain
      ? "wrong-network"
      : signIn && !signedIn
        ? "needs-signature"
        : "connected";
  else if (account.status === "reconnecting") status = "checking";

  const active = pending?.connector ?? account.connector;
  return {
    status,
    // With a wallet in the page we are already inside a wallet app.
    wallets:
      mounted && !("ethereum" in window)
        ? withPhoneApps(wallets, ["metamask", "coinbase", "phantom"])
        : wallets,
    wallet: active && toOption(active),
    address,
    displayName,
    avatar: avatar ?? undefined,
    balance:
      balance &&
      `${Number(formatUnits(balance.value, balance.decimals)).toLocaleString("en-US", { maximumFractionDigits: 4 })} ${balance.symbol}`,
    network: chain?.name,
    networkName: config.chains[0].name,
    explorerUrl:
      chain?.blockExplorers &&
      `${chain.blockExplorers.default.url}/address/${address}`,
    newWalletUrl: "https://ethereum.org/wallets/find-wallet/",
    error: pending?.error,
    connect: (id) => start(connectors.find(({ uid }) => uid === id)),
    disconnect: () => {
      reset();
      picked.current = undefined;
      void disconnect(config).catch(() => {});
    },
    reset,
    sign: signIn && (() => void ask({ step: "signing" }, signIn)),
    networks: config.chains.map(toNetwork),
    networkId: chain && String(chain.id),
    switchNetwork: (id = String(config.chains[0].id)) =>
      switchChain(config, { chainId: Number(id) }),
    canSwitchWallet: true,
    qr: phone && { uri: pending?.uri, start: () => start(phone) },
  };
}
