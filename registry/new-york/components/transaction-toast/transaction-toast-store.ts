"use client";

import { useSyncExternalStore } from "react";

export type StepStatus = "pending" | "active" | "done" | "failed";

export type TxStep = {
  /** Stable step id used to address updates. */
  id: string;
  /** Step label shown in the timeline. */
  label: string;
  /** Optional detail line under the label. */
  detail?: string;
  /** Current step status. */
  status: StepStatus;
  /** Transaction hash, shown as an explorer link when set. */
  hash?: string;
  /** Custom explorer URL for the hash. */
  explorerUrl?: string;
  /** In-flight progress, shown as a bar. */
  progress?: { current: number; total: number; label?: string };
  /** Step duration in ms, shown once done. */
  durationMs?: number;
  /** Timestamp the step started, in ms. */
  startedAt?: number;
};

export type TxStatus = "signing" | "pending" | "success" | "failed";

export type TxFailure = {
  /** Failure message shown to the user. */
  message: string;
  /** Where funds are held, shown when a refund is due. */
  fundsAt?: string;
  /** Retry action for the failed step. */
  onRetry?: () => void | Promise<void>;
  /** Withdraw action for the failed step. */
  onWithdraw?: () => void | Promise<void>;
};

export type TxToastData = {
  /** Stable toast id. */
  id: string;
  /** Toast title shown in the header. */
  title: string;
  /** Optional subtitle under the title. */
  subtitle?: string;
  /** Asset logo shown left of the title. */
  icon?: string;
  /** Chains shown as chips under the body. */
  chains?: { name: string; color: string; icon?: string }[];
  /** Timeline steps. */
  steps: TxStep[];
  /** Overall toast status. */
  status: TxStatus;
  /** Estimated time to completion in ms. */
  etaMs?: number;
  /** Timestamp the toast started, in ms. */
  startedAt: number;
  /** Fee shown under the status row. */
  fee?: string;
  /** Amount paid, shown when set. */
  paid?: string;
  /** Failure block shown when a step failed. */
  failure?: TxFailure;
  /** Opaque metadata persisted across reloads. Must be JSON-serializable. */
  meta?: Record<string, unknown>;
};

export type TxToastInput = {
  /** Optional stable id; auto-generated when omitted. */
  id?: string;
  /** Toast title. */
  title: string;
  /** Optional subtitle. */
  subtitle?: string;
  /** Asset logo URL. */
  icon?: string;
  /** Chains shown as chips. */
  chains?: { name: string; color: string; icon?: string }[];
  /** Initial steps; all start pending except the first. */
  steps: { id: string; label: string; detail?: string }[];
  /** Estimated time to completion in ms. */
  etaMs?: number;
  /** Amount paid. */
  paid?: string;
  /** Fee. */
  fee?: string;
  /** Opaque metadata persisted across reloads. Must be JSON-serializable. */
  meta?: Record<string, unknown>;
};

export type TxToastHandle = {
  /** Toast id. */
  id: string;
  /** Patches a step by id (`id` and `status` are stripped from the patch). */
  update: (
    stepId: string,
    patch: Partial<Omit<TxStep, "id" | "status">>,
  ) => void;
  /** Advances to the next step. */
  next: (patch?: Partial<TxStep>) => void;
  /** Marks a step failed with a failure block. */
  fail: (stepId: string, failure: TxFailure) => void;
  /** Dismisses the toast. */
  dismiss: () => void;
};

type TxStoreState = {
  toasts: TxToastData[];
  queue: TxToastData[];
  expandedId: string | null;
  announcement: string;
  // Bumped per announcement so identical text is read again.
  announced: number;
};

const MAX_VISIBLE = 3;
const AUTO_DISMISS_MS = 4000;

const listeners = new Set<() => void>();
const timers = new Map<string, ReturnType<typeof setTimeout>>();
const emptyState: TxStoreState = {
  toasts: [],
  queue: [],
  expandedId: null,
  announcement: "",
  announced: 0,
};

let state: TxStoreState = emptyState;
let sequence = 0;
let instanceSequence = 0;
const instanceTokens = new Map<string, number>();
// Bumped on every step transition so a stale retry can't restore its failure.
const stepTransitions = new Map<string, number>();
const bumpStep = (id: string) =>
  stepTransitions.set(id, (stepTransitions.get(id) ?? 0) + 1).get(id)!;
let hydrated = false;

const STORAGE_KEY = "kick-tx-toasts";
const PERSIST_TTL_MS = 24 * 60 * 60 * 1000;

