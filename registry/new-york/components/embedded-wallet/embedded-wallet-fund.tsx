"use client";

import type { Dispatch, RefObject, SetStateAction } from "react";
import { AnimatePresence, motion } from "motion/react";
import {
  Check,
  ChevronDown,
  Loader2,
  QrCode as QrCodeIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";
import {
  MenuPanel,
  NetworkLogo,
  PageHeader,
  PrimaryCopyButton,
  QrCard,
  TokenLogo,
} from "./embedded-wallet-parts";
import { menuItem, type FundOption } from "./embedded-wallet-utils";

export function EmbeddedWalletFund({
  fundOption,
  fundOptions,
  fundMenuOpen,
  setFundMenuOpen,
  selectFundOption,
  menuTriggerRef,
  reducedMotion,
  showFundQr,
  setShowFundQr,
  fundStatus,
  onBuy,
  onBack,
  onClose,
}: {
  fundOption?: FundOption;
  fundOptions?: FundOption[];
  fundMenuOpen: boolean;
  setFundMenuOpen: Dispatch<SetStateAction<boolean>>;
  selectFundOption: (option: FundOption) => void;
  menuTriggerRef: RefObject<HTMLElement | null>;
  reducedMotion: boolean;
  showFundQr: boolean;
  setShowFundQr: Dispatch<SetStateAction<boolean>>;
  fundStatus?: "idle" | "watching" | "received";
  onBuy?: () => void;
  onBack: () => void;
  onClose?: () => void;
}) {
  const fundOptionCount = fundOptions?.length ?? 0;

  const fundBody = fundOption ? (
    <div className="flex min-h-0 flex-1 [scrollbar-width:none] flex-col gap-3 overflow-y-auto overscroll-contain px-4 pb-3 [&::-webkit-scrollbar]:hidden">
      <div className="bg-background/70 border-border/60 relative rounded-[22px] border p-4 text-sm dark:border-white/[0.06] dark:bg-white/[0.04]">
        <p className="text-muted-foreground">Arrives as</p>
        <div className="mt-2 grid grid-cols-2 gap-2">
          <button
            type="button"
            aria-expanded={fundMenuOpen}
            onClick={(event) => {
              menuTriggerRef.current = event.currentTarget;
              setFundMenuOpen((open) => !open);
            }}
            className="bg-card focus-visible:ring-ring flex h-11 items-center gap-2 rounded-2xl px-3 text-sm font-medium shadow-sm transition-[transform,background-color] duration-150 ease-out focus-visible:ring-2 focus-visible:outline-none active:scale-[0.97] dark:bg-white/10"
          >
            <TokenLogo
              symbol={fundOption.token.symbol}
              logo={fundOption.token.logo}
              className="size-6"
            />
            <span className="min-w-0 truncate">{fundOption.token.symbol}</span>
            {fundOptionCount > 1 ? (
              <ChevronDown
                className={cn(
                  "text-muted-foreground ml-auto size-4 shrink-0 transition-transform duration-200 ease-[cubic-bezier(0.32,0.72,0,1)] motion-reduce:transition-none",
                  fundMenuOpen && "rotate-180",
                )}
                aria-hidden
              />
            ) : null}
          </button>
          <button
            type="button"
            aria-expanded={fundMenuOpen}
            onClick={(event) => {
              menuTriggerRef.current = event.currentTarget;
              setFundMenuOpen((open) => !open);
            }}
            className="bg-card focus-visible:ring-ring flex h-11 items-center gap-2 rounded-2xl px-3 text-sm font-medium shadow-sm transition-[transform,background-color] duration-150 ease-out focus-visible:ring-2 focus-visible:outline-none active:scale-[0.97] dark:bg-white/10"
          >
            <NetworkLogo network={fundOption.network} className="size-6" />
            <span className="min-w-0 truncate">{fundOption.network.name}</span>
            {fundOptionCount > 1 ? (
              <ChevronDown
                className={cn(
                  "text-muted-foreground ml-auto size-4 shrink-0 transition-transform duration-200 ease-[cubic-bezier(0.32,0.72,0,1)] motion-reduce:transition-none",
                  fundMenuOpen && "rotate-180",
                )}
                aria-hidden
              />
            ) : null}
          </button>
        </div>
        <dl className="border-border/60 mt-4 grid grid-cols-3 border-t pt-3 dark:border-white/[0.06]">
          {[
            ["Fee", fundOption.fee ?? "\u2014"],
            [
              "Ready in",
              fundOption.eta ? `\u2248 ${fundOption.eta}` : "\u2014",
            ],
            ["Minimum", fundOption.minimum ?? "\u2014"],
          ].map(([label, value], index) => (
            <div
              key={label}
              className={cn(
                "flex min-w-0 flex-col-reverse gap-0.5",
                index > 0 &&
                  "border-border/60 border-l pl-3 dark:border-white/[0.06]",
              )}
            >
              <dt className="text-muted-foreground text-[11px]">{label}</dt>
              <dd
                className={cn(
                  "truncate font-medium tabular-nums",
                  label === "Minimum" &&
                    fundOption.minimum &&
                    "text-amber-700 dark:text-amber-400",
                )}
              >
                {value}
              </dd>
            </div>
          ))}
        </dl>
        <AnimatePresence>
          {fundMenuOpen ? (
            <MenuPanel reducedMotion={reducedMotion} className="inset-x-0">
              {fundOptions?.map((option) => (
                <button
                  key={option.id}
                  type="button"
                  onClick={() => {
                    selectFundOption(option);
                    menuTriggerRef.current?.focus();
                  }}
                  className={menuItem}
                >
                  <span className="flex shrink-0 items-center -space-x-1.5">
                    <TokenLogo
                      symbol={option.token.symbol}
                      logo={option.token.logo}
                      className="ring-card size-6 rounded-full ring-2"
                    />
                    <NetworkLogo
                      network={option.network}
                      className="ring-card size-6 rounded-full ring-2"
                    />
                  </span>
                  <span className="min-w-0 flex-1 truncate text-sm font-medium">
                    {option.token.symbol} on {option.network.name}
                  </span>
                  {option.id === fundOption.id ? (
                    <Check className="size-4 shrink-0" aria-hidden />
                  ) : null}
                </button>
              ))}
            </MenuPanel>
          ) : null}
        </AnimatePresence>
      </div>

      <div className="bg-background/70 border-border/60 rounded-[22px] border p-4 dark:border-white/[0.06] dark:bg-white/[0.04]">
        <div className="flex items-start gap-3">
          <p className="min-w-0 flex-1 self-center font-mono text-sm text-balance break-all">
            {fundOption.address}
          </p>
          <button
            type="button"
            aria-pressed={showFundQr}
            aria-label={showFundQr ? "Hide QR code" : "Show QR code"}
            title={showFundQr ? "Hide QR code" : "Show QR code"}
            onClick={() => setShowFundQr((shown) => !shown)}
            className="bg-card focus-visible:ring-ring grid size-10 shrink-0 place-items-center rounded-xl shadow-sm transition-[transform,background-color] duration-150 ease-out focus-visible:ring-2 focus-visible:outline-none active:scale-[0.97] dark:bg-white/10"
          >
            <QrCodeIcon className="size-4" aria-hidden />
          </button>
        </div>
        <AnimatePresence initial={false}>
          {showFundQr ? (
            <motion.div
              key="qr"
              initial={
                reducedMotion ? { opacity: 0 } : { height: 0, opacity: 0 }
              }
              animate={
                reducedMotion ? { opacity: 1 } : { height: "auto", opacity: 1 }
              }
              exit={
                reducedMotion
                  ? { opacity: 0 }
                  : {
                      height: 0,
                      opacity: 0,
                      transition: { type: "spring", bounce: 0, duration: 0.24 },
                    }
              }
              transition={
                reducedMotion
                  ? { duration: 0.15 }
                  : { type: "spring", bounce: 0, duration: 0.32 }
              }
              className="overflow-hidden"
            >
              <div className="mt-4 flex flex-col items-center">
                <QrCard
                  value={fundOption.address}
                  size={136}
                  network={fundOption.network}
                />
              </div>
            </motion.div>
          ) : null}
        </AnimatePresence>
        {fundStatus === "watching" || fundStatus === "received" ? (
          <p
            aria-live="polite"
            className={cn(
              "mt-3 flex items-center justify-center gap-1.5 text-xs",
              fundStatus === "received"
                ? "font-medium text-emerald-600 dark:text-emerald-400"
                : "text-muted-foreground",
            )}
          >
            {fundStatus === "received" ? (
              <>
                <Check className="size-3.5" aria-hidden />
                Deposit received
              </>
            ) : (
              <>
                <Loader2
                  className="size-3.5 animate-spin motion-reduce:animate-none"
                  aria-hidden
                />
                Watching for your deposit{"\u2026"}
              </>
            )}
          </p>
        ) : null}
      </div>
    </div>
  ) : null;

  const fundFooter = fundOption ? (
    <div className="flex flex-col gap-2 px-4 pt-2 pb-4">
      <PrimaryCopyButton
        address={fundOption.address}
        reducedMotion={reducedMotion}
      />
      {onBuy ? (
        <button
          type="button"
          onClick={onBuy}
          className="text-muted-foreground hover:text-foreground focus-visible:ring-ring self-center rounded-md text-xs underline-offset-2 transition-colors hover:underline focus-visible:ring-2 focus-visible:outline-none"
        >
          Buy with card instead
        </button>
      ) : null}
    </div>
  ) : null;

  return (
    <>
      <PageHeader
        title="Deposit funds"
        subtitle="From an exchange or another chain"
        onBack={onBack}
        onClose={onClose}
      />
      {fundBody}
      {fundFooter}
    </>
  );
}
