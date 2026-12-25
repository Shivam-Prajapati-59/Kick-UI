"use client";

import { useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { cn } from "@/lib/utils";
import {
  ConnectWallet,
  useWalletTransactions,
  type ConnectWalletTheme,
  type WalletConnection,
  type WalletOption,
  type WalletTransaction,
} from "@registry/new-york/components/connect-wallet/connect-wallet";
import { toNetwork } from "@registry/new-york/components/connect-wallet/connect-wallet-networks";
import { SOCIALS } from "./connect-wallet-socials";
import { TestTransactionButton } from "./test-transaction";
import coinbase from "./logos/coinbase.svg";
import metamask from "./logos/metamask.svg";
import phantom from "./logos/phantom.svg";
import rabby from "./logos/rabby.svg";

// Provider packages are heavy, so each loads only when it is picked.
const WagmiDemo = dynamic(
  () => import("./wagmi-demo").then((demo) => demo.WagmiDemo),
  { ssr: false },
);
const SolanaDemo = dynamic(
  () => import("./solana-demo").then((demo) => demo.SolanaDemo),
  { ssr: false },
);
const PrivyDemo = dynamic(
  () => import("./privy-demo").then((demo) => demo.PrivyDemo),
  { ssr: false },
);

// Needs a free Privy account. Put the app ID in .env.local to try it.
const PRIVY_ID = process.env.NEXT_PUBLIC_PRIVY_APP_ID;

const WALLETS: WalletOption[] = [
  { id: "metamask", name: "MetaMask", icon: metamask.src, installed: true },
  { id: "phantom", name: "Phantom", icon: phantom.src, installed: true },
  { id: "rabby", name: "Rabby", icon: rabby.src, installed: true },
  {
    id: "coinbase",
    name: "Coinbase Wallet",
    icon: coinbase.src,
    installUrl: "https://www.coinbase.com/wallet",
  },
];
/** What a wallet kit lists by default. The first letters stand in for logos. */
const MANY_WALLETS: WalletOption[] = [
  ...WALLETS,
  ...["Rainbow", "Trust Wallet", "Ledger", "Zerion", "OKX Wallet", "Safe"].map(
    (name) => ({ id: name, name, installUrl: "https://ethereum.org/wallets" }),
  ),
];
const ADDRESS = "0x7a3F5c1E9b2D4860aF37C1d95E20b8A4663f91cE";
const AVATAR = `data:image/svg+xml,${encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><defs><radialGradient id="g" cx="30%" cy="30%" r="75%"><stop stop-color="#f9a8d4"/><stop offset="1" stop-color="#f59e0b"/></radialGradient></defs><circle cx="32" cy="32" r="32" fill="url(#g)"/></svg>',
)}`;
const NETWORKS = [
  { id: 8453, name: "Base" },
  { id: 42161, name: "Arbitrum One" },
  { id: 10, name: "OP Mainnet" },
  { id: 137, name: "Polygon" },
].map(toNetwork);
const GOOGLE_WALLET = {
  id: "google",
  name: "Google",
  icon: SOCIALS.google.icon,
};

const OUTCOMES = {
  connect: "Connects",
  named: "Has a name",
  reject: "User cancels",
  fail: "Fails",
  sign: "Needs a signature",
  network: "Wrong network",
  stuck: "Can’t switch network",
  quiet: "Doesn’t answer",
  many: "Has many wallets",
} as const;
type Outcome = keyof typeof OUTCOMES;

/** A pretend provider with the same shape a real connector returns. */
function useFakeWallet(outcome: Outcome): WalletConnection {
  const [status, setStatus] =
    useState<WalletConnection["status"]>("disconnected");
  const [wallet, setWallet] = useState<WalletOption>();
  // The connected one. It stays when changing to another wallet fails.
  const [home, setHome] = useState<WalletOption>();
  const [networkId, setNetworkId] = useState<string>();
  const [uri, setUri] = useState<string>();
  const [step, setStep] =
    useState<NonNullable<WalletConnection["email"]>["step"]>("idle");
  const [mailError, setMailError] = useState<string>();
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const after = (ms: number, run: () => void) => {
    clearTimeout(timer.current);
    timer.current = setTimeout(run, ms);
  };
  useEffect(() => () => clearTimeout(timer.current), []);

  const reset = () => {
    clearTimeout(timer.current);
    setStatus(home ? "connected" : "disconnected");
    setWallet(home);
    setUri(undefined);
    setStep("idle");
    setMailError(undefined);
  };
  const connected = (next: WalletOption) => {
    setWallet(next);
    setHome(next);
    setNetworkId((now) => now ?? NETWORKS[0].id);
    setStatus("connected");
  };
  const finish = (next: WalletOption) => {
    if (outcome === "reject" || outcome === "fail") setStatus("error");
    else if (outcome === "sign") setStatus("needs-signature");
    else if (outcome === "network" || outcome === "stuck")
      setStatus("wrong-network");
    else connected(next);
  };

  return {
    status,
    wallets: outcome === "many" ? MANY_WALLETS : WALLETS,
    wallet,
    address: ADDRESS,
    displayName: outcome === "named" ? "maya.eth" : undefined,
    avatar: outcome === "named" ? AVATAR : undefined,
    balance: "1.284 ETH",
    network:
      NETWORKS.find(({ id }) => id === networkId)?.name ??
      (status === "wrong-network" ? "Ethereum" : "Base"),
    networks: NETWORKS,
    networkId,
    canSwitchWallet: true,
    networkName: "Base",
    explorerUrl: `https://basescan.org/address/${ADDRESS}`,
    error:
      outcome === "reject"
        ? { rejected: true }
        : { message: "The wallet didn’t answer. Check that it’s unlocked." },
    connect: (id) => {
      const next = WALLETS.find((item) => item.id === id)!;
      setWallet(next);
      setStatus("connecting");
      if (outcome === "quiet") return clearTimeout(timer.current);
      after(1900, () => finish(next));
    },
    disconnect: () => {
      reset();
      setStatus("disconnected");
      setWallet(undefined);
      setHome(undefined);
      setNetworkId(undefined);
    },
    reset,
    sign: () => {
      setStatus("signing");
      after(2100, () => wallet && connected(wallet));
    },
    switchNetwork: (id = NETWORKS[0].id) =>
      new Promise<void>((resolve, reject) => {
        after(1100, () => {
          if (outcome === "stuck") return reject(new Error("Unsupported"));
          setNetworkId(id);
          setStatus("connected");
          resolve();
        });
      }),
    qr: {
      uri,
      start: () => {
        setStatus("connecting");
        after(500, () => {
          setUri(
            "wc:7f6e504bfad60b485450578e05678ed3e8e8c4751d3c6160be17160d63ec90f9@2?relay-protocol=irn&symKey=587d5484ce2a2a6ee3ba1962fdd7e8588e06200c46823bd18fbd67def96ad303",
          );
          after(3500, () => {
            setWallet(WALLETS[2]);
            finish(WALLETS[2]);
          });
        });
      },
    },
    newWalletUrl: "https://ethereum.org/wallets/find-wallet/",
    email: {
      step,
      error: mailError,
      address: wallet?.name,
      send: (address) => {
        setMailError(undefined);
        setStep("sending");
        setWallet({ id: "email", name: address });
        after(900, () => setStep("code"));
      },
      verify: (code) => {
        setMailError(undefined);
        setStep("checking");
        after(900, () => {
          setStep(code === "000000" ? "code" : "idle");
          if (code === "000000")
            setMailError("That code didn’t work. Try again.");
          else if (wallet) connected(wallet);
        });
      },
    },
    logins: [
      {
        id: "google",
        ...SOCIALS.google,
        onSelect: () => {
          setWallet(GOOGLE_WALLET);
          setStatus("connecting");
          after(1200, () => connected(GOOGLE_WALLET));
        },
      },
    ],
  };
}

const RESULTS = {
  success: "Goes through",
  reject: "User cancels",
  fail: "Fails on the network",
  stuck: "Takes over a minute",
} as const;
type Result = keyof typeof RESULTS;

const ACTIONS = {
  send: "Sends ETH",
  swap: "Swaps a token",
} as const;
type Action = keyof typeof ACTIONS;

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** What an app does itself: send, and find out how it went. */
function useFakeTransaction(
  account: string | undefined,
  result: Result,
  swap: boolean,
) {
  const allowed = useRef(false);
  const { title, detail } = swap ? SWAPPING : SENDING;
  const { transaction, activity, start } = useWalletTransactions({
    account,
    watch: async (sent: { result: Result; explorerUrl: string }) => {
      await wait(sent.result === "stuck" ? 90_000 : 4200);
      if (sent.result === "fail") return "The network turned it down.";
    },
  });
  const send = () =>
    start({
      title,
      detail,
      allow: swap
        ? {
            token: "USDC",
            amount: "100",
            needed: async () => {
              await wait(500);
              return !allowed.current;
            },
            send: async () => {
              await wait(2200);
              allowed.current = true;
              return {
                result: "success" as const,
                explorerUrl: SENDING.explorerUrl,
              };
            },
          }
        : undefined,
      send: async () => {
        await wait(2200);
        if (result === "reject") throw new Error("User rejected the request.");
        if (swap) allowed.current = false;
        return { result, explorerUrl: SENDING.explorerUrl };
      },
    });
  return { transaction, activity, send, title };
}

const noop = () => {};
const SENDING = {
  title: "Send 0.05 ETH",
  detail: "to maya.eth",
  explorerUrl: "https://basescan.org",
  dismiss: noop,
};
const SWAPPING = {
  ...SENDING,
  title: "Swap 100 USDC",
  detail: "for 0.03 ETH",
};
const still = (
  status: WalletConnection["status"],
  extra?: Partial<WalletConnection>,
): WalletConnection => ({
  status,
  wallets: WALLETS,
  wallet: WALLETS[0],
  address: ADDRESS,
  balance: "1.284 ETH",
  networkName: "Base",
  connect: noop,
  disconnect: noop,
  reset: noop,
  ...extra,
});
const STATES: [string, WalletConnection, WalletTransaction?][] = [
  ["Checking", still("checking")],
  ["Not connected", still("disconnected")],
  ["Connecting", still("connecting")],
  ["Cancelled", still("error", { error: { rejected: true } })],
  ["Needs a signature", still("needs-signature")],
  ["Wrong network", still("wrong-network")],
  ["Connected", still("connected")],
  [
    "With a name",
    still("connected", { displayName: "maya.eth", avatar: AVATAR }),
  ],
  ["Sending", still("connected"), { ...SENDING, status: "pending" }],
];

type Preset = Omit<ConnectWalletTheme, "radius">;
const COLORS: Record<
  "sunrise" | "ocean" | "violet" | "mono",
  Preset | undefined
> = {
  sunrise: undefined,
  ocean: {
    glow: ["#8ec5ff", "#7dd3fc", "#a7f3d0"],
    primary: "#1d4ed8",
    accent: "#5eead4",
  },
  violet: {
    glow: ["#c4b5fd", "#f0abfc", "#a5b4fc"],
    primary: "#6d28d9",
    accent: "#d8b4fe",
  },
  mono: {
    glow: ["#d4d4d8", "#e4e4e7", "#f4f4f5"],
    accent: "#18181b",
  },
};
const CORNERS = { none: 0, small: 12, medium: 22, large: 32 } as const;
type Color = keyof typeof COLORS;
type Corner = keyof typeof CORNERS;

type Mode = "fake" | "wagmi" | "solana" | "privy";
type RealNeed = "connect" | "sign" | "network" | "allow" | "send";
const TEST_COINS = {
  wagmi: {
    network: "Sepolia",
    url: "https://cloud.google.com/application/web3/faucet/ethereum/sepolia",
  },
  solana: { network: "Solana devnet", url: "https://faucet.solana.com" },
};

function Pills<T extends string>({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: readonly (readonly [T, string])[];
  value: T;
  onChange: (value: T) => void;
}) {
  return (
    <div role="group" aria-label={label} className="flex flex-wrap gap-1.5">
      {options.map(([id, text]) => (
        <button
          key={id}
          type="button"
          aria-pressed={value === id}
          onClick={() => onChange(id)}
          className={cn(
            "text-muted-foreground border-border h-8 rounded-full border px-3 text-[13px] font-medium transition-colors",
            value === id && "bg-foreground text-background border-transparent",
          )}
        >
          {text}
        </button>
      ))}
    </div>
  );
}

export function ConnectWalletDemo() {
  const [mode, setMode] = useState<Mode>("fake");
  const [outcome, setOutcome] = useState<Outcome>("connect");
  const [need, setNeed] = useState<RealNeed>("connect");
  const [result, setResult] = useState<Result>("success");
  const [action, setAction] = useState<Action>("send");
  const [color, setColor] = useState<Color>("sunrise");
  const [corner, setCorner] = useState<Corner>("large");
  const fake = useFakeWallet(outcome);
  const { transaction, activity, send, title } = useFakeTransaction(
    fake.status === "connected" ? fake.address : undefined,
    result,
    action === "swap",
  );
  const preset = COLORS[color];
  const theme =
    preset || corner !== "large"
      ? { ...preset, radius: CORNERS[corner] }
      : undefined;

  return (
    <div className="w-full max-w-4xl">
      <div className="mb-4 grid gap-2">
        <Pills
          label="Which wallets"
          options={
            [
              ["fake", "Fake wallet"],
              ["wagmi", "wagmi"],
              ["solana", "Solana"],
              ...(PRIVY_ID ? [["privy", "Privy"] as const] : []),
            ] as const
          }
          value={mode}
          onChange={(next) => {
            fake.disconnect();
            setMode(next);
          }}
        />
        {mode !== "fake" ? (
          <>
            {mode === "wagmi" || mode === "solana" ? (
              <Pills
                label="What the app needs"
                options={[
                  ["connect", "Just connect"],
                  ["sign", "Ask for a signature"],
                  ...(mode === "solana"
                    ? []
                    : ([
                        ["network", "Needs Base network"],
                        ["allow", "Allow a token first"],
                      ] as const)),
                  ["send", "Send a test transaction"],
                ]}
                value={need}
                onChange={(next) => {
                  fake.disconnect();
                  setNeed(next);
                }}
              />
            ) : null}
            {need === "send" && (mode === "wagmi" || mode === "solana") ? (
              <p className="text-muted-foreground text-[13px]">
                Sends to yourself on {TEST_COINS[mode].network}, a test network
                where coins have no value. The fee needs a few{" "}
                <a
                  href={TEST_COINS[mode].url}
                  target="_blank"
                  rel="noreferrer"
                  className="text-foreground underline underline-offset-4"
                >
                  free test coins
                </a>
                .
              </p>
            ) : mode === "wagmi" && need === "allow" ? (
              <p className="text-muted-foreground text-[13px]">
                Allows 1 test USDC and takes it back on Sepolia, a test network
                where coins have no value. You need no USDC, only a few{" "}
                <a
                  href={TEST_COINS.wagmi.url}
                  target="_blank"
                  rel="noreferrer"
                  className="text-foreground underline underline-offset-4"
                >
                  free test coins
                </a>{" "}
                for the fee.
              </p>
            ) : (
              <p className="text-muted-foreground text-[13px]">
                Uses your real extensions to connect, sign a test message or
                switch network. It sends no transaction.
              </p>
            )}
          </>
        ) : (
          <>
            <Pills
              label="What the wallet does"
              options={Object.entries(OUTCOMES) as [Outcome, string][]}
              value={outcome}
              onChange={(next) => {
                fake.disconnect();
                setOutcome(next);
              }}
            />
            <Pills
              label="What the transaction does"
              options={Object.entries(RESULTS) as [Result, string][]}
              value={result}
              onChange={setResult}
            />
            <Pills
              label="What the app does"
              options={Object.entries(ACTIONS) as [Action, string][]}
              value={action}
              onChange={setAction}
            />
            <Pills
              label="Colors"
              options={
                [
                  ["sunrise", "Sunrise"],
                  ["ocean", "Ocean"],
                  ["violet", "Violet"],
                  ["mono", "Mono"],
                ] as const
              }
              value={color}
              onChange={setColor}
            />
            <Pills
              label="Corners"
              options={
                [
                  ["none", "None 0"],
                  ["small", "Small 12"],
                  ["medium", "Medium 22"],
                  ["large", "Large 32"],
                ] as const
              }
              value={corner}
              onChange={setCorner}
            />
          </>
        )}
      </div>

      <div
        data-demo
        className="flex h-44 flex-wrap content-center items-center justify-center gap-3"
      >
        {mode === "wagmi" ? (
          <WagmiDemo key={need} need={need} />
        ) : mode === "solana" ? (
          <SolanaDemo
            key={need}
            need={need === "network" || need === "allow" ? "connect" : need}
          />
        ) : mode === "privy" && PRIVY_ID ? (
          <PrivyDemo appId={PRIVY_ID} />
        ) : (
          <>
            <ConnectWallet
              wallet={fake}
              transaction={transaction}
              activity={activity}
              theme={theme}
              terms={
                <>
                  By connecting you agree to the <a href="#terms">Terms</a> and{" "}
                  <a href="#privacy">Privacy Policy</a>.
                </>
              }
            />
            <TestTransactionButton
              status={fake.status}
              transaction={transaction}
              title={title}
              onClick={send}
            />
          </>
        )}
      </div>

      <h2 className="mt-4 mb-4 text-sm font-semibold">Every button state</h2>
      <div className="grid grid-cols-2 gap-x-4 gap-y-6 md:grid-cols-4">
        {STATES.map(([name, state, transaction]) => (
          <div key={name}>
            <ConnectWallet
              wallet={state}
              transaction={transaction}
              theme={theme}
            />
            <p className="text-muted-foreground mt-2 text-[13px]">{name}</p>
          </div>
        ))}
      </div>
    </div>
  );
}
