"use client";

import { motion } from "motion/react";
import { cn } from "@/lib/utils";
import {
  NetworkLogo,
  PageHeader,
  PrimaryCopyButton,
  QrCard,
} from "./embedded-wallet-parts";
import { surfaceBorder, type WalletAccount } from "./embedded-wallet-utils";

// Pick a wallet, then show its address as a QR code to be paid.
export function EmbeddedWalletReceive({
  receiveWallet,
  receivable,
  reducedMotion,
  setReceiveWalletId,
  onBack,
  onClose,
}: {
  receiveWallet: WalletAccount;
  receivable: WalletAccount[];
  reducedMotion: boolean;
  setReceiveWalletId: (id: string) => void;
  onBack: () => void;
  onClose?: () => void;
}) {
  const receiveBody = (
    <div className="flex min-h-0 flex-1 [scrollbar-width:none] flex-col gap-3 overflow-y-auto overscroll-contain px-4 pb-3 [&::-webkit-scrollbar]:hidden">
      {receivable.length > 1 ? (
        <div
          role="radiogroup"
          aria-label="Receive to"
          onKeyDown={(event) => {
            const step =
              event.key === "ArrowRight" || event.key === "ArrowDown"
                ? 1
                : event.key === "ArrowLeft" || event.key === "ArrowUp"
                  ? -1
                  : 0;
            if (!step) return;
            event.preventDefault();
            const index = receivable.findIndex(
              (wallet) => wallet.id === receiveWallet.id,
            );
            const next =
              receivable[
                (index + step + receivable.length) % receivable.length
              ];
            setReceiveWalletId(next.id);
            Array.from(
              event.currentTarget.querySelectorAll<HTMLElement>(
                "[data-wallet]",
              ),
            )
              .find((el) => el.dataset.wallet === next.id)
              ?.focus();
          }}
          className={cn(
            "bg-background/70 grid auto-cols-fr grid-flow-col gap-1 rounded-full p-[3px] dark:bg-white/[0.05]",
            surfaceBorder,
          )}
        >
          {receivable.map((wallet) => {
            const active = wallet.id === receiveWallet.id;
            return (
              <button
                key={wallet.id}
                type="button"
                role="radio"
                aria-checked={active}
                tabIndex={active ? 0 : -1}
                data-wallet={wallet.id}
                onClick={() => setReceiveWalletId(wallet.id)}
                className={cn(
                  "relative flex h-9 items-center justify-center gap-1.5 rounded-full text-sm font-medium transition-colors",
                  active
                    ? "text-foreground"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                {active ? (
                  <motion.span
                    layoutId="receive-wallet-pill"
                    transition={
                      reducedMotion
                        ? { duration: 0 }
                        : { bounce: 0, duration: 0.3 }
                    }
                    className="bg-card absolute inset-0 rounded-full shadow-sm dark:bg-white/10"
                  />
                ) : null}
                <NetworkLogo
                  network={wallet.network}
                  className="relative size-4"
                />
                <span className="relative truncate">{wallet.network.name}</span>
              </button>
            );
          })}
        </div>
      ) : null}

      <div className="bg-background/70 border-border/60 flex flex-1 flex-col items-center justify-center rounded-[22px] border p-5 dark:border-white/[0.06] dark:bg-white/[0.04]">
        <QrCard
          value={receiveWallet.address}
          size={168}
          network={receiveWallet.network}
        />
        <p className="mt-4 w-full text-center font-mono text-sm text-balance break-all">
          {receiveWallet.address}
        </p>
        <p className="text-muted-foreground mt-1 text-xs">
          Only send {receiveWallet.network.name} assets to this address.
        </p>
      </div>
    </div>
  );

  return (
    <>
      <PageHeader
        title="Receive"
        subtitle={`From another ${receiveWallet.network.name} wallet`}
        onBack={onBack}
        onClose={onClose}
      />
      {receiveBody}
      <div className="px-4 pt-2 pb-4">
        <PrimaryCopyButton
          address={receiveWallet.address}
          reducedMotion={reducedMotion}
        />
      </div>
    </>
  );
}
