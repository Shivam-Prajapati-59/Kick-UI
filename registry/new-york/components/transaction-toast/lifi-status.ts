"use client";

import {
  getTxToastHandle,
  txToast,
  type TxToastHandle,
} from "./transaction-toast-store";

// Subset of GET https://li.quest/v1/status that the toast needs.
export type LifiStatus = {
  /** Transfer status. */
  status: "NOT_FOUND" | "INVALID" | "PENDING" | "DONE" | "FAILED";
  /** Substatus returned by the API. */
  substatus?: string;
  /** Human-readable substatus message. */
  substatusMessage?: string;
  /** Bridge tool name. */
  tool?: string;
  /** Source chain transfer details. */
  sending?: { txHash?: string; txLink?: string; chainId?: number };
  /** Destination chain transfer details. */
  receiving?: { txHash?: string; txLink?: string; chainId?: number };
};

export type LifiSource = (signal: AbortSignal) => Promise<LifiStatus>;

const CG = "https://assets.coingecko.com/asset_platforms/images/";

const CHAINS: Record<number, { name: string; color: string; icon: string }> = {
  1: {
    name: "Ethereum",
    color: "#627EEA",
    icon: `${CG}279/large/ethereum.png`,
  },
  10: {
    name: "Optimism",
    color: "#FF0420",
    icon: `${CG}41/large/optimism.png`,
  },
  56: {
    name: "BNB Chain",
    color: "#F0B90B",
    icon: `${CG}1/large/bnb_smart_chain.png`,
  },
  137: {
    name: "Polygon",
    color: "#8247E5",
    icon: `${CG}15/large/polygon_pos.png`,
  },
  8453: { name: "Base", color: "#0052FF", icon: `${CG}131/large/base.png` },
  42161: {
    name: "Arbitrum",
    color: "#12AAFF",
    icon: `${CG}33/large/AO_logomark.png`,
  },
  1151111081099710: {
    name: "Solana",
    color: "#9945FF",
    icon: `${CG}5/large/solana.png`,
  },
};

const chainName = (id?: number) =>
  id === undefined ? undefined : (CHAINS[id]?.name ?? `Chain ${id}`);

// Stop polling a hash LI.FI still hasn't indexed after this long.
const NOT_FOUND_MS = 10 * 60 * 1000;

export const LIFI_STEPS = [
  { id: "source", label: "Source transaction" },
  { id: "bridge", label: "Bridge" },
  { id: "receive", label: "Receive funds" },
];

export function lifiSource(txHash: string, fromChain?: number): LifiSource {
  const params = new URLSearchParams({ txHash });
  if (fromChain !== undefined) params.set("fromChain", String(fromChain));
  return async (signal) => {
    const response = await fetch(`https://li.quest/v1/status?${params}`, {
      signal,
    });
    // 404 (code 1003) means not indexed yet: normal right after broadcast.
    if (response.status === 404) return { status: "NOT_FOUND" };
    if (!response.ok) throw new Error(`LI.FI status ${response.status}`);
    return (await response.json()) as LifiStatus;
  };
}

// Which step is active for a status; 3 means every step is done.
function stageOf(data: LifiStatus) {
  if (data.status === "DONE") return 3;
  if (
    data.status === "PENDING" &&
    (data.substatus === "WAIT_DESTINATION_TRANSACTION" ||
      data.substatus === "REFUND_IN_PROGRESS")
  )
    return 1;
  return 0;
}

/**
 * Polls a LI.FI status source and drives a tx toast until a terminal state.
 * Returns a stop function.
 */
