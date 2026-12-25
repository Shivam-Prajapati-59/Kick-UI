"use client";

import { Check, ExternalLink, X } from "lucide-react";
import { cn } from "@/lib/utils";
import {
  WalletLogo,
  type WalletOption,
  type WalletTransaction,
} from "./connect-wallet-parts";
import {
  CopyError,
  Detail,
  Heading,
  quiet,
  quietButton,
  softButton,
  solid,
  wideButton,
} from "./connect-wallet-views";

const KEYFRAMES = `
@keyframes connect-wallet-travel{from{transform:translateX(-100%)}to{transform:translateX(100%)}}
@keyframes connect-wallet-beat{from{transform:scale(1);opacity:.5}70%,to{transform:scale(2);opacity:0}}
@keyframes connect-wallet-refuse{20%{transform:translateX(-7px)}45%{transform:translateX(5px)}70%{transform:translateX(-3px)}}`;

const STEPS = ["Approve", "Send", "Confirmed"];
const EASE = "ease-[cubic-bezier(0.32,0.72,0,1)] motion-reduce:transition-none";

/** What is being sent, and how far it got. */
function Ticket({
  transaction,
  wallet,
}: {
  transaction: WalletTransaction;
  wallet?: WalletOption;
}) {
  const { status, title, detail, error, allow } = transaction;
  const steps = allow ? [`Allow ${allow.token}`, "Send", "Confirmed"] : STEPS;
  const failed = status === "error";
  // The step in progress, or the one that failed. Past the end once confirmed.
  const at = allow
    ? status === "success"
      ? steps.length
      : allow.step === "done"
        ? 1
        : 0
    : status === "success"
      ? steps.length
      : status === "confirm" || error?.rejected
        ? 0
        : 1;
  return (
    <div
      className={cn(
        "flex h-[164px] w-[288px] flex-col rounded-[calc(var(--cw-radius)*0.875)] bg-(--cw-paper) p-5 shadow-[0_20px_40px_-24px_color-mix(in_oklab,var(--cw-shadow)_50%,transparent)]",
        failed &&
          "motion-safe:[animation:connect-wallet-refuse_320ms_ease-out]",
      )}
    >
      <style>{KEYFRAMES}</style>
      <div className="flex items-center gap-3">
        <WalletLogo wallet={wallet} className="size-12 text-lg" />
        <div className="min-w-0">
          <p className="truncate text-[17px] leading-[22px] font-medium tracking-[-0.02em] tabular-nums">
            {title}
          </p>
          {detail ? (
            <p className={cn("truncate text-[13px] leading-[18px]", quiet)}>
              {detail}
            </p>
          ) : null}
        </div>
      </div>

      <div aria-hidden="true" className="mt-auto">
        <div className="flex items-center gap-1.5">
          {steps.map((step, index) => {
            const done = index < at;
            const current = index === at;
            return (
              <div
                key={step}
                className={cn("flex items-center gap-1.5", index && "flex-1")}
              >
                {index ? (
                  // The line that leads here fills once the step before is done.
                  <span className="relative h-[3px] flex-1 overflow-hidden rounded-full bg-(--cw-ink)/10">
                    <span
                      className={cn(
                        "absolute inset-0 origin-left rounded-full bg-(--cw-ink) transition-transform duration-[420ms]",
                        EASE,
                        index > at && "scale-x-0",
                      )}
                    />
                    {status === "pending" && index === at + 1 ? (
                      <span className="absolute inset-0 bg-[linear-gradient(90deg,transparent_10%,var(--cw-ink)_85%,transparent)] motion-safe:[animation:connect-wallet-travel_1.3s_cubic-bezier(0.45,0,0.35,1)_infinite] motion-reduce:opacity-40" />
                    ) : null}
                  </span>
                ) : null}
                <span
                  className={cn(
                    "relative grid size-6 shrink-0 place-items-center rounded-full transition-colors delay-150 duration-200 [&_svg]:size-3.5 [&_svg]:stroke-[3]",
                    done && index === steps.length - 1
                      ? "bg-(--cw-accent) text-(--cw-on-accent)"
                      : done || current
                        ? "bg-(--cw-ink) text-(--cw-paper)"
                        : "bg-(--cw-ink)/10",
                  )}
                >
                  {current && !failed ? (
                    <>
                      <span className="absolute inset-0 rounded-full bg-(--cw-ink) opacity-0 motion-safe:[animation:connect-wallet-beat_1.6s_cubic-bezier(0.2,0.6,0.35,1)_infinite]" />
                      <span className="relative size-2 rounded-full bg-(--cw-paper)" />
                    </>
                  ) : done || current ? (
                    <span className="transition-[scale,opacity] delay-150 duration-[240ms] ease-[cubic-bezier(0.23,1,0.32,1)] starting:opacity-0 motion-safe:starting:scale-[0.6]">
                      {done ? <Check /> : <X />}
                    </span>
                  ) : null}
                </span>
              </div>
            );
          })}
        </div>
        <div className="mt-2 grid grid-cols-3 text-xs leading-4 *:nth-2:text-center *:nth-3:text-right">
          {steps.map((step, index) => (
            <span
              key={step}
              className={cn(
                "whitespace-nowrap transition-colors duration-200",
                index <= at ? "font-medium" : quiet,
              )}
            >
              {step}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}

export function Transaction({
  transaction,
  wallet,
  walletName = "your wallet",
  network = "the network",
  slow,
  hint,
  onClose,
}: {
  transaction: WalletTransaction;
  wallet?: WalletOption;
  /** Left out when there is no wallet app to confirm in. */
  walletName?: string;
  network?: string;
  /** The network needs longer than people expect. */
  slow: boolean;
  /** Where to look when the wallet does not show up. */
  hint?: string;
  onClose: () => void;
}) {
  const { status, error, explorerUrl, retry, allow } = transaction;
  const over = status === "success" || status === "error";
  const base = {
    confirm: [`Confirm in ${walletName}`, "Approve it there to continue."],
    pending: slow
      ? [
          "Still processing",
          "This is taking longer than usual. Don’t send it again, it can still go through.",
        ]
      : ["Processing", `You can close this while ${network} confirms it.`],
    success: ["Confirmed", "Your transaction went through."],
    error: error?.rejected
      ? ["Request cancelled", "Nothing was sent."]
      : [
          "Transaction failed",
          error?.message ?? `It didn’t go through on ${network}.`,
        ],
  }[status];
  const [title, text] = (() => {
    if (!allow || status === "success") return base;
    if (status === "error")
      return error?.rejected && allow.step === "done"
        ? [
            "Request cancelled",
            `${allow.token} stays allowed, but nothing else was sent.`,
          ]
        : base;
    if (allow.step === "checking")
      return [
        `Checking ${allow.token}`,
        "Looking up whether it’s already allowed.",
      ];
    if (allow.step === "asking")
      return status === "confirm"
        ? [
            `Allow ${allow.token} in ${walletName}`,
            `The app can then use up to ${allow.amount} ${allow.token}. No tokens move yet.`,
          ]
        : slow
          ? base
          : [
              `Allowing ${allow.token}`,
              `Next, confirm the transaction in ${walletName}.`,
            ];
    return status === "confirm"
      ? [
          `Confirm in ${walletName}`,
          `${allow.token} is allowed. Now confirm the transaction itself.`,
        ]
      : base;
  })();
  return (
    <>
      <div className="grid h-[216px] place-items-center">
        <Ticket transaction={transaction} wallet={wallet} />
      </div>
      <div role="status" className="px-4 pb-7 text-center">
        <div
          key={title}
          className="transition-[translate,opacity] duration-250 ease-[cubic-bezier(0.23,1,0.32,1)] starting:opacity-0 motion-safe:starting:translate-y-1.5"
        >
          <Heading>{title}</Heading>
          <Detail
            waiting={status === "confirm" && allow?.step !== "checking"}
            hint={hint}
          >
            {text}
          </Detail>
        </div>
      </div>
      <div className="grid gap-2">
        {over ? (
          <button
            key={status}
            type="button"
            data-autofocus
            onClick={status === "error" && retry ? retry : onClose}
            className={cn(
              wideButton,
              solid,
              "animate-in fade-in-0 duration-200",
            )}
          >
            {status === "success" ? "Done" : retry ? "Try again" : "Close"}
          </button>
        ) : null}
        {explorerUrl && status !== "confirm" && !error?.rejected ? (
          <a
            href={explorerUrl}
            target="_blank"
            rel="noreferrer"
            className={cn(wideButton, softButton)}
          >
            View on explorer
            <ExternalLink />
          </a>
        ) : null}
        {slow && status === "pending" ? (
          <button
            type="button"
            onClick={() => {
              onClose();
              transaction.dismiss();
            }}
            className={quietButton}
          >
            Stop tracking it
          </button>
        ) : null}
        {status === "error" ? <CopyError error={error} /> : null}
      </div>
    </>
  );
}
