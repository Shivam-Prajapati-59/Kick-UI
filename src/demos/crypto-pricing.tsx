"use client";

import { useRef, useState } from "react";
import {
  CryptoPricing,
  type PricingCoin,
  type PricingPlan,
  type PricingSelection,
} from "@registry/new-york/components/crypto-pricing/crypto-pricing";
import {
  CryptoCheckout,
  type CheckoutCoin,
  type CheckoutMethod,
  type CheckoutReceipt,
} from "@registry/new-york/components/crypto-checkout/crypto-checkout";
import { useFakeWallet, useTimers } from "./shared/fake-wallet";
import {
  CheckoutCardForm,
  type CardFormHandle,
} from "./shared/checkout-card-form";
import { ApplePayMark, PayPalMark } from "./shared/checkout-logos";

const USDC_LOGO =
  "https://assets.coingecko.com/coins/images/6319/standard/usdc.png";
const ETH_LOGO =
  "https://assets.coingecko.com/asset_platforms/images/279/standard/ethereum.png";
const SOL_LOGO =
  "https://assets.coingecko.com/asset_platforms/images/5/standard/solana.png";
const BASE_LOGO = "https://icons.llamao.fi/icons/chains/rsz_base.jpg";
// Obviously fake transaction hash.
const DEMO_HASH =
  "0x7a31f8429c110b6e3d9017a4c8126f55b0e2d4a91c7f3e68d05b1a9c4e72f3d8";

const PLANS: PricingPlan[] = [
  {
    id: "free",
    name: "Free",
    description: "For testing an idea or running a small side project.",
    monthly: 0,
    note: "No card or wallet needed",
    action: "Start free",
    heading: "What you get:",
    features: [
      "1M requests a month",
      "10 requests a second",
      "3 networks",
      "Community support",
    ],
  },
  {
    id: "growth",
    name: "Growth",
    description: "For live apps with real users that need steady speed.",
    monthly: 50,
    yearly: 40,
    badge: "Most popular",
    featured: true,
    heading: "Everything in Free, plus:",
    features: [
      "50M requests a month, then $1.20 per million",
      "100 requests a second",
      "All 40 networks and archive data",
      "Email support within 12 hours",
    ],
  },
  {
    id: "scale",
    name: "Scale",
    description: "For busy apps that need more speed and support.",
    monthly: 250,
    yearly: 200,
    heading: "Everything in Growth, plus:",
    features: [
      "500M requests a month, then $0.60 per million",
      "1,000 requests a second",
      "WebSockets and tracing",
      "Chat support within 1 hour",
    ],
  },
  {
    id: "enterprise",
    name: "Enterprise",
    description: "For teams that need their own servers and limits.",
    action: "Contact sales",
    features: ["Custom limits", "Signed 99.99% uptime", "Named engineer"],
  },
];

const COINS: PricingCoin[] = [
  {
    symbol: "USDC",
    icon: USDC_LOGO,
    rate: 1,
    colors: ["#5b9dff", "#48d0ee", "#8b8cff"],
  },
  {
    symbol: "ETH",
    icon: ETH_LOGO,
    rate: 3540,
    colors: ["#ff8b7b", "#a988ff", "#ff8fc0"],
  },
  {
    symbol: "SOL",
    icon: SOL_LOGO,
    rate: 152,
    colors: ["#a06bff", "#35dca8", "#6d8dff"],
  },
];

// Checkout details per coin, as the checkout demo has them. Only the amount depends on the plan.
const CHECKOUT_COINS: Record<string, Omit<CheckoutCoin, "amount">> = {
  USDC: {
    id: "usdc-base",
    symbol: "USDC",
    icon: USDC_LOGO,
    network: "Base",
    networkId: "8453",
    networkIcon: BASE_LOGO,
    rate: "1 USDC = $1.00",
    balance: "5,000.00",
    fee: "About $0.01",
  },
  ETH: {
    id: "eth-base",
    symbol: "ETH",
    icon: ETH_LOGO,
    network: "Base",
    networkId: "8453",
    networkIcon: BASE_LOGO,
    balance: "2.5000",
    fee: "About $0.01",
  },
  SOL: {
    id: "sol-solana",
    symbol: "SOL",
    icon: SOL_LOGO,
    network: "Solana",
    balance: "40.0000",
    fee: "About $0.01",
  },
};
// Decimal places for each coin amount, as the checkout demo shows them.
const DECIMALS: Record<string, number> = { USDC: 2, ETH: 4, SOL: 3 };

const NOTES = {
  yearly: "Crypto is one payment for the year. Nothing is taken automatically.",
  monthly:
    "Crypto plans don't renew by themselves. We email you a link each month.",
};

