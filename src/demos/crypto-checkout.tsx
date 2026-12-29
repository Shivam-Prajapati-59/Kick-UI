"use client";

import { useRef, useState } from "react";
import { motion, useReducedMotion } from "motion/react";
import {
  CryptoCheckout,
  type CheckoutCoin,
  type CheckoutMethod,
  type CheckoutReceipt,
} from "@registry/new-york/components/crypto-checkout/crypto-checkout";
import { useFakeWallet, useTimers } from "./shared/fake-wallet";
import { DemoStateSwitcher } from "./shared/demo-state-switcher";
import {
  CheckoutCardForm,
  type CardFormHandle,
} from "./shared/checkout-card-form";
import { ApplePayMark, PayPalMark } from "./shared/checkout-logos";

type Outcome = "succeeds" | "cancelled" | "unconfirmed";

const OUTCOMES = ["succeeds", "cancelled", "unconfirmed"] as const;
const MINUTE = 60_000;
// Obviously fake transaction hash.
const DEMO_HASH =
  "0x7a31f8429c110b6e3d9017a4c8126f55b0e2d4a91c7f3e68d05b1a9c4e72f3d8";
const LINES = [
  { label: "Pro plan, 1 year", value: "$36.00" },
  { label: "Launch discount", value: "\u2212$7.00" },
  { label: "Tax", value: "$0.00" },
];

const START_COINS: CheckoutCoin[] = [
  {
    id: "usdc-base",
    symbol: "USDC",
    icon: "https://assets.coingecko.com/coins/images/6319/standard/usdc.png",
    network: "Base",
    networkId: "8453",
    networkIcon: "https://icons.llamao.fi/icons/chains/rsz_base.jpg",
    amount: "29.00",
    rate: "1 USDC = $1.00",
    balance: "148.20",
    fee: "About $0.01",
  },
  {
    id: "eth-base",
    symbol: "ETH",
    icon: "https://assets.coingecko.com/asset_platforms/images/279/standard/ethereum.png",
    network: "Base",
    networkId: "8453",
    networkIcon: "https://icons.llamao.fi/icons/chains/rsz_base.jpg",
    amount: "0.0082",
    balance: "0.4100",
    fee: "About $0.01",
  },
  {
    id: "sol-solana",
    symbol: "SOL",
    icon: "https://assets.coingecko.com/asset_platforms/images/5/standard/solana.png",
    network: "Solana",
    amount: "0.1912",
    balance: "0.0500",
    insufficient: true,
    fee: "About $0.01",
  },
];

