"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ComponentProps,
  type ReactNode,
} from "react";
import { ChevronDown, LoaderCircle, Wallet } from "lucide-react";
import { EmbeddedWalletModal } from "@registry/new-york/components/embedded-wallet/embedded-wallet-modal";
import type {
  AccountIdentity,
  FundOption,
  SendDraft,
  SendResult,
  WalletAccount,
  WalletNetwork,
} from "@registry/new-york/components/embedded-wallet/embedded-wallet";

const SOLANA: WalletNetwork = {
  id: "solana",
  name: "Solana",
  logo: "/assets/chains/solana.png",
  kind: "solana",
};

const BASE: WalletNetwork = {
  id: "base",
  name: "Base",
  logo: "/assets/chains/base.png",
  kind: "evm",
};

const BNB: WalletNetwork = {
  id: "bnb",
  name: "BNB",
  logo: "/assets/chains/bnb.png",
  kind: "evm",
};

const SOL_LOGO =
  "https://coin-images.coingecko.com/coins/images/4128/large/solana.png";
const USDC_LOGO =
  "https://coin-images.coingecko.com/coins/images/6319/large/USDC.png";
const ETH_LOGO =
  "https://coin-images.coingecko.com/coins/images/279/large/ethereum.png";
const BNB_LOGO =
  "https://coin-images.coingecko.com/coins/images/825/large/bnb-icon2_2x.png";

const fullIdentity: AccountIdentity = {
  label: "maya@kickui.xyz",
  method: "google",
  // Generated illustration, not a real person.
  avatarUrl:
    "https://api.dicebear.com/9.x/notionists/svg?seed=Maya&backgroundColor=c0aede",
};

const fullMainWallet: WalletAccount = {
  id: "maya-solana",
  network: SOLANA,
  address: "7xKqMp4vRt6yBc8dFg1hLnJk3mPq5sTu9wXy2zAb4Cd6",
  tokens: [
    {
      symbol: "SOL",
      name: "Solana",
      logo: SOL_LOGO,
      balance: 3.42358,
      usdValue: 198.71,
      price: 58.04,
      change24h: 1.19,
      network: SOLANA,
      native: true,
    },
    {
      symbol: "USDC",
      name: "USD Coin",
      logo: USDC_LOGO,
      balance: 22.0001,
      usdValue: 22.0,
      price: 1.0,
      change24h: 0,
      network: SOLANA,
    },
  ],
};

const fullEmbeddedWallets: WalletAccount[] = [
  {
    id: "maya-base",
    network: BASE,
    address: "0x8fd2a1c94b7e3f6a0d5c8b2e7f1a4c9d3b6e12b1",
    tokens: [
      {
        symbol: "USDC",
        name: "USD Coin",
        logo: USDC_LOGO,
        balance: 10,
        usdValue: 10,
        price: 1.0,
        change24h: 0,
        network: BASE,
      },
      {
        symbol: "ETH",
        name: "Ethereum",
        logo: ETH_LOGO,
        balance: 0.00077,
        usdValue: 2.4,
        price: 3120,
        change24h: 0.8,
        network: BASE,
        native: true,
      },
    ],
  },
  {
    id: "maya-bnb",
    network: BNB,
    address: "0x3c4d9e2f8a1b6c7d0e5f4a3b2c1d0e9f8a7b9a1f",
    tokens: [
      {
        symbol: "USDC",
        name: "USD Coin",
        logo: USDC_LOGO,
        balance: 0.71,
        usdValue: 0.71,
        price: 1.0,
        change24h: 0,
        network: BNB,
      },
      {
        symbol: "BNB",
        name: "BNB",
        logo: BNB_LOGO,
        balance: 0.004,
        usdValue: 2.5,
        price: 625,
        change24h: -0.6,
        network: BNB,
        native: true,
      },
    ],
  },
];