/** The checkout for the chosen plan. Coin order is fixed when it opens, and each payment reports busy to the section. */
function DemoCheckout({
  selection,
  onBusy,
}: {
  selection: PricingSelection;
  onBusy: (busy: boolean) => void;
}) {
  // Chosen coin first, then the others in order. Fixed when the checkout opens.
  const [order] = useState(() => {
    const chosen = selection.coin?.symbol ?? "ETH";
    return [chosen, ...COINS.map((c) => c.symbol).filter((s) => s !== chosen)];
  });
  const [symbol, setSymbol] = useState(order[0]);
  const [after] = useTimers();
  const cardForm = useRef<CardFormHandle>(null);
  const baseWallet = useFakeWallet();
  const solanaWallet = useFakeWallet({ chain: "solana" });
  const wallet = symbol === "SOL" ? solanaWallet : baseWallet;

  const wait = (ms: number) =>
    new Promise<void>((resolve) => after(ms, resolve));

  // Marks the section busy while a payment runs. Also runs when the card form is incomplete.
  async function track<T>(pay: () => Promise<T>): Promise<T> {
    onBusy(true);
    try {
      return await pay();
    } finally {
      onBusy(false);
    }
  }

  // Amounts follow the section total, so they stay right if the total changes.
  const coins: CheckoutCoin[] = order.map((ticker) => {
    const rate = COINS.find((c) => c.symbol === ticker)?.rate ?? 1;
    return {
      ...CHECKOUT_COINS[ticker],
      amount: (selection.total / rate).toFixed(DECIMALS[ticker]),
    };
  });

  // Card: checks the form, then waits for the payment.
  async function payWithCard(): Promise<CheckoutReceipt | undefined> {
    const paidWith = cardForm.current?.check();
    if (!paidWith) return undefined;
    await wait(1900);
    return { id: "INV-20417", paidWith };
  }

  // Apple Pay and PayPal: wait for the wallet, then return the receipt.
  async function payWithWallet(paidWith: string): Promise<CheckoutReceipt> {
    await wait(1900);
    return { id: "INV-20417", paidWith };
  }

  // Crypto: approved after 1.3s, confirmed 1.9s later, so the receipt comes after the approval.
  function payWithCrypto(
    coin: CheckoutCoin,
    approved: () => void,
  ): Promise<CheckoutReceipt> {
    return track(async () => {
      await wait(1300);
      approved();
      await wait(1900);
      return {
        id: DEMO_HASH,
        url:
          coin.symbol === "SOL" ? "https://solscan.io" : "https://basescan.org",
        paidWith: `${coin.amount} ${coin.symbol}`,
      };
    });
  }

  const methods: CheckoutMethod[] = [
    {
      id: "card",
      label: "Card",
      content: <CheckoutCardForm ref={cardForm} />,
      onPay: () => track(payWithCard),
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
      onPay: () => track(() => payWithWallet("Apple Pay")),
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
      onPay: () => track(() => payWithWallet("PayPal")),
    },
  ];

  return (
    <CryptoCheckout
      className="max-w-[440px]"
      item={{
        name: `${selection.plan.name} RPC plan`,
        description:
          selection.billing === "yearly"
            ? "One year of access, paid once"
            : "One month of access, paid once",
      }}
      total={`$${selection.total.toLocaleString("en-US", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      })}`}
      coins={coins}
      wallet={wallet}
      methods={methods}
      onPay={payWithCrypto}
      onCoinChange={(coin) => {
        setSymbol(coin.symbol);
        selection.setCoin(coin.symbol);
      }}
    />
  );
}

export default function CryptoPricingDemo({
  still = false,
}: {
  /** Catalog still mode: only the priced cards, in ETH, with no description, notes, footnote or checkout. */ still?: boolean;
}) {
  const [busy, setBusy] = useState(false);
  return (
    <div className="w-full max-w-[1080px]">
      <CryptoPricing
        title="Simple pricing, paid your way"
        defaultBilling="yearly"
        defaultCoin="ETH"
        busy={busy}
        description={
          still
            ? undefined
            : "Start free and upgrade when you grow. Pay by card or crypto."
        }
        plans={still ? PLANS.filter((plan) => plan.monthly != null) : PLANS}
        coins={still ? COINS.filter((coin) => coin.symbol === "ETH") : COINS}
        notes={still ? undefined : NOTES}
        footnote={
          still
            ? undefined
            : "Same price by card or crypto. Taxes not included."
        }
        renderCheckout={
          still
            ? undefined
            : (selection) => (
                <DemoCheckout selection={selection} onBusy={setBusy} />
              )
        }
      />
    </div>
  );
}
