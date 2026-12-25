"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import type { WalletActivity, WalletTransaction } from "./connect-wallet-parts";

type Request<Sent> = {
  /** What it does, like "Send 0.05 ETH". */
  title: string;
  /** A second line, like "to maya.eth". */
  detail?: string;
  /** For a token the app may not use yet. Runs before `send`. */
  allow?: {
    token: string;
    amount: string;
    /** Reads the limit from the network. False skips the question. */
    needed: () => Promise<boolean>;
    /** Your own approval code. It is followed by `watch`, like `send`. */
    send: () => Promise<Sent>;
  };
  /**
   * Your own send code. Return what `watch` needs to find the transaction
   * again, as plain values like its hash. Throw only when nothing was sent, because that offers "Try again".
   */
  send: () => Promise<Sent>;
};
type Item<Sent> = Omit<WalletActivity, "explorerUrl"> & {
  message?: string;
  sent: Sent;
};
/** The transaction on the button: about to be sent, or the last one sent. */
type Focus<Sent> = {
  account: string;
  /** Identity of one `start`. */
  run?: object;
  request?: Request<Sent>;
  id?: string;
  unsent?: Pick<
    WalletTransaction,
    "status" | "error" | "allow" | "sentAt" | "explorerUrl"
  >;
};

/** How many finished transactions an account keeps. */
const KEPT = 10;

const listeners = new Set<() => void>();
// Only used when the browser blocks storage. It lasts until reload.
const memory = new Map<string, string>();
// Each transaction has its own key, so two tabs never overwrite each other's.
// Ids start with the time they were sent, which also puts them in order.
const keyOf = (account: string, id = "") => `connect-wallet:${account}:${id}`;

function subscribe(onChange: () => void) {
  listeners.add(onChange);
  // Another tab sent something.
  window.addEventListener("storage", onChange);
  return () => {
    listeners.delete(onChange);
    window.removeEventListener("storage", onChange);
  };
}

/** The account's transactions as a JSON list, newest first. */
function read(account: string) {
  const found = new Map<string, string | null>();
  try {
    for (const key of Object.keys(localStorage))
      found.set(key, localStorage.getItem(key));
  } catch {
    // Storage is blocked, so only `memory` has them.
  }
  memory.forEach((raw, key) => found.set(key, raw));
  const own = [...found].filter(
    ([key, raw]) => raw && key.startsWith(keyOf(account)),
  );
  own.sort(([a], [b]) => (a < b ? 1 : -1));
  return `[${own.map(([, raw]) => raw).join()}]`;
}

// JSON has no bigint, and failing to save one after sending would offer to send again.
const pack = (_: string, value: unknown) =>
  typeof value === "bigint" ? { $bigint: String(value) } : value;
const unpack = (_: string, value: { $bigint?: string } | null) =>
  typeof value?.$bigint === "string" ? BigInt(value.$bigint) : value;

function parse<Sent>(raw: string): Item<Sent>[] {
  try {
    const items: unknown = JSON.parse(raw || "[]", unpack);
    return Array.isArray(items) ? items : [];
  } catch {
    return [];
  }
}

const find = <Sent>(account: string, id?: string) =>
  parse<Sent>(read(account)).find((item) => item.id === id);
const isPending = (account: string, id?: string) =>
  find(account, id)?.status === "pending";

function drop(account: string, id: string) {
  memory.delete(keyOf(account, id));
  try {
    localStorage.removeItem(keyOf(account, id));
  } catch {
    // It was only in `memory`.
  }
}

/** Must not throw: the item was already sent, and an error offers to send again. */
function serialize<Sent>(item: Item<Sent>) {
  try {
    return JSON.stringify(item, pack);
  } catch {
    // A library's whole response can contain itself. Keep its plain fields,
    // like the hash, which is what `watch` needs.
    const sent = Object.entries(item.sent as object).filter(
      ([, value]) => typeof value !== "object",
    );
    return JSON.stringify({ ...item, sent: Object.fromEntries(sent) }, pack);
  }
}