const fullFundOptions: FundOption[] = [
  {
    id: "usdc-base",
    token: { symbol: "USDC", logo: USDC_LOGO },
    network: BASE,
    address: fullEmbeddedWallets[0].address,
    fee: "0.74%",
    eta: "3 min",
    minimum: "27.88 USDC",
  },
  {
    id: "usdc-sol",
    token: { symbol: "USDC", logo: USDC_LOGO },
    network: SOLANA,
    address: fullMainWallet.address,
    fee: "0.50%",
    eta: "1 min",
    minimum: "5 USDC",
  },
  {
    id: "bnb-bnb",
    token: { symbol: "BNB", logo: BNB_LOGO },
    network: BNB,
    address: fullEmbeddedWallets[1].address,
    fee: "0.30%",
    eta: "2 min",
    minimum: "0.01 BNB",
  },
];

const newUserIdentity: AccountIdentity = {
  label: "lena@kickui.xyz",
  method: "email",
};

const newUserMainWallet: WalletAccount = {
  id: "lena-solana",
  network: SOLANA,
  address: "9pLmN3qRs5tU7vWx1yZa2bCd4eFg6hJk8mNpPqRs2tUv",
  tokens: [
    {
      symbol: "SOL",
      name: "Solana",
      logo: SOL_LOGO,
      balance: 0,
      usdValue: 0,
      price: 58.04,
      change24h: 0,
      network: SOLANA,
      native: true,
    },
  ],
};

const newUserFundOptions: FundOption[] = [
  {
    id: "usdc-sol",
    token: { symbol: "USDC", logo: USDC_LOGO },
    network: SOLANA,
    address: newUserMainWallet.address,
    fee: "0.50%",
    eta: "1 min",
    minimum: "5 USDC",
  },
];

function useFundStatus() {
  const [status, setStatus] = useState<"idle" | "watching" | "received">(
    "idle",
  );
  const timer = useRef<number | null>(null);

  useEffect(
    () => () => {
      if (timer.current !== null) window.clearTimeout(timer.current);
    },
    [],
  );

  const watch = useCallback(() => {
    setStatus("watching");
    if (timer.current !== null) window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => {
      setStatus("received");
      timer.current = null;
    }, 5000);
  }, []);

  return { status, watch };
}

function walletUsd(...wallets: WalletAccount[]) {
  return wallets
    .flatMap((wallet) => wallet.tokens)
    .reduce((sum, token) => sum + token.usdValue, 0)
    .toLocaleString("en-US", { style: "currency", currency: "USD" });
}

// A connected-account button, the usual way an app opens its wallet.
function AccountButton({
  identity,
  balance,
  ...props
}: ComponentProps<"button"> & {
  identity: AccountIdentity;
  balance: string;
}) {
  return (
    <button
      type="button"
      {...props}
      className="border-border/60 bg-card hover:bg-muted focus-visible:ring-ring flex h-11 items-center gap-2 rounded-full border pr-3 pl-1 text-sm font-medium transition-[transform,background-color] duration-150 ease-out focus-visible:ring-2 focus-visible:outline-none active:scale-[0.97]"
    >
      {identity.avatarUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={identity.avatarUrl}
          alt=""
          className="bg-muted size-9 rounded-full"
        />
      ) : (
        <span className="bg-muted grid size-9 place-items-center rounded-full">
          {identity.label.charAt(0).toUpperCase()}
        </span>
      )}
      <span className="tabular-nums">{balance}</span>
      <span className="sr-only">, open wallet for {identity.label}</span>
      <ChevronDown className="text-muted-foreground size-4" aria-hidden />
    </button>
  );
}

const EXPLORERS: Record<string, string> = {
  solana: "https://solscan.io",
  base: "https://basescan.org",
  bnb: "https://bscscan.com",
};

function wait(ms: number) {
  return new Promise<void>((resolve) => window.setTimeout(resolve, ms));
}

function applySend(wallet: WalletAccount, draft: SendDraft) {
  if (wallet.id !== draft.from.id) return wallet;
  const price =
    draft.token.price ??
    (draft.token.balance > 0 ? draft.token.usdValue / draft.token.balance : 0);
  const usd = draft.amount * price;
  return {
    ...wallet,
    tokens: wallet.tokens.map((token) =>
      token.symbol === draft.token.symbol
        ? {
            ...token,
            balance: Math.max(0, token.balance - draft.amount),
            usdValue: Math.max(0, token.usdValue - usd),
          }
        : token,
    ),
  };
}