export function trackLifi(
  handle: TxToastHandle,
  source: LifiSource,
  options: {
    startStage?: number;
    intervalMs?: number;
    links?: Record<string, { hash?: string; explorerUrl?: string }>;
  } = {},
) {
  let stage = options.startStage ?? 0;
  // Last link per step, so a response without txLink keeps the old URL only
  // while the hash is unchanged.
  const links = { ...options.links };
  let delay = options.intervalMs ?? 5000;
  let stopped = false;
  const started = Date.now();
  let timer: ReturnType<typeof setTimeout> | undefined;
  let activeController: AbortController | undefined;

  const advanceTo = (target: number, data: LifiStatus) => {
    while (stage < target) {
      handle.next();
      stage += 1;
    }
    // Links can arrive after a step is already done, so fill them every time.
    const sync = (id: string, tx?: { txHash?: string; txLink?: string }) => {
      if (!tx?.txHash) return;
      const previous = links[id];
      const explorerUrl =
        tx.txLink ??
        (previous?.hash === tx.txHash ? previous.explorerUrl : undefined);
      if (previous?.hash === tx.txHash && previous.explorerUrl === explorerUrl)
        return;
      links[id] = { hash: tx.txHash, explorerUrl };
      handle.update(id, links[id]);
    };
    if (stage > 0) sync("source", data.sending);
    if (stage > 2) sync("receive", data.receiving);
  };

  const apply = (data: LifiStatus) => {
    const from = chainName(data.sending?.chainId);
    const to = chainName(data.receiving?.chainId);
    if (from) handle.update("source", { detail: from });
    if (data.tool)
      handle.update("bridge", {
        detail:
          data.substatus === "REFUND_IN_PROGRESS"
            ? `${data.tool} · refund in progress`
            : data.tool,
      });
    if (to) handle.update("receive", { detail: to });

    const refunded = data.substatus === "REFUNDED";
    if (data.status === "FAILED" || data.status === "INVALID" || refunded) {
      // The source leg ran when a refund happened or is needed; the failure
      // belongs to the bridge.
      if (refunded || data.substatus === "NOT_PROCESSABLE_REFUND_NEEDED")
        advanceTo(1, data);
      handle.fail(LIFI_STEPS[Math.min(stage, 2)].id, {
        message:
          data.substatusMessage ??
          (data.status === "INVALID"
            ? "LI.FI does not recognise this transaction."
            : "The transfer failed."),
        fundsAt: refunded
          ? `Refunded to your wallet${from ? ` on ${from}` : ""}`
          : data.substatus === "NOT_PROCESSABLE_REFUND_NEEDED"
            ? "With the bridge. A refund is needed."
            : undefined,
      });
      return true;
    }

    if (data.status === "DONE" && data.substatus === "PARTIAL")
      handle.update("receive", {
        detail: `${to ?? "Destination"} · different token received`,
      });
    advanceTo(stageOf(data), data);
    return data.status === "DONE";
  };

  const poll = async () => {
    if (stopped || !getTxToastHandle(handle.id)) return;
    let done = false;
    try {
      const controller = new AbortController();
      activeController = controller;
      let deadline: ReturnType<typeof setTimeout> | undefined;
      const timeout = new Promise<never>((_, reject) => {
        deadline = setTimeout(() => {
          controller.abort();
          reject(new Error("LI.FI status request timed out"));
        }, 15000);
      });
      let data: LifiStatus;
      try {
        data = await Promise.race([source(controller.signal), timeout]);
      } finally {
        if (deadline) clearTimeout(deadline);
        if (activeController === controller) activeController = undefined;
      }
      if (stopped) return;
      // Not indexed is not failed: stop polling but leave the step open, so
      // a reload (resumeLifi) checks again.
      if (data.status === "NOT_FOUND" && Date.now() - started > NOT_FOUND_MS) {
        handle.update(LIFI_STEPS[stage].id, {
          detail: "LI.FI has not indexed this yet. Reload to check again.",
        });
        return;
      }
      done = apply(data);
      delay = options.intervalMs ?? 5000;
    } catch {
      delay = Math.min(delay * 2, 30000); // network or API error: back off
    }
    if (!done && !stopped) timer = setTimeout(poll, delay);
  };

  void poll();
  return () => {
    stopped = true;
    clearTimeout(timer);
    activeController?.abort();
  };
}

let lifiSequence = 0;

export function lifiToast(input: {
  txHash: string;
  fromChain?: number;
  toChain?: number;
  title?: string;
  source?: LifiSource;
  intervalMs?: number;
}) {
  const replay = Boolean(input.source);
  const chains = [input.fromChain, input.toChain]
    .filter((id): id is number => id !== undefined && id in CHAINS)
    .filter((id, index, all) => all.indexOf(id) === index)
    .map((id) => CHAINS[id]);
  let id: string;
  do {
    lifiSequence += 1;
    id = `lifi-${input.txHash}-${Date.now()}-${lifiSequence}`;
  } while (getTxToastHandle(id));
  const handle = txToast({
    id,
    title: input.title ?? "Bridge transfer",
    subtitle: `${input.txHash.slice(0, 10)}…${input.txHash.slice(-6)}`,
    chains: chains.length ? chains : undefined,
    steps: LIFI_STEPS,
    etaMs: 90000,
    meta: {
      lifi: { txHash: input.txHash, fromChain: input.fromChain, replay },
    },
  });
  trackLifi(handle, input.source ?? lifiSource(input.txHash, input.fromChain), {
    intervalMs: input.intervalMs,
  });
  return handle;
}

// Re-attach polling to a LI.FI toast restored after a reload.
export function resumeLifi(
  toast: {
    steps: {
      id: string;
      status: string;
      hash?: string;
      explorerUrl?: string;
    }[];
    meta?: Record<string, unknown>;
  },
  handle: TxToastHandle,
) {
  const lifi = toast.meta?.lifi as
    { txHash: string; fromChain?: number; replay?: boolean } | undefined;
  // Scripted replays have no real source to poll again.
  if (!lifi) return;
  if (lifi.replay) return handle.dismiss();
  const active = toast.steps.findIndex((step) => step.status === "active");
  if (active === -1) return;
  trackLifi(handle, lifiSource(lifi.txHash, lifi.fromChain), {
    startStage: active,
    links: Object.fromEntries(
      toast.steps.map(({ id, hash, explorerUrl }) => [
        id,
        { hash, explorerUrl },
      ]),
    ),
  });
}