function isPersistedToast(value: unknown): value is TxToastData {
  if (!value || typeof value !== "object") return false;
  const toast = value as Partial<TxToastData>;
  const statuses: TxStatus[] = ["signing", "pending", "success", "failed"];
  const stepStatuses: StepStatus[] = ["pending", "active", "done", "failed"];
  return (
    typeof toast.id === "string" &&
    typeof toast.title === "string" &&
    Array.isArray(toast.steps) &&
    toast.steps.every(
      (step) =>
        !!step &&
        typeof step === "object" &&
        typeof step.id === "string" &&
        typeof step.label === "string" &&
        stepStatuses.includes(step.status),
    ) &&
    statuses.includes(toast.status as TxStatus) &&
    typeof toast.startedAt === "number"
  );
}

function readPersisted(): { toasts: TxToastData[]; queue: TxToastData[] } {
  if (typeof window === "undefined") return { toasts: [], queue: [] };
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return { toasts: [], queue: [] };
    const parsed = JSON.parse(raw) as { toasts?: unknown; queue?: unknown };
    const cutoff = Date.now() - PERSIST_TTL_MS;
    const restore = (value: unknown) =>
      (Array.isArray(value) ? value : [])
        .filter(isPersistedToast)
        .filter(
          (toast) => toast.status !== "success" && toast.startedAt >= cutoff,
        );
    return { toasts: restore(parsed?.toasts), queue: restore(parsed?.queue) };
  } catch {
    return { toasts: [], queue: [] };
  }
}

function persist() {
  if (typeof window === "undefined") return;
  try {
    const keep = (toast: TxToastData) => toast.status !== "success";
    const serializable = (items: TxToastData[]) =>
      items.filter(keep).filter((toast) => {
        try {
          JSON.stringify(toast);
          return true;
        } catch {
          return false;
        }
      });
    window.localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        // Failure callbacks are functions, so JSON drops them.
        toasts: serializable(state.toasts),
        queue: serializable(state.queue),
      }),
    );
  } catch {
    // Storage may be unavailable (private mode, quota).
  }
}

function emit() {
  listeners.forEach((listener) => listener());
}

