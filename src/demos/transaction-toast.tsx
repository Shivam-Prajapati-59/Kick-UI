"use client";

import { useState } from "react";
import TxToaster from "@registry/new-york/components/transaction-toast/transaction-toast";
import {
  lifiToast,
  resumeLifi,
  type LifiSource,
  type LifiStatus,
} from "@registry/new-york/components/transaction-toast/lifi-status";
import { Toaster } from "@/components/ui/sonner";
import {
  txToast,
  type TxFailure,
  type TxToastData,
  type TxToastHandle,
} from "@registry/new-york/components/transaction-toast/transaction-toast-store";

const CHAINS = [
  {
    name: "Solana",
    color: "#9945FF",
    icon: "https://assets.coingecko.com/asset_platforms/images/5/large/solana.png",
  },
  {
    name: "Arbitrum",
    color: "#12AAFF",
    icon: "https://assets.coingecko.com/asset_platforms/images/33/large/AO_logomark.png",
  },
  {
    name: "Hyperliquid",
    color: "#0F9E8A",
    icon: "https://assets.coingecko.com/asset_platforms/images/243/large/hyperliquid.png",
  },
];

type FlowStep = {
  id: string;
  label: string;
  detail?: string;
  duration: number;
  tx?: "solana" | "arbitrum";
  confirmations?: number;
};

const FLOW: FlowStep[] = [
  { id: "sign", label: "Sign in wallet", duration: 1600 },
  {
    id: "swap",
    label: "Swap SOL → USDC",
    detail: "Jupiter · Solana",
    duration: 2200,
    tx: "solana",
  },
  {
    id: "bridge",
    label: "Bridge to Arbitrum",
    detail: "Wormhole",
    duration: 2400,
    tx: "solana",
  },
  {
    id: "deposit",
    label: "Deposit to Hyperliquid",
    detail: "Arbitrum",
    duration: 3900,
    tx: "arbitrum",
    confirmations: 12,
  },
  {
    id: "order",
    label: "Place order",
    detail: "BTC-PERP · Long 5x",
    duration: 1800,
    tx: "arbitrum",
  },
  { id: "filled", label: "Filled", detail: "BTC long open", duration: 900 },
];

const FLOW_STEPS = FLOW.map(({ id, label, detail }) => ({ id, label, detail }));

function fakeHash() {
  const body = Array.from({ length: 64 }, () =>
    Math.floor(Math.random() * 16).toString(16),
  ).join("");
  return `0x${body}`;
}

function solanaTx() {
  const hash = fakeHash();
  return { hash, explorerUrl: `https://solscan.io/tx/${hash}` };
}

function arbitrumTx() {
  const hash = fakeHash();
  return { hash, explorerUrl: `https://arbiscan.io/tx/${hash}` };
}

function sleep(ms: number) {
  return new Promise<void>((resolve) => {
    setTimeout(resolve, ms);
  });
}

// Retried flows must not fail again after a reload, and handles can't edit
// meta, so the demo remembers them itself.
const RETRIED_KEY = "kick-demo-retried";

function retried(): string[] {
  try {
    return JSON.parse(window.localStorage.getItem(RETRIED_KEY) ?? "[]");
  } catch {
    return [];
  }
}

function retryFlow(handle: TxToastHandle, startAt: string) {
  try {
    window.localStorage.setItem(
      RETRIED_KEY,
      JSON.stringify([...retried(), handle.id].slice(-20)),
    );
  } catch {
    // Storage unavailable: a reload mid-retry replays the failure.
  }
  void runFlow(handle, { failAtBridge: false, startAt });
}

function bridgeFailure(handle: TxToastHandle): TxFailure {
  return {
    message: "Bridge transaction reverted. No order was placed.",
    fundsAt: "2.39 SOL worth of USDC on Solana",
    onRetry: () => retryFlow(handle, "bridge"),
    onWithdraw: () => handle.dismiss(),
  };
}

