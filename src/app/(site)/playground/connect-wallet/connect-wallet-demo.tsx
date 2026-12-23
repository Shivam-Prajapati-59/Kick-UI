"use client";

import { useEffect, useRef, useState } from "react";
import { Mail } from "lucide-react";
import { cn } from "@/lib/utils";
import {
  ConnectWallet,
  type WalletConnection,
  type WalletOption,
} from "./connect-wallet";
import coinbase from "./logos/coinbase.svg";
import metamask from "./logos/metamask.svg";
import phantom from "./logos/phantom.svg";
import rabby from "./logos/rabby.svg";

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
const ADDRESS = "0x7a3F5c1E9b2D4860aF37C1d95E20b8A4663f91cE";
const EMAIL_WALLET = { id: "email", name: "Email" };

const OUTCOMES = {
  connect: "Connects",
  reject: "User cancels",
  fail: "Fails",
  sign: "Needs a signature",
  network: "Wrong network",
  stuck: "Can’t switch network",
} as const;
type Outcome = keyof typeof OUTCOMES;

/** A pretend provider with the same shape a real connector returns. */
function useFakeWallet(outcome: Outcome): WalletConnection {
  const [status, setStatus] =
    useState<WalletConnection["status"]>("disconnected");
  const [wallet, setWallet] = useState<WalletOption>();
  const [uri, setUri] = useState<string>();
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const after = (ms: number, run: () => void) => {
    clearTimeout(timer.current);
    timer.current = setTimeout(run, ms);
  };
  useEffect(() => () => clearTimeout(timer.current), []);

  const reset = () => {
    clearTimeout(timer.current);
    setStatus("disconnected");
    setWallet(undefined);
    setUri(undefined);
  };
  const finish = () => {
    if (outcome === "reject" || outcome === "fail") setStatus("error");
    else if (outcome === "sign") setStatus("needs-signature");
    else if (outcome === "network" || outcome === "stuck")
      setStatus("wrong-network");
    else setStatus("connected");
  };

  return {
    status,
    wallets: WALLETS,
    wallet,
    address: ADDRESS,
    balance: wallet?.id === "phantom" ? "42.18 SOL" : "1.284 ETH",
    networkName: "Base",
    explorerUrl: `https://basescan.org/address/${ADDRESS}`,
    error:
      outcome === "reject"
        ? { rejected: true }
        : { message: "The wallet didn’t answer. Check that it’s unlocked." },
    connect: (id) => {
      setWallet(WALLETS.find((item) => item.id === id));
      setStatus("connecting");
      after(1900, finish);
    },
    disconnect: reset,
    reset,
    sign: () => {
      setStatus("signing");
      after(1500, () => setStatus("connected"));
    },
    switchNetwork: () =>
      new Promise<void>((resolve, reject) => {
        after(1100, () => {
          if (outcome === "stuck") return reject(new Error("Unsupported"));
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
            finish();
          });
        });
      },
    },
    logins: [
      {
        id: "email",
        label: "Email or Google",
        icon: <Mail />,
        onSelect: () => {
          setWallet(EMAIL_WALLET);
          setStatus("connecting");
          after(1200, () => setStatus("connected"));
        },
      },
    ],
  };
}

const noop = () => {};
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
const STATES: [string, WalletConnection][] = [
  ["Checking", still("checking")],
  ["Not connected", still("disconnected")],
  ["Connecting", still("connecting")],
  ["Cancelled", still("error", { error: { rejected: true } })],
  ["Needs a signature", still("needs-signature")],
  ["Wrong network", still("wrong-network")],
  ["Connected", still("connected")],
];

export function ConnectWalletDemo() {
  const [outcome, setOutcome] = useState<Outcome>("connect");
  const wallet = useFakeWallet(outcome);

  return (
    <div className="w-full max-w-4xl">
      <div
        role="group"
        aria-label="What the wallet does"
        className="mb-4 flex flex-wrap gap-1.5"
      >
        {Object.entries(OUTCOMES).map(([id, text]) => (
          <button
            key={id}
            type="button"
            aria-pressed={outcome === id}
            onClick={() => {
              setOutcome(id as Outcome);
              wallet.disconnect();
            }}
            className={cn(
              "text-muted-foreground border-border h-8 rounded-full border px-3 text-[13px] font-medium transition-colors",
              outcome === id &&
                "bg-foreground text-background border-transparent",
            )}
          >
            {text}
          </button>
        ))}
      </div>

      <div className="border-border overflow-hidden rounded-2xl border">
        <div className="border-border flex h-16 items-center justify-between border-b px-4">
          <span className="font-semibold">Your app</span>
          <ConnectWallet wallet={wallet} />
        </div>
        <div aria-hidden="true" className="grid gap-3 p-6 pb-24">
          <span className="bg-muted h-6 w-1/2 rounded-md" />
          <span className="bg-muted h-3 w-3/4 rounded-md" />
          <span className="bg-muted h-3 w-2/3 rounded-md" />
        </div>
      </div>

      <h2 className="mt-10 mb-4 text-sm font-semibold">Every button state</h2>
      <div className="grid grid-cols-2 gap-x-4 gap-y-6 md:grid-cols-4">
        {STATES.map(([name, state]) => (
          <div key={name}>
            <ConnectWallet wallet={state} />
            <p className="text-muted-foreground mt-2 text-[13px]">{name}</p>
          </div>
        ))}
      </div>
    </div>
  );
}