// New wallets for the connected user: Base succeeds, BNB fails once so the
// demo can show the creating, failed and retry states.
const newUserEmbeddedWallets: WalletAccount[] = [
  {
    id: "lena-base",
    network: BASE,
    address: "0x5e1b7c3a9d2f4e6b8a0c1d3e5f7a9b2c4d6e8f0a",
    tokens: [
      {
        symbol: "ETH",
        name: "Ethereum",
        logo: ETH_LOGO,
        balance: 0,
        usdValue: 0,
        price: 3120,
        network: BASE,
        native: true,
      },
    ],
  },
  {
    id: "lena-bnb",
    network: BNB,
    address: "0x2a4c6e8f0b1d3f5a7c9e1b3d5f7a9c0e2b4d6f8a",
    tokens: [
      {
        symbol: "BNB",
        name: "BNB",
        logo: BNB_LOGO,
        balance: 0,
        usdValue: 0,
        price: 625,
        network: BNB,
        native: true,
      },
    ],
  },
];

// Runs callbacks later and cancels any still waiting when the demo unmounts.
function useLater() {
  const timers = useRef(new Set<number>());

  useEffect(() => {
    const pending = timers.current;
    return () => pending.forEach((id) => window.clearTimeout(id));
  }, []);

  return useCallback((ms: number, run: () => void) => {
    const id = window.setTimeout(() => {
      timers.current.delete(id);
      run();
    }, ms);
    timers.current.add(id);
  }, []);
}

function DemoItem({
  caption,
  children,
}: {
  caption: string;
  children: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center gap-2">
      {children}
      <p className="text-muted-foreground text-xs">{caption}</p>
    </div>
  );
}

const buttonClass =
  "border-border/60 bg-card hover:bg-muted focus-visible:ring-ring flex h-11 items-center gap-2 rounded-full border text-sm font-medium transition-[transform,background-color] duration-150 ease-out focus-visible:ring-2 focus-visible:outline-none active:scale-[0.97] disabled:pointer-events-none";