async function runFlow(
  handle: TxToastHandle,
  options: { failAtBridge: boolean; startAt?: string; startProgress?: number },
) {
  let progress = options.startProgress;
  const startIndex = Math.max(
    0,
    FLOW.findIndex((step) => step.id === options.startAt),
  );

  for (let index = startIndex; index < FLOW.length; index += 1) {
    const step = FLOW[index];

    if (step.confirmations) {
      const from = progress ?? 0;
      progress = undefined;
      for (
        let current = from + 1;
        current <= step.confirmations;
        current += 1
      ) {
        await sleep(300);
        handle.update(step.id, {
          progress: {
            current,
            total: step.confirmations,
            label: "confirmations",
          },
        });
      }
      await sleep(300);
    } else {
      await sleep(step.duration);
      if (step.id === "bridge" && options.failAtBridge) {
        handle.fail("bridge", bridgeFailure(handle));
        return;
      }
    }

    const tx =
      step.tx === "solana"
        ? solanaTx()
        : step.tx === "arbitrum"
          ? arbitrumTx()
          : undefined;
    handle.next({ ...tx, durationMs: step.duration });
  }
}

function TradeCard() {
  const [failAtBridge, setFailAtBridge] = useState(false);

  const start = () => {
    const handle = txToast({
      id: `trade-${Date.now()}`,
      title: "Long BTC 5x · $500",
      subtitle: "Pay with SOL · Trade on Hyperliquid",
      icon: "https://assets.coingecko.com/coins/images/1/large/bitcoin.png",
      chains: CHAINS,
      steps: FLOW_STEPS,
      etaMs: 25000,
      paid: "2.4 SOL",
      fee: "$0.82",
      meta: { failAtBridge },
    });
    void runFlow(handle, { failAtBridge });
  };

  const resume = (toast: TxToastData, handle: TxToastHandle) => {
    if (toast.id.startsWith("lifi-")) return resumeLifi(toast, handle);
    if (!toast.id.startsWith("trade-")) return;
    if (toast.status === "failed") {
      const failed = toast.steps.find((step) => step.status === "failed");
      if (!failed) return;
      handle.fail(failed.id, {
        message: toast.failure?.message ?? "Transaction failed.",
        fundsAt: toast.failure?.fundsAt,
        onRetry: () => retryFlow(handle, failed.id),
        onWithdraw: () => handle.dismiss(),
      });
      return;
    }

    const active = toast.steps.find((step) => step.status === "active");
    if (!active) return;
    const meta = toast.meta as { failAtBridge?: boolean } | undefined;
    void runFlow(handle, {
      failAtBridge:
        (meta?.failAtBridge ?? false) && !retried().includes(toast.id),
      startAt: active.id,
      startProgress: active.progress?.current,
    });
  };

  return (
    <div className="border-border bg-card text-foreground w-[min(360px,calc(100vw-32px))] rounded-2xl border p-5 shadow-sm shadow-black/5">
      <h2 className="text-sm font-semibold tracking-tight">
        Transaction toast
      </h2>
      <p className="text-muted-foreground mt-1 text-xs">
        One signature, six steps. Click the toast to expand it.
      </p>

      <label className="text-muted-foreground mt-4 flex cursor-pointer items-center gap-2 text-sm">
        <input
          type="checkbox"
          checked={failAtBridge}
          onChange={(event) => setFailAtBridge(event.target.checked)}
          className="accent-foreground size-4"
        />
        Fail at bridge
      </label>

      <button
        type="button"
        onClick={start}
        className="bg-foreground text-background focus-visible:ring-ring mt-4 w-full rounded-xl px-3 py-2 text-sm font-medium focus-visible:ring-2 focus-visible:outline-none"
      >
        Sign &amp; trade
      </button>

      <TxToaster onResume={resume} />
    </div>
  );
}

// A real, finished BNB Chain swap that LI.FI indexes (public data). Accepted
// exception to the fake-demo-data rule: LI.FI only answers for real hashes.
const SAMPLE_HASH =
  "0xda166887e41e61838ae518bedc05c7735270f84d7ac89ebe290986747fb65cec";

