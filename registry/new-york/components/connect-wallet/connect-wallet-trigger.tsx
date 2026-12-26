"use client";

import type { RefObject } from "react";
import { Check, CircleAlert, RotateCw, Signature, Wallet } from "lucide-react";
import { cn } from "@/lib/utils";
import { Spinner, WalletLogo, type WalletOption } from "./connect-wallet-parts";

export function Trigger({
  buttonRef,
  logoRef,
  status,
  text,
  connectedName,
  balance,
  showBalance,
  buttonIcon,
  sending,
  busy,
  sendingNow,
  hasLogo,
  switching,
  flightLanding,
  wallet,
  returning,
  primary,
  className,
  disabled,
  onClick,
  style,
}: {
  buttonRef: RefObject<HTMLButtonElement | null>;
  logoRef: RefObject<HTMLSpanElement | null>;
  status: string;
  text: string;
  connectedName?: string;
  balance?: string;
  showBalance: boolean;
  buttonIcon: boolean;
  sending?: string;
  busy: boolean;
  sendingNow: boolean;
  hasLogo: boolean;
  switching: boolean;
  flightLanding: boolean;
  wallet?: WalletOption;
  returning?: Omit<WalletOption, "id">;
  primary: boolean;
  className?: string;
  disabled: boolean;
  onClick: () => void;
  style: React.CSSProperties;
}) {
  const balanceVisible =
    showBalance && status === "connected" && balance && !sending;
  return (
    <button
      ref={buttonRef}
      type="button"
      data-connect-wallet=""
      disabled={disabled}
      aria-busy={busy || sendingNow || status === "checking"}
      aria-haspopup={status === "wrong-network" ? undefined : "dialog"}
      aria-label={
        status === "connected" && !sending
          ? `Wallet ${connectedName ?? text}, open details`
          : undefined
      }
      onClick={onClick}
      style={style}
      className={cn(
        "focus-visible:ring-ring focus-visible:ring-offset-background inline-flex h-11 items-center justify-center overflow-hidden rounded-[calc(var(--cw-radius)*0.46875)] px-4 text-[15px] font-medium tracking-[-0.01em] whitespace-nowrap tabular-nums transition-[scale,background-color,color,opacity] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] outline-none focus-visible:ring-2 focus-visible:ring-offset-2 active:scale-[0.97] [&_svg]:shrink-0",
        hasLogo || status === "error"
          ? "bg-card text-card-foreground inset-ring-border [@media(hover:hover)]:hover:bg-muted inset-ring"
          : primary
            ? "bg-(--cw-primary) text-(--cw-on-primary)"
            : "bg-foreground text-background",
        hasLogo ? "gap-2.5 pl-2" : buttonIcon ? "gap-2 pl-3.5" : "gap-2 px-4",
        status === "checking" && "opacity-50",
        className,
      )}
    >
      {hasLogo && !(switching && status !== "wrong-network") ? (
        <span className="relative">
          <span
            ref={logoRef}
            className={cn("block size-7", flightLanding && "invisible")}
          >
            <WalletLogo
              wallet={returning ? { ...returning, id: "" } : wallet}
              className="size-full text-sm"
            />
          </span>
          {status === "wrong-network" ? (
            <span className="border-card absolute -top-1 -right-1 size-3 rounded-full border-2 bg-amber-500" />
          ) : null}
        </span>
      ) : null}
      {busy ? (
        <Spinner />
      ) : hasLogo ? null : status === "error" ? (
        <RotateCw className="text-destructive size-[18px]" />
      ) : status === "needs-signature" ? (
        <Signature className="size-5" />
      ) : buttonIcon ? (
        <Wallet className="size-[18px]" />
      ) : null}
      <span className="max-w-44 truncate">{text}</span>
      {balanceVisible ? (
        <span className="text-muted-foreground ml-0.5 tabular-nums">
          {balance}
        </span>
      ) : null}
      {sendingNow ? (
        <Spinner />
      ) : sending === "success" ? (
        <Check className="size-4 text-green-600 dark:text-green-500" />
      ) : sending ? (
        <CircleAlert className="text-destructive size-4" />
      ) : null}
    </button>
  );
}
