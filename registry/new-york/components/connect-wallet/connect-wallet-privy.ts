"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import {
  useCreateWallet,
  useLoginWithEmail,
  useLoginWithOAuth,
  useLoginWithSiwe,
  usePrivy,
  useWallets,
} from "@privy-io/react-auth";
import { createStore } from "mipd";
import {
  formatUnits,
  getAddress,
  isAddressEqual,
  stringToHex,
  type Address,
  type Chain,
} from "viem";
import type {
  WalletConnection,
  WalletEmail,
  WalletOption,
} from "./connect-wallet";
import { withPhoneApps } from "./connect-wallet-apps";
import { toNetwork } from "./connect-wallet-networks";
import { SOCIALS, WALLET_ICON } from "./connect-wallet-socials";

export type UsePrivyWalletOptions = {
  /** Networks your app supports. The first is the one to switch to. */
  chains: readonly [Chain, ...Chain[]];
  /** Login methods to offer. Turn on the same ones in the Privy dashboard. */
  logins?: ("email" | keyof typeof SOCIALS)[];
  /** Makes a Privy wallet for people who log in without one. */
  createWallet?: boolean;
};

type Pending = {
  step: "connecting" | "needs-signature" | "signing" | "error";
  wallet?: WalletOption;
  address?: Address;
  error?: WalletConnection["error"];
};

// Browser wallets introduce themselves here.
const extensions = createStore();
const NONE: ReturnType<typeof extensions.getProviders> = [];

function describe(cause: unknown): WalletConnection["error"] {
  // Privy wraps the wallet's own error in `cause`.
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
  return { message: (cause as Error | null)?.message };
}