const FAKE_HASH =
  "0x7b1e0c2f9a4d8e6b3c5a1f0e9d8c7b6a5f4e3d2c1b0a9f8e7d6c5b4a3f2e1d0c";
const sending = {
  txHash: FAKE_HASH,
  txLink: `https://arbiscan.io/tx/${FAKE_HASH}`,
  chainId: 42161,
};
const receiving = {
  txHash: FAKE_HASH,
  txLink: `https://basescan.org/tx/${FAKE_HASH}`,
  chainId: 8453,
};

const HAPPY: LifiStatus[] = [
  { status: "NOT_FOUND" },
  {
    status: "PENDING",
    substatus: "WAIT_SOURCE_CONFIRMATIONS",
    tool: "Across",
    sending,
  },
  {
    status: "PENDING",
    substatus: "WAIT_DESTINATION_TRANSACTION",
    tool: "Across",
    sending,
    receiving: { chainId: 8453 },
  },
  {
    status: "DONE",
    substatus: "COMPLETED",
    tool: "Across",
    sending,
    receiving,
  },
];

const REFUND: LifiStatus[] = [
  {
    status: "PENDING",
    substatus: "WAIT_SOURCE_CONFIRMATIONS",
    tool: "Stargate",
    sending,
  },
  {
    status: "PENDING",
    substatus: "REFUND_IN_PROGRESS",
    tool: "Stargate",
    sending,
    receiving: { chainId: 8453 },
  },
  {
    status: "DONE",
    substatus: "REFUNDED",
    substatusMessage: "The bridge could not deliver. Tokens were refunded.",
    tool: "Stargate",
    sending,
    receiving: { chainId: 8453 },
  },
];

// Plays recorded responses in order, then repeats the last one.
function scripted(responses: LifiStatus[]): LifiSource {
  let index = 0;
  return async () => responses[Math.min(index++, responses.length - 1)];
}

const buttonClass =
  "border-border hover:bg-muted focus-visible:ring-ring w-full rounded-xl border px-3 py-2 text-sm font-medium focus-visible:ring-2 focus-visible:outline-none";

function LifiCard() {
  return (
    <div className="border-border bg-card text-foreground w-[min(360px,calc(100vw-32px))] rounded-2xl border p-5 shadow-sm shadow-black/5">
      <h2 className="text-sm font-semibold tracking-tight">LI.FI adapter</h2>
      <p className="text-muted-foreground mt-1 text-xs">
        Drives the toast from the LI.FI status API.
      </p>
      <div className="mt-4 space-y-2">
        <button
          type="button"
          className={buttonClass}
          onClick={() =>
            lifiToast({
              txHash: SAMPLE_HASH,
              fromChain: 56,
              toChain: 56,
              title: "Swap BNB → GFD",
            })
          }
        >
          Track real LI.FI tx
        </button>
        <button
          type="button"
          className={buttonClass}
          onClick={() =>
            lifiToast({
              txHash: FAKE_HASH,
              fromChain: 42161,
              toChain: 8453,
              title: "Bridge 250 USDC",
              source: scripted(HAPPY),
              intervalMs: 1500,
            })
          }
        >
          Replay states
        </button>
        <button
          type="button"
          className={buttonClass}
          onClick={() =>
            lifiToast({
              txHash: FAKE_HASH,
              fromChain: 42161,
              toChain: 8453,
              title: "Bridge 250 USDC",
              source: scripted(REFUND),
              intervalMs: 1500,
            })
          }
        >
          Replay refund
        </button>
      </div>
    </div>
  );
}

export default function TransactionToastDemo() {
  return (
    <div className="flex min-h-[560px] w-full flex-wrap items-center justify-center gap-6 p-6">
      <TradeCard />
      <LifiCard />
      <Toaster position="bottom-right" />
    </div>
  );
}