function save<Sent>(account: string, item: Item<Sent>) {
  const key = keyOf(account, item.id);
  const raw = serialize(item);
  try {
    localStorage.setItem(key, raw);
    memory.delete(key);
  } catch {
    memory.set(key, raw);
  }
  parse(read(account)).forEach(({ id, status }, index) => {
    if (index >= KEPT && status !== "pending") drop(account, id);
  });
  listeners.forEach((listener) => listener());
}

/** Resolves with the item once it leaves "pending", or undefined when it is gone. */
function settled<Sent>(account: string, id: string) {
  return new Promise<Item<Sent> | undefined>((resolve) => {
    const check = () => {
      const item = find<Sent>(account, id);
      if (item?.status === "pending") return;
      stop();
      resolve(item);
    };
    const stop = subscribe(check);
    check();
  });
}

/**
 * Follows the transactions of each account for ConnectWallet. They survive a
 * reload, stay with the account that sent them, and are only called failed once
 * the network has said so.
 */
export function useWalletTransactions<Sent extends { explorerUrl?: string }>({
  account,
  watch,
}: {
  /** The connected address. */
  account?: string;
  /**
   * Waits for the network. Resolves with nothing once confirmed, or with the
   * reason it failed. Throw when you could not find out: it is asked again.
   * Call `replace` if the wallet swapped the transaction, as speeding up does.
   */
  watch: (
    sent: Sent,
    replace: (sent: Sent) => void,
  ) => Promise<string | undefined>;
}) {
  const raw = useSyncExternalStore(
    subscribe,
    () => (account ? read(account) : ""),
    () => "",
  );
  const items = useMemo(() => parse<Sent>(raw), [raw]);
  const [focus, setFocus] = useState<Focus<Sent>>();

  const watchRef = useRef(watch);
  useEffect(() => {
    watchRef.current = watch;
  });

  const follow = useCallback(
    async (session: { over: boolean }, from: string, item: Item<Sent>) => {
      const { id } = item;
      let { sent } = item;
      const change = (next: Partial<Item<Sent>>) => {
        const one = find<Sent>(from, id);
        if (one) save(from, { ...one, ...next });
      };
      while (!session.over && isPending(from, id)) {
        try {
          const message = await watchRef.current(sent, (next) => {
            sent = next;
            change({ sent });
          });
          if (session.over || !isPending(from, id)) return;
          change({ status: message ? "error" : "success", message, sent });
          // Show how it ended, unless the button is busy with another one.
          setFocus((now) =>
            now?.id === id ||
            (now?.unsent && now.unsent.status !== "error") ||
            isPending(from, now?.id)
              ? now
              : { account: from, id },
          );
        } catch {
          // Not knowing is not the same as failed: it can still go through.
          await new Promise((resolve) => setTimeout(resolve, 4000));
        }
      }
    },
    [],
  );

  // The request that may still talk to the wallet.
  const latest = useRef<object>(undefined);

  // Watch everything this account still has on its way, also after a reload.
  const session = useRef({ over: false, ids: new Set<string>() });
  useEffect(() => {
    const now = { over: false, ids: new Set<string>() };
    session.current = now;
    return () => {
      now.over = true;
      latest.current = undefined;
    };
  }, [account]);
  useEffect(() => {
    if (!account) return;
    const { ids } = session.current;
    for (const item of items) {
      if (item.status !== "pending" || ids.has(item.id)) continue;
      ids.add(item.id);
      // Followed again if another tab's late write makes it pending once more.
      void follow(session.current, account, item).finally(() =>
        ids.delete(item.id),
      );
    }
  }, [account, items, follow]);

  async function start(request: Request<Sent>) {
    if (!account) return;
    const run = {};
    latest.current = run;
    const { title, detail, allow } = request;
    let step: "checking" | "asking" | "done" = "checking";
    let sentAt: number | undefined;
    let explorerUrl: string | undefined;
    const leave = () => setFocus((now) => (now?.run === run ? undefined : now));
    const show = (
      unsent: Pick<
        WalletTransaction,
        "status" | "error" | "sentAt" | "explorerUrl"
      >,
      id?: string,
    ) =>
      setFocus((now) =>
        now?.run === run
          ? {
              account,
              run,
              request,
              id,
              unsent: {
                ...unsent,
                ...(allow && {
                  allow: { token: allow.token, amount: allow.amount, step },
                }),
              },
            }
          : now,
      );
    const record = (name: string, detail: string | undefined, sent: Sent) => {
      const at = Date.now();
      const id = `${at}-${Math.random()}`;
      // Kept with the account that approved it, even if another one is shown.
      save(account, {
        id,
        title: name,
        detail,
        status: "pending",
        sentAt: at,
        sent,
      });
      return { id, sentAt: at };
    };
    // Opens the window; `show` follows it while it is still the latest.
    setFocus({
      account,
      run,
      request,
      unsent: {
        status: "confirm",
        ...(allow && {
          allow: { token: allow.token, amount: allow.amount, step: "checking" },
        }),
      },
    });
    try {
      if (allow && (await allow.needed())) {
        if (latest.current !== run) return leave();
        step = "asking";
        show({ status: "confirm" });
        const sent = await allow.send();
        // Its own line in the activity, so it survives a reload and `follow` watches it.
        const recorded = record(
          `Allow ${allow.amount} ${allow.token}`,
          undefined,
          sent,
        );
        sentAt = recorded.sentAt;
        explorerUrl = sent.explorerUrl;
        show({ status: "pending", sentAt, explorerUrl }, recorded.id);
        const item = await settled<Sent>(account, recorded.id);
        if (latest.current !== run) return leave();
        if (item?.status !== "success")
          throw new Error(
            item?.message ?? "It didn’t go through on the network.",
          );
        sentAt = undefined;
        explorerUrl = undefined;
        // Wallets let people lower the limit. The network can also lag a moment.
        let tries = 0;
        while (await allow.needed()) {
          tries += 1;
          if (tries === 3)
            throw new Error(
              `The limit set in your wallet is too low. Allow at least ${allow.amount} ${allow.token}.`,
            );
          await new Promise((resolve) => setTimeout(resolve, 1500));
        }
      }
      if (latest.current !== run) return leave();
      if (allow) {
        step = "done";
        show({ status: "confirm" });
      }
      const sent = await request.send();
      const { id } = record(title, detail, sent);
      setFocus((now) =>
        now?.run === run ? { account, run, request, id } : now,
      );
    } catch (cause) {
      const { message, shortMessage } = (cause ?? {}) as Error & {
        shortMessage?: string;
      };
      const error = {
        rejected: /reject|denied|declin/i.test(message),
        message: shortMessage ?? message,
      };
      show({ status: "error", error, sentAt, explorerUrl });
    }
  }

  const own = focus?.account === account ? focus : undefined;
  const unsent = own?.unsent;
  const item = unsent
    ? undefined
    : (items.find(({ id }) => id === own?.id) ??
      items.find(({ status }) => status === "pending"));
  const request = own?.request;
  const retry = request && (() => void start(request));
  const dismiss = (id?: string) => {
    latest.current = undefined;
    setFocus(undefined);
    // Someone stopped waiting for it.
    if (
      account &&
      id &&
      items.some((one) => one.id === id && one.status === "pending")
    ) {
      drop(account, id);
      listeners.forEach((listener) => listener());
    }
  };

  let transaction: WalletTransaction | undefined;
  if (request && unsent)
    transaction = {
      title: request.title,
      detail: request.detail,
      ...unsent,
      retry,
      dismiss: () => dismiss(own?.id),
    };
  else if (account && item) {
    const allow = item.id === own?.id ? request?.allow : undefined;
    transaction = {
      title: item.title,
      detail: item.detail,
      status: item.status,
      sentAt: item.sentAt,
      explorerUrl: item.sent.explorerUrl,
      error: item.message ? { message: item.message } : undefined,
      ...(allow && {
        allow: {
          token: allow.token,
          amount: allow.amount,
          step: "done" as const,
        },
      }),
      retry: item.id === own?.id ? retry : undefined,
      dismiss: () => dismiss(item.id),
    };
  }

  return {
    transaction,
    activity: items.map(
      ({ id, title, detail, status, sentAt, sent }): WalletActivity => ({
        id,
        title,
        detail,
        status,
        sentAt,
        explorerUrl: sent.explorerUrl,
      }),
    ),
    start: (request: Request<Sent>) => void start(request),
  };
}