/** Feeds ConnectWallet from the PrivyProvider already in your app. */
export function usePrivyWallet({
  chains,
  logins = [],
  createWallet = false,
}: UsePrivyWalletOptions): WalletConnection {
  const { ready, authenticated, user, login, logout } = usePrivy();
  const { wallets: connected } = useWallets();
  const { generateSiweMessage, loginWithSiwe } = useLoginWithSiwe();
  const { sendCode, loginWithCode } = useLoginWithEmail();
  const { createWallet: create } = useCreateWallet();
  const { initOAuth, loading: returning, state: social } = useLoginWithOAuth();
  const installed = useSyncExternalStore(
    extensions.subscribe,
    extensions.getProviders,
    () => NONE,
  );

  const [pending, setPending] = useState<Pending>();
  const [seenSocial, setSeenSocial] = useState<typeof social>();
  const [email, setEmail] = useState<Omit<WalletEmail, "send" | "verify">>({
    step: "idle",
  });
  const [walletFailure, setWalletFailure] = useState<{
    userId: string;
    error: WalletConnection["error"];
  }>();
  const [balance, setBalance] = useState<{ key: string; text: string }>();
  // Raised to ignore answers to a request the visitor walked away from.
  const attempt = useRef(0);
  const mail = useRef(0);
  // Who a wallet is being made for.
  const creating = useRef<string>(undefined);

  // One person can own several wallets: prefer one that works in this browser,
  // then the one used last.
  const owned = (user?.linkedAccounts ?? [])
    .flatMap((account) =>
      account.type === "wallet" && account.chainType === "ethereum"
        ? account
        : [],
    )
    .sort((a, b) => Number(b.latestVerifiedAt) - Number(a.latestVerifiedAt));
  const liveFor = (address: string) =>
    connected.find((wallet) =>
      isAddressEqual(wallet.address as Address, address as Address),
    );
  const account = owned.find(({ address }) => liveFor(address)) ?? owned[0];
  const live = account && liveFor(account.address);
  const chain = chains.find(({ id }) => live?.chainId === `eip155:${id}`);

  const missing = ready && authenticated && createWallet && !account;
  const userId = user?.id;
  const failed =
    missing && walletFailure?.userId === userId ? walletFailure : undefined;
  // Privy only makes wallets by itself after logins in its own pop-up.
  useEffect(() => {
    if (!missing || !userId) {
      creating.current = undefined;
      return;
    }
    if (failed || creating.current === userId) return;
    creating.current = userId;
    create().catch((cause) => {
      // They logged out while it was being made.
      if (creating.current !== userId) return;
      creating.current = undefined;
      setWalletFailure({ userId, error: describe(cause) });
    });
  }, [missing, userId, failed, create]);

  const balanceKey = `${live?.address}:${chain?.id}`;
  useEffect(() => {
    if (!live || !chain) return;
    let current = true;
    const { decimals, symbol } = chain.nativeCurrency;
    live
      .getEthereumProvider()
      .then((provider) =>
        provider.request({
          method: "eth_getBalance",
          params: [live.address, "latest"],
        }),
      )
      .then((wei) => {
        const amount = Number(formatUnits(BigInt(wei as string), decimals));
        if (current)
          setBalance({
            key: `${live.address}:${chain.id}`,
            text: `${amount.toLocaleString("en-US", { maximumFractionDigits: 4 })} ${symbol}`,
          });
      })
      // The details simply leave the balance out.
      .catch(() => {});
    return () => {
      current = false;
    };
  }, [live, chain]);

  /** Runs one wallet request and drops the answer if the visitor moved on. */
  async function ask(
    waiting: Pending,
    run: (stillHere: () => boolean) => Promise<Pending | undefined>,
  ) {
    const id = ++attempt.current;
    const stillHere = () => id === attempt.current;
    setPending(waiting);
    try {
      const next = await run(stillHere);
      if (stillHere()) setPending(next);
    } catch (cause) {
      if (stillHere())
        setPending({ ...waiting, step: "error", error: describe(cause) });
    }
  }

  /** Shows an email step. Its answer counts only if nothing newer started. */
  function startMail(step: typeof email) {
    const id = ++mail.current;
    setEmail(step);
    return (next: typeof email) => {
      if (id === mail.current) setEmail(next);
    };
  }

  const wallets = installed.map(({ info }) => ({
    id: info.uuid,
    name: info.name,
    icon: info.icon,
    installed: true,
  }));
  const providerOf = (id?: string) =>
    installed.find(({ info }) => info.uuid === id)?.provider;

  function reset() {
    attempt.current += 1;
    mail.current += 1;
    setPending(undefined);
    setSeenSocial(social);
    setEmail({ step: "idle" });
  }

  function leave() {
    reset();
    if (authenticated)
      void logout()
        .then(() => setWalletFailure(undefined))
        .catch(() => {});
  }

  const socialError =
    social.status === "error" && social !== seenSocial
      ? describe(social.error)
      : undefined;
  let status: WalletConnection["status"] = "disconnected";
  if (!ready) status = "checking";
  else if (pending) status = pending.step;
  else if (failed) status = "error";
  else if (missing) status = "connecting";
  else if (authenticated)
    status = live && !chain ? "wrong-network" : "connected";
  else if (returning) status = "connecting";
  else if (socialError) status = "error";

  const person =
    user?.email?.address ??
    user?.google?.email ??
    user?.apple?.email ??
    user?.twitter?.username ??
    user?.discord?.username ??
    user?.github?.username ??
    "Your account";
  // Privy's own wallets have no app or logo: name them after the person.
  const own = !account || account.walletClientType?.startsWith("privy");
  const active: WalletOption = own
    ? { id: "privy", name: person }
    : {
        id: account.address,
        name: live?.meta.name ?? account.walletClientType ?? "Wallet",
        icon:
          typeof live?.meta.icon === "string"
            ? live.meta.icon
            : installed.find(({ info }) => info.rdns === live?.meta.id)?.info
                .icon,
      };

  return {
    status,
    // With a wallet in the page we are already inside a wallet app.
    wallets:
      ready && !("ethereum" in window)
        ? withPhoneApps(wallets, ["metamask", "coinbase", "phantom"])
        : wallets,
    wallet: pending?.wallet ?? (authenticated ? active : undefined),
    address: account?.address ?? pending?.address,
    balance: balance?.key === balanceKey ? balance.text : undefined,
    network: chain?.name,
    networkName: chains[0].name,
    explorerUrl:
      account &&
      chain?.blockExplorers &&
      `${chain.blockExplorers.default.url}/address/${account.address}`,
    newWalletUrl: "https://ethereum.org/wallets/find-wallet/",
    error: pending?.error ?? failed?.error ?? socialError,
    connect: (id) => {
      const wallet = wallets.find((wallet) => wallet.id === id);
      const provider = providerOf(id);
      // Privy only lets people in once they sign, so that comes next.
      if (wallet && provider)
        void ask({ step: "connecting", wallet }, async (stillHere) => {
          // A wallet that remembers this site connects without asking, so ask
          // for the account first. Wallets that can't do that go straight on.
          await provider
            .request({
              method: "wallet_requestPermissions",
              params: [{ eth_accounts: {} }],
            })
            .catch((cause: { code?: number }) => {
              if (cause.code === 4001 || cause.code === -32002) throw cause;
            });
          if (!stillHere()) return undefined;
          const [address] = await provider.request({
            method: "eth_requestAccounts",
          });
          return { step: "needs-signature", wallet, address };
        });
      // Making the Privy wallet failed, and the visitor wants another go.
      else if (failed) setWalletFailure(undefined);
    },
    disconnect: leave,
    // Without the wallet your app needs, leaving means starting over.
    reset: failed ? leave : reset,
    sign: () => {
      const provider = providerOf(pending?.wallet?.id);
      const address = pending?.address;
      if (!provider || !address) return;
      void ask(
        { step: "signing", wallet: pending.wallet, address },
        async (stillHere) => {
          const message = await generateSiweMessage({
            address: getAddress(address),
            chainId: `eip155:${chains[0].id}`,
          });
          if (!stillHere()) return undefined;
          const signature = await provider.request({
            method: "personal_sign",
            params: [stringToHex(message), address],
          });
          if (stillHere())
            await loginWithSiwe({
              message,
              signature,
              walletClientType: pending.wallet?.name
                .toLowerCase()
                .replaceAll(" ", "_"),
              connectorType: "injected",
            });
          return undefined;
        },
      );
    },
    networks: chains.map(toNetwork),
    networkId: chain && String(chain.id),
    switchNetwork:
      live && ((id = String(chains[0].id)) => live.switchChain(Number(id))),
    email: logins.includes("email")
      ? {
          ...email,
          send: (address) => {
            const settle = startMail({ step: "sending", address });
            sendCode({ email: address }).then(
              () => settle({ step: "code", address }),
              (cause) =>
                settle({ step: "idle", error: describe(cause)?.message }),
            );
          },
          verify: (code) => {
            const settle = startMail({
              step: "checking",
              address: email.address,
            });
            loginWithCode({ code }).then(
              () => settle({ step: "idle" }),
              () =>
                settle({
                  step: "code",
                  address: email.address,
                  error: "That code didn’t work. Try again.",
                }),
            );
          },
        }
      : undefined,
    logins: [
      ...logins.flatMap((id) =>
        id === "email"
          ? []
          : {
              id,
              ...SOCIALS[id],
              // A failure shows up in `social`.
              onSelect: () => void initOAuth({ provider: id }).catch(() => {}),
            },
      ),
      {
        id: "more",
        label: "Other wallets",
        icon: WALLET_ICON,
        mono: true,
        // Phone wallets are only available through Privy's own pop-up.
        onSelect: () => login({ loginMethods: ["wallet"] }),
      },
    ],
  };
}