export default function CryptoCheckoutDemo({
  still = false,
}: {
  /** Shows only the card at rest, for the catalog still. */
  still?: boolean;
}) {
  const [outcome, setOutcome] = useState<Outcome>("succeeds");
  const [coins, setCoins] = useState(START_COINS);
  const [coinId, setCoinId] = useState(START_COINS[0].id);
  const [paid, setPaid] = useState(false);
  const [run, setRun] = useState(0);
  const cardForm = useRef<CardFormHandle>(null);
  const reduceMotion = useReducedMotion();
  const [after] = useTimers();
  const baseWallet = useFakeWallet();
  const solanaWallet = useFakeWallet({ chain: "solana" });
  const wallet = coinId === "sol-solana" ? solanaWallet : baseWallet;

  const wait = (ms: number) =>
    new Promise<void>((resolve) => after(ms, resolve));

  // Sets paid, then waits so the box starts its height move before the receipt mounts.
  async function markPaid() {
    setPaid(true);
    await wait(50);
  }

  function updateCoin(id: string, change: Partial<CheckoutCoin>) {
    setCoins((list) =>
      list.map((coin) => (coin.id === id ? { ...coin, ...change } : coin)),
    );
  }

  function onCoinChange(coin: CheckoutCoin) {
    setCoinId(coin.id);
    if (coin.id === "eth-base") {
      updateCoin(coin.id, { expiresAt: Date.now() + MINUTE });
    }
  }

  function onRefreshPrice(coin: CheckoutCoin) {
    updateCoin(coin.id, { amount: "0.0083", expiresAt: Date.now() + MINUTE });
  }

  async function payWithCrypto(
    coin: CheckoutCoin,
    approved: () => void,
  ): Promise<CheckoutReceipt> {
    await wait(1300);
    if (outcome === "cancelled") {
      throw Object.assign(new Error("User rejected the request."), {
        code: 4001,
      });
    }
    approved();
    await wait(1900);
    if (outcome === "unconfirmed") {
      throw new Error("The demo transaction is still pending.");
    }
    await markPaid();
    return {
      id: DEMO_HASH,
      url:
        coin.symbol === "SOL" ? "https://solscan.io" : "https://basescan.org",
      paidWith: `${coin.amount} ${coin.symbol}`,
    };
  }

  async function payWithCard(): Promise<CheckoutReceipt | undefined> {
    const paidWith = cardForm.current?.check();
    if (!paidWith) return undefined;
    await wait(1900);
    if (outcome === "cancelled") throw new Error("Payment cancelled.");
    if (outcome === "unconfirmed") {
      throw new Error("The payment didn’t go through. Try again.");
    }
    if (paidWith.endsWith("0002")) {
      throw new Error(
        "Your bank declined this card. Try another one. You were not charged.",
      );
    }
    await markPaid();
    return { id: "INV-20417", paidWith };
  }

  async function payWithWallet(paidWith: string): Promise<CheckoutReceipt> {
    await wait(1900);
    if (outcome === "cancelled") throw new Error("Payment cancelled.");
    if (outcome === "unconfirmed") {
      throw new Error("The payment didn’t go through. Try again.");
    }
    await markPaid();
    return { id: "INV-20417", paidWith };
  }

  const methods: CheckoutMethod[] = [
    {
      id: "card",
      label: "Card",
      content: <CheckoutCardForm ref={cardForm} />,
      onPay: payWithCard,
    },
    {
      id: "apple-pay",
      label: "Apple Pay",
      icon: <ApplePayMark />,
      content: (
        <p className="text-muted-foreground px-0.5 text-sm">
          Confirm on your device with Face ID, Touch ID or your passcode.
        </p>
      ),
      action: "Pay with Apple Pay",
      onPay: () => payWithWallet("Apple Pay"),
    },
    {
      id: "paypal",
      label: "PayPal",
      icon: <PayPalMark />,
      content: (
        <p className="text-muted-foreground px-0.5 text-sm">
          A PayPal window opens. Approve it there and you come straight back
          here.
        </p>
      ),
      action: "Continue to PayPal",
      onPay: () => payWithWallet("PayPal"),
    },
  ];

  function startAgain() {
    setCoins(START_COINS);
    setCoinId(START_COINS[0].id);
    setPaid(false);
    setRun((value) => value + 1);
  }

  const checkout = (
    <CryptoCheckout
      key={run}
      item={{
        name: "Pro plan",
        description: "One year of access, paid once",
      }}
      total="$29.00"
      lines={LINES}
      coins={coins}
      wallet={wallet}
      methods={methods}
      onPay={payWithCrypto}
      onCoinChange={onCoinChange}
      onRefreshPrice={onRefreshPrice}
    />
  );

  return (
    <div className="-my-2 flex w-full flex-col items-center gap-2 sm:-my-4">
      {still ? (
        <div className="w-full max-w-[380px]">{checkout}</div>
      ) : (
        <motion.div
          className="min-h-[496px] w-full max-w-[380px] [--paid-h:544px] max-[320px]:[--paid-h:660px] max-[300px]:[--paid-h:726px] sm:min-h-[404px] sm:[--paid-h:524px]"
          initial={false}
          animate={{ height: paid ? "var(--paid-h)" : "auto" }}
          transition={
            reduceMotion
              ? { duration: 0 }
              : { type: "spring", duration: 0.35, bounce: 0 }
          }
        >
          {checkout}
        </motion.div>
      )}
      {!still && (
        <div className="flex h-11 w-full items-center justify-center sm:h-9">
          {paid ? (
            <button
              type="button"
              onClick={startAgain}
              className="border-border h-11 rounded-[15px] border px-4 text-[15px] font-medium transition-[scale] duration-150 active:scale-[0.97] sm:h-9"
            >
              Start again
            </button>
          ) : (
            <DemoStateSwitcher
              value={outcome}
              onChange={setOutcome}
              options={OUTCOMES}
            />
          )}
        </div>
      )}
    </div>
  );
}