function setState(next: TxStoreState) {
  state = next;
  emit();
  if (hydrated) persist();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

const getSnapshot = () => state;
const getServerSnapshot = () => emptyState;

export function useTxStore() {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}

function clearTimer(id: string) {
  const timer = timers.get(id);
  if (timer) clearTimeout(timer);
  timers.delete(id);
}

function scheduleDismiss(id: string) {
  clearTimer(id);
  if (!state.toasts.some((toast) => toast.id === id)) return;
  const timer = setTimeout(() => {
    timers.delete(id);
    if (state.expandedId === id) return;
    dismissToast(id);
  }, AUTO_DISMISS_MS);
  timers.set(id, timer);
}

function locate(id: string): { toast: TxToastData; visible: boolean } | null {
  const visibleToast = state.toasts.find((toast) => toast.id === id);
  if (visibleToast) return { toast: visibleToast, visible: true };
  const queuedToast = state.queue.find((toast) => toast.id === id);
  if (queuedToast) return { toast: queuedToast, visible: false };
  return null;
}

function announce(text?: string) {
  return text ? { announcement: text, announced: state.announced + 1 } : {};
}

function mutateToast(
  id: string,
  updater: (toast: TxToastData) => TxToastData,
  announcement?: string,
) {
  const visibleIndex = state.toasts.findIndex((toast) => toast.id === id);
  if (visibleIndex !== -1) {
    const updated = updater(state.toasts[visibleIndex]);
    const toasts = [...state.toasts];
    toasts[visibleIndex] = updated;
    setState({ ...state, toasts, ...announce(announcement) });
    return updated;
  }

  const queuedIndex = state.queue.findIndex((toast) => toast.id === id);
  if (queuedIndex !== -1) {
    const updated = updater(state.queue[queuedIndex]);
    const queue = [...state.queue];
    queue[queuedIndex] = updated;
    setState({ ...state, queue, ...announce(announcement) });
    return updated;
  }

  return null;
}

function addToast(toast: TxToastData) {
  instanceSequence += 1;
  instanceTokens.set(toast.id, instanceSequence);
  const visible = state.toasts.length < MAX_VISIBLE;
  setState({
    ...state,
    toasts: visible ? [...state.toasts, toast] : state.toasts,
    queue: visible ? state.queue : [...state.queue, toast],
    ...announce(
      visible
        ? (toast.steps.find((step) => step.status === "active")?.label ??
            toast.title)
        : undefined,
    ),
  });
}

export function dismissToast(id: string) {
  clearTimer(id);
  if (!locate(id)) return;
  instanceTokens.delete(id);
  stepTransitions.delete(id);
  const wasVisible = state.toasts.some((toast) => toast.id === id);
  let toasts = state.toasts.filter((toast) => toast.id !== id);
  const queue = state.queue.filter((toast) => toast.id !== id);
  const expandedId = state.expandedId === id ? null : state.expandedId;

  let promoted: TxToastData | null = null;
  if (wasVisible && toasts.length < MAX_VISIBLE && queue.length > 0) {
    promoted = queue.shift() ?? null;
    if (promoted) toasts = [...toasts, promoted];
  }

  setState({
    ...state,
    toasts,
    queue,
    expandedId,
    ...announce(
      promoted
        ? promoted.status === "failed"
          ? `Failed at ${promoted.steps.find((step) => step.status === "failed")?.label ?? promoted.title}`
          : promoted.steps.find((step) => step.status === "active")?.label
        : undefined,
    ),
  });

  if (promoted?.status === "success") scheduleDismiss(promoted.id);
}

export function setExpandedToast(id: string | null) {
  const previous = state.expandedId;
  if (previous && previous !== id) {
    const previousToast = state.toasts.find((toast) => toast.id === previous);
    if (previousToast?.status === "success") scheduleDismiss(previous);
  }
  if (id) clearTimer(id);
  setState({ ...state, expandedId: id });
}

function retryStep(id: string, stepId: string) {
  clearTimer(id);
  const found = locate(id);
  if (!found) return;
  const step = found.toast.steps.find((item) => item.id === stepId);
  const now = Date.now();
  bumpStep(id);
  mutateToast(
    id,
    (current) => ({
      ...current,
      status: "pending",
      failure: undefined,
      steps: current.steps.map((item) =>
        item.id === stepId
          ? { ...item, status: "active", startedAt: now, progress: undefined }
          : item,
      ),
    }),
    found.visible && step ? `Retrying ${step.label}` : undefined,
  );
}

function failToast(
  id: string,
  stepId: string,
  failure: TxFailure,
  token: number,
) {
  clearTimer(id);
  const found = locate(id);
  const failedStep = found?.toast.steps.find((step) => step.id === stepId);

  const wrapped: TxFailure = { ...failure };
  let failedSnapshot: TxToastData | null = null;
  const restoreFailure = (attempt: number) => {
    const failed = failedSnapshot;
    const current = locate(id);
    if (
      instanceTokens.get(id) !== token ||
      stepTransitions.get(id) !== attempt ||
      !current ||
      !failed
    )
      return;
    bumpStep(id);
    const label = current.toast.steps.find((step) => step.id === stepId)?.label;
    mutateToast(
      id,
      (toast) => ({
        ...toast,
        status: "failed",
        failure: failed.failure,
        steps: toast.steps.map((step) =>
          step.id === stepId ? { ...step, status: "failed" } : step,
        ),
      }),
      current.visible && label ? `Failed at ${label}` : undefined,
    );
  };
  // Shared so Retry can't start while a withdrawal is still pending.
  let withdrawing = false;
  if (failure.onRetry) {
    wrapped.onRetry = async () => {
      if (withdrawing || instanceTokens.get(id) !== token) return;
      retryStep(id, stepId);
      const attempt = stepTransitions.get(id);
      if (attempt === undefined || !locate(id)) return;
      try {
        await failure.onRetry?.();
      } catch {
        restoreFailure(attempt);
      }
    };
  }
  if (failure.onWithdraw) {
    wrapped.onWithdraw = async () => {
      if (withdrawing || instanceTokens.get(id) !== token) return;
      withdrawing = true;
      try {
        await failure.onWithdraw?.();
        if (instanceTokens.get(id) === token) dismissToast(id);
      } catch {
        // Keep the failed toast and its actions available for another attempt.
      } finally {
        withdrawing = false;
      }
    };
  }

  if (found) bumpStep(id);
  failedSnapshot = mutateToast(
    id,
    (current) => ({
      ...current,
      status: "failed",
      failure: wrapped,
      steps: current.steps.map((step) =>
        step.id === stepId
          ? { ...step, status: "failed", progress: undefined }
          : step,
      ),
    }),
    found?.visible && failedStep ? `Failed at ${failedStep.label}` : undefined,
  );
}

function nextStep(id: string, patch?: Partial<TxStep>) {
  const found = locate(id);
  // A failed toast only moves again after retryStep restores it.
  if (!found || found.toast.status === "failed") return;
  const toast = found.toast;

  const activeIndex = toast.steps.findIndex((step) => step.status === "active");

  if (activeIndex === -1) {
    const pendingIndex = toast.steps.findIndex(
      (step) => step.status === "pending",
    );
    if (pendingIndex === -1) return;
    const pending = toast.steps[pendingIndex];
    const now = Date.now();
    bumpStep(id);
    mutateToast(
      id,
      (current) => ({
        ...current,
        status: current.status === "signing" ? "pending" : current.status,
        steps: current.steps.map((step, index) =>
          index === pendingIndex
            ? { ...step, status: "active", startedAt: now }
            : step,
        ),
      }),
      found.visible ? pending.label : undefined,
    );
    return;
  }

  const following = toast.steps[activeIndex + 1];
  const isLast = activeIndex === toast.steps.length - 1;
  const now = Date.now();
  bumpStep(id);

  const updated = mutateToast(
    id,
    (current) => ({
      ...current,
      status: isLast
        ? "success"
        : current.status === "signing"
          ? "pending"
          : current.status,
      steps: current.steps.map((step, index) => {
        if (index === activeIndex) {
          const durationMs =
            patch?.durationMs ??
            step.durationMs ??
            (step.startedAt ? now - step.startedAt : undefined);
          return { ...step, ...patch, status: "done", durationMs };
        }
        if (index === activeIndex + 1)
          return { ...step, status: "active", startedAt: now };
        return step;
      }),
    }),
    found.visible
      ? isLast
        ? toast.steps[toast.steps.length - 1]?.label
        : following?.label
      : undefined,
  );

  if (!updated) return;
  if (updated.status === "success") scheduleDismiss(id);
}

function createHandle(id: string): TxToastHandle {
  const token = instanceTokens.get(id);
  const current = () => token !== undefined && instanceTokens.get(id) === token;
  return {
    id,
    update: (stepId, patch) => {
      if (!current()) return;
      const safePatch = { ...patch } as Partial<TxStep>;
      delete safePatch.id;
      delete safePatch.status;
      mutateToast(id, (current) => ({
        ...current,
        steps: current.steps.map((step) =>
          step.id === stepId ? { ...step, ...safePatch } : step,
        ),
      }));
    },
    next: (patch) => {
      if (current()) nextStep(id, patch);
    },
    fail: (stepId, failure) => {
      if (current()) failToast(id, stepId, failure, token!);
    },
    dismiss: () => {
      if (current()) dismissToast(id);
    },
  };
}

export function getTxToastHandle(id: string): TxToastHandle | null {
  return locate(id) ? createHandle(id) : null;
}

export function hydrateTxToasts(): TxToastData[] {
  if (hydrated) return [];
  hydrated = true;
  const persisted = readPersisted();
  const live = new Set(
    [...state.toasts, ...state.queue].map((toast) => toast.id),
  );
  const restored = [...persisted.toasts, ...persisted.queue].filter(
    (toast) => !live.has(toast.id),
  );
  restored.forEach((toast) => {
    instanceSequence += 1;
    instanceTokens.set(toast.id, instanceSequence);
  });
  // Restored toasts go first; any created before hydration follow.
  const all = [...restored, ...state.toasts, ...state.queue];
  // Queued toasts wait; dismissToast reschedules success when promoted.
  all.slice(MAX_VISIBLE).forEach((toast) => clearTimer(toast.id));
  setState({
    ...state,
    toasts: all.slice(0, MAX_VISIBLE),
    queue: all.slice(MAX_VISIBLE),
  });
  return restored;
}

export function txToast(input: TxToastInput): TxToastHandle {
  if (input.steps.length === 0)
    throw new Error("txToast needs at least one step");
  if (input.id && locate(input.id)) return createHandle(input.id);

  let id = input.id;
  if (!id) {
    do {
      sequence += 1;
      // Time-based so a new id never matches one saved before a reload.
      id = `tx-${Date.now().toString(36)}-${sequence}`;
    } while (locate(id));
  }
  const now = Date.now();
  const first = input.steps[0];
  const startsWithSignature = first
    ? first.id === "sign" || /^sign\b/i.test(first.label)
    : false;

  const steps: TxStep[] = input.steps.map((step, index) => ({
    ...step,
    status: index === 0 ? "active" : "pending",
    startedAt: index === 0 ? now : undefined,
  }));

  const toast: TxToastData = {
    id,
    title: input.title,
    subtitle: input.subtitle,
    icon: input.icon,
    chains: input.chains,
    steps,
    status: startsWithSignature ? "signing" : "pending",
    etaMs: input.etaMs,
    startedAt: now,
    paid: input.paid,
    fee: input.fee,
    meta: input.meta,
  };

  addToast(toast);

  return createHandle(id);
}