export default function EmbeddedWalletDemo() {
  const later = useLater();
  const [fullMain, setFullMain] = useState(fullMainWallet);
  const [fullEmbedded, setFullEmbedded] = useState(fullEmbeddedWallets);
  const [newUserMain, setNewUserMain] = useState(newUserMainWallet);
  const [newUserEmbedded, setNewUserEmbedded] = useState<WalletAccount[]>([]);
  const [connection, setConnection] = useState<
    "disconnected" | "connecting" | "connected"
  >("disconnected");
  const [newUserOpen, setNewUserOpen] = useState(false);
  const session = useRef(0);
  const fullSends = useRef(0);
  const newUserSends = useRef(0);
  const fullFund = useFundStatus();
  const newUserFund = useFundStatus();

  const fullOnSend = useCallback(async (draft: SendDraft) => {
    await wait(1500);
    fullSends.current += 1;
    if (fullSends.current % 2 === 0)
      throw new Error("The network is busy. Try again in a moment.");
    setFullMain((wallet) => applySend(wallet, draft));
    setFullEmbedded((wallets) =>
      wallets.map((wallet) => applySend(wallet, draft)),
    );
    return {
      explorerUrl: EXPLORERS[draft.from.network.id],
    } satisfies SendResult;
  }, []);

  const newUserOnSend = useCallback(async (draft: SendDraft) => {
    await wait(1500);
    newUserSends.current += 1;
    if (newUserSends.current % 2 === 0)
      throw new Error("The network is busy. Try again in a moment.");
    setNewUserMain((wallet) => applySend(wallet, draft));
    return {
      explorerUrl: EXPLORERS[draft.from.network.id],
    } satisfies SendResult;
  }, []);

  const estimateFee = useCallback(async () => {
    await wait(400);
    return "$0.002";
  }, []);

  function setWalletStatus(id: string, status: WalletAccount["status"]) {
    setNewUserEmbedded((wallets) =>
      wallets.map((wallet) =>
        wallet.id === id ? { ...wallet, status } : wallet,
      ),
    );
  }

  function connect() {
    setConnection("connecting");
    later(900, () => {
      setConnection("connected");
      setNewUserOpen(true);
    });
  }

  // Switching account signs the demo user out, back to Connect wallet.
  function disconnect() {
    session.current += 1;
    setNewUserOpen(false);
    setConnection("disconnected");
    setNewUserMain(newUserMainWallet);
    setNewUserEmbedded([]);
  }

  // Runs later only if the same user is still signed in.
  function laterInSession(ms: number, run: () => void) {
    const current = session.current;
    later(ms, () => {
      if (current === session.current) run();
    });
  }

  function createWallets() {
    setNewUserEmbedded(
      newUserEmbeddedWallets.map((wallet) => ({
        ...wallet,
        status: "creating",
      })),
    );
    laterInSession(1600, () => setWalletStatus("lena-base", "ready"));
    laterInSession(2200, () => {
      setWalletStatus("lena-bnb", "failed");
    });
  }

  function retryWallet(wallet: WalletAccount) {
    setWalletStatus(wallet.id, "creating");
    laterInSession(1500, () => setWalletStatus(wallet.id, "ready"));
  }

  const feeSponsor = <span className="font-medium">Kick UI</span>;

  return (
    <div className="flex w-full flex-col items-center gap-6 px-4">
      <div className="flex flex-wrap items-start justify-center gap-6">
        <DemoItem caption="Returning user, three chains">
          <EmbeddedWalletModal
            trigger={
              <AccountButton
                identity={fullIdentity}
                balance={walletUsd(fullMain, ...fullEmbedded)}
              />
            }
            identity={fullIdentity}
            mainWallet={fullMain}
            embeddedWallets={fullEmbedded}
            change24h={{ usd: 2.37, percent: 1.01 }}
            fundOptions={fullFundOptions}
            fundStatus={fullFund.status}
            onFundOptionChange={fullFund.watch}
            onSend={fullOnSend}
            estimateFee={estimateFee}
            feeSponsor={feeSponsor}
          />
        </DemoItem>

        <DemoItem
          caption={
            connection === "connected"
              ? "New user, create wallets"
              : "Connect, then create wallets"
          }
        >
          {connection === "connected" ? null : (
            <button
              type="button"
              onClick={connect}
              disabled={connection === "connecting"}
              className={`${buttonClass} px-4`}
            >
              {connection === "connecting" ? (
                <LoaderCircle
                  className="size-4 animate-spin motion-reduce:animate-none"
                  aria-hidden
                />
              ) : (
                <Wallet className="size-4" aria-hidden />
              )}
              {connection === "connecting"
                ? "Connecting\u2026"
                : "Connect wallet"}
            </button>
          )}
          <EmbeddedWalletModal
            open={newUserOpen}
            onOpenChange={setNewUserOpen}
            trigger={
              connection === "connected" ? (
                <AccountButton
                  identity={newUserIdentity}
                  balance={walletUsd(newUserMain, ...newUserEmbedded)}
                />
              ) : undefined
            }
            identity={newUserIdentity}
            mainWallet={newUserMain}
            embeddedWallets={newUserEmbedded}
            fundOptions={newUserFundOptions}
            fundStatus={newUserFund.status}
            onFundOptionChange={newUserFund.watch}
            onSend={newUserOnSend}
            estimateFee={estimateFee}
            feeSponsor={feeSponsor}
            onCreateEmbeddedWallets={createWallets}
            onRetryWallet={retryWallet}
            onSwitchAccount={disconnect}
          />
        </DemoItem>
      </div>
      <p className="text-muted-foreground text-center text-sm">
        Click a button to open the wallet. Addresses are demo data; don
        {"\u2019"}t send real funds to them.
      </p>
    </div>
  );
}
