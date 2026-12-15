"use client";

import { useRef, type ReactNode, type RefObject } from "react";
import { AnimatePresence, motion } from "motion/react";
import {
  ArrowDown,
  ArrowDownUp,
  ChevronDown,
  ExternalLink,
  Loader2,
  Trash2,
  Zap,
} from "lucide-react";
import { PixelButton } from "@/components/ui/pixel-button";
import { cn } from "@/lib/utils";
import {
  AddressAvatar,
  MenuPanel,
  NetworkLogo,
  PageHeader,
  SwapLabel,
  TokenLogo,
} from "./embedded-wallet-parts";
import {
  boxLabel,
  chip,
  formatAmount,
  formatUsd,
  menuItem,
  primaryButton,
  sanitizeAmount,
  shortAddress,
  tokenPrice,
  walletTotal,
  type WalletAccount,
  type WalletToken,
} from "./embedded-wallet-utils";

export function EmbeddedWalletSend({
  sendStep,
  token,
  sendTokens,
  fromWallet,
  sendable,
  walletLabel,
  selectFrom,
  openMenu,
  setOpenMenu,
  menuTriggerRef,
  amountText,
  setAmountText,
  inputMode,
  fillMax,
  toggleMode,
  setTokenSymbol,
  usdAmount,
  recipient,
  setRecipient,
  recipientTouched,
  setRecipientTouched,
  recipientOk,
  recipientError,
  trimmedRecipient,
  pasteRecipient,
  draftIdRef,
  tokenAmount,
  feeLabel,
  feeSponsor,
  pending,
  sendError,
  formLabel,
  formDisabled,
  onReview,
  confirmSend,
  reducedMotion,
  onBack,
  onClose,
}: {
  sendStep: "form" | "review" | "sending" | "done";
  token?: WalletToken;
  sendTokens: WalletToken[];
  fromWallet: WalletAccount;
  sendable: WalletAccount[];
  walletLabel: (wallet: WalletAccount) => string;
  selectFrom: (id: string) => void;
  openMenu: "from" | "token" | null;
  setOpenMenu: (menu: "from" | "token" | null) => void;
  menuTriggerRef: RefObject<HTMLElement | null>;
  amountText: string;
  setAmountText: (value: string) => void;
  inputMode: "token" | "usd";
  fillMax: () => void;
  toggleMode: () => void;
  setTokenSymbol: (symbol: string) => void;
  usdAmount: number;
  recipient: string;
  setRecipient: (value: string) => void;
  recipientTouched: boolean;
  setRecipientTouched: (touched: boolean) => void;
  recipientOk: boolean;
  recipientError: string | null;
  trimmedRecipient: string;
  pasteRecipient: (onPasted: () => void) => Promise<void>;
  draftIdRef: RefObject<number>;
  tokenAmount: number;
  feeLabel: ReactNode;
  feeSponsor?: ReactNode;
  pending: {
    from: WalletAccount;
    to: string;
    token: WalletToken;
    amount: number;
    fee: ReactNode;
  } | null;
  sendError: string | null;
  formLabel: string;
  formDisabled: boolean;
  onReview: () => void;
  confirmSend: () => Promise<void>;
  reducedMotion: boolean;
  onBack: () => void;
  onClose?: () => void;
}) {
  const recipientInputRef = useRef<HTMLInputElement | null>(null);
  const recipientCardRef = useRef<HTMLDivElement | null>(null);
  const recipientFocusPending = useRef(false);
  const removeFocusPending = useRef(false);
  const sending = sendStep === "sending";

  const shownLength = amountText.length + (inputMode === "usd" ? 1 : 0);
  const amountSize =
    shownLength <= 7
      ? "text-[40px]"
      : shownLength <= 10
        ? "text-[32px]"
        : "text-[26px]";

  const fromRow = (
    <div className="relative">
      <button
        type="button"
        onClick={(event) => {
          menuTriggerRef.current = event.currentTarget;
          setOpenMenu(openMenu === "from" ? null : "from");
        }}
        aria-expanded={openMenu === "from"}
        className="bg-background/70 hover:bg-background focus-visible:ring-ring border-border/60 flex h-11 w-full items-center gap-2 rounded-2xl border px-3 text-sm transition-[transform,background-color] duration-150 ease-out focus-visible:ring-2 focus-visible:outline-none active:scale-[0.97] dark:border-white/[0.06] dark:bg-white/[0.04] dark:hover:bg-white/[0.08]"
      >
        <span className="text-muted-foreground shrink-0 text-xs">From</span>
        <NetworkLogo network={fromWallet.network} className="size-5" />
        <span className="min-w-0 truncate">{walletLabel(fromWallet)}</span>
        <span className="text-muted-foreground shrink-0 font-mono text-xs">
          {shortAddress(fromWallet.address)}
        </span>
        <span className="text-muted-foreground ml-auto shrink-0 text-xs tabular-nums">
          {formatUsd(walletTotal(fromWallet))}
        </span>
        <ChevronDown
          className={cn(
            "text-muted-foreground size-4 shrink-0 transition-transform duration-200 ease-[cubic-bezier(0.32,0.72,0,1)] motion-reduce:transition-none",
            openMenu === "from" && "rotate-180",
          )}
          aria-hidden
        />
      </button>
      <AnimatePresence>
        {openMenu === "from" ? (
          <MenuPanel reducedMotion={reducedMotion} className="inset-x-0">
            {sendable.map((wallet) => (
              <button
                key={wallet.id}
                type="button"
                onClick={() => {
                  selectFrom(wallet.id);
                  menuTriggerRef.current?.focus();
                }}
                className={menuItem}
              >
                <NetworkLogo network={wallet.network} className="size-7" />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-medium">
                    {walletLabel(wallet)}
                  </span>
                  <span className="text-muted-foreground block font-mono text-xs">
                    {shortAddress(wallet.address)}
                  </span>
                </span>
                <span className="shrink-0 text-xs tabular-nums">
                  {formatUsd(walletTotal(wallet))}
                </span>
              </button>
            ))}
          </MenuPanel>
        ) : null}
      </AnimatePresence>
    </div>
  );

  const amountCard = token ? (
    <div className="bg-background/70 border-border/60 rounded-[22px] border p-4 dark:border-white/[0.06] dark:bg-white/[0.04]">
      <div className="flex items-center justify-between">
        <span className={boxLabel}>You send</span>
        <button type="button" onClick={fillMax} className={chip}>
          Max
        </button>
      </div>
      <div className="mt-2 flex items-center gap-3">
        <div className="flex min-w-0 flex-1 items-center">
          {inputMode === "usd" ? (
            <span className={cn("shrink-0 leading-none", amountSize)}>$</span>
          ) : null}
          <input
            value={amountText}
            onChange={(event) => {
              const next = sanitizeAmount(event.target.value);
              if (next !== null) setAmountText(next);
            }}
            inputMode="decimal"
            placeholder="0"
            aria-label="Amount"
            aria-required="true"
            data-autofocus
            className={cn(
              "placeholder:text-muted-foreground/40 min-w-0 flex-1 bg-transparent font-normal tracking-tight tabular-nums outline-none",
              "leading-none",
              amountSize,
            )}
          />
        </div>
        <div className="relative shrink-0">
          <button
            type="button"
            onClick={(event) => {
              menuTriggerRef.current = event.currentTarget;
              setOpenMenu(openMenu === "token" ? null : "token");
            }}
            aria-expanded={openMenu === "token"}
            aria-label={`Token, ${token.symbol}`}
            className="border-border/60 bg-card hover:bg-background focus-visible:ring-ring flex h-9 items-center gap-2 rounded-full border pr-2 pl-[5px] transition-[transform,background-color] duration-150 ease-out focus-visible:ring-2 focus-visible:outline-none active:scale-[0.97] dark:border-white/[0.08] dark:bg-white/[0.06] dark:hover:bg-white/10"
          >
            <TokenLogo
              symbol={token.symbol}
              logo={token.logo}
              className="size-6"
            />
            <span className="text-sm font-semibold">{token.symbol}</span>
            <ChevronDown
              className={cn(
                "text-muted-foreground size-4 transition-transform duration-200 ease-[cubic-bezier(0.32,0.72,0,1)] motion-reduce:transition-none",
                openMenu === "token" && "rotate-180",
              )}
              aria-hidden
            />
          </button>
          <AnimatePresence>
            {openMenu === "token" ? (
              <MenuPanel
                reducedMotion={reducedMotion}
                className="right-0 w-56 origin-top-right"
              >
                {sendTokens.map((item) => (
                  <button
                    key={item.symbol}
                    type="button"
                    onClick={() => {
                      setTokenSymbol(item.symbol);
                      setAmountText("");
                      setOpenMenu(null);
                      menuTriggerRef.current?.focus();
                    }}
                    className={menuItem}
                  >
                    <TokenLogo
                      symbol={item.symbol}
                      logo={item.logo}
                      className="size-7"
                    />
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm font-medium">
                        {item.symbol}
                      </span>
                      <span className="text-muted-foreground block text-xs tabular-nums">
                        {formatAmount(item.balance)}
                      </span>
                    </span>
                  </button>
                ))}
              </MenuPanel>
            ) : null}
          </AnimatePresence>
        </div>
      </div>
      <div className="text-muted-foreground mt-3 flex items-center justify-between text-xs">
        <button
          type="button"
          onClick={toggleMode}
          className="hover:text-foreground focus-visible:ring-ring flex items-center gap-1 transition-colors focus-visible:ring-2 focus-visible:outline-none"
        >
          <ArrowDownUp className="size-3.5" aria-hidden />
          {inputMode === "token"
            ? `${formatUsd(usdAmount)} USD`
            : `${formatAmount(tokenAmount)} ${token.symbol}`}
        </button>
        <span className="tabular-nums">
          Balance: {formatAmount(token.balance)} {token.symbol}
        </span>
      </div>
    </div>
  ) : (
    <div className="bg-background/70 text-muted-foreground border-border/60 rounded-[22px] border p-6 text-center text-sm dark:border-white/[0.06] dark:bg-white/[0.04]">
      No tokens to send
    </div>
  );

  const formBody = (
    <div className="flex min-h-0 flex-1 [scrollbar-width:none] flex-col gap-2 overflow-y-auto overscroll-contain px-4 pb-3 [&::-webkit-scrollbar]:hidden">
      {sendable.length > 1 ? fromRow : null}
      <div className="relative">
        {amountCard}
        {token ? (
          // Sits centred in the gap between the two cards, as in Swap Panel.
          <span
            aria-hidden
            className="border-border bg-card absolute -bottom-[22px] left-1/2 z-10 grid size-9 -translate-x-1/2 place-items-center rounded-2xl border shadow-sm dark:border-white/10"
          >
            <ArrowDown className="size-4" />
          </span>
        ) : null}
      </div>
      <div
        ref={recipientCardRef}
        className="bg-background/70 border-border/60 rounded-[22px] border p-4 dark:border-white/[0.06] dark:bg-white/[0.04]"
      >
        {recipientOk && recipientTouched ? (
          <div className="flex items-center gap-3">
            <AddressAvatar address={trimmedRecipient} className="size-10" />
            <div className="min-w-0 flex-1">
              <p className="text-muted-foreground text-xs">Unknown recipient</p>
              <p className="truncate font-mono text-sm">
                {shortAddress(trimmedRecipient)}
              </p>
            </div>
            <button
              ref={(button) => {
                if (button && removeFocusPending.current) {
                  removeFocusPending.current = false;
                  button.focus();
                }
              }}
              type="button"
              aria-label="Remove recipient"
              onClick={() => {
                recipientFocusPending.current = true;
                draftIdRef.current += 1;
                setRecipient("");
                setRecipientTouched(false);
              }}
              className="text-muted-foreground hover:text-foreground hover:bg-muted focus-visible:ring-ring grid size-8 shrink-0 place-items-center rounded-full transition-colors focus-visible:ring-2 focus-visible:outline-none"
            >
              <Trash2 className="size-4" aria-hidden />
            </button>
          </div>
        ) : (
          <>
            <span className={boxLabel}>To</span>
            <div className="mt-0.5 flex items-center gap-2">
              <input
                ref={(input) => {
                  recipientInputRef.current = input;
                  if (input && recipientFocusPending.current) {
                    recipientFocusPending.current = false;
                    input.focus();
                  }
                }}
                value={recipient}
                onChange={(event) => {
                  draftIdRef.current += 1;
                  setRecipient(event.target.value);
                  setRecipientTouched(false);
                }}
                onBlur={(event) => {
                  const staysInCard =
                    event.relatedTarget instanceof Node &&
                    recipientCardRef.current?.contains(event.relatedTarget);
                  if (staysInCard) {
                    removeFocusPending.current = true;
                  } else {
                    setRecipientTouched(true);
                  }
                }}
                placeholder={`${fromWallet.network.name} address`}
                spellCheck={false}
                autoComplete="off"
                aria-label={`${fromWallet.network.name} address`}
                aria-required="true"
                className="placeholder:text-muted-foreground/50 h-9 w-full min-w-0 flex-1 bg-transparent font-mono text-base outline-none sm:text-sm"
              />
              <button
                type="button"
                onClick={() =>
                  pasteRecipient(() => {
                    removeFocusPending.current = true;
                  })
                }
                onBlur={(event) => {
                  if (
                    !(event.relatedTarget instanceof Node) ||
                    !recipientCardRef.current?.contains(event.relatedTarget)
                  ) {
                    removeFocusPending.current = false;
                    setRecipientTouched(true);
                  }
                }}
                className={chip}
              >
                Paste
              </button>
            </div>
          </>
        )}
      </div>
      {recipientError ? (
        <p className="px-1 text-xs text-red-600 dark:text-red-400">
          {recipientError}
        </p>
      ) : null}
      <div className="bg-background/70 border-border/60 rounded-[22px] border px-4 py-3 text-sm dark:border-white/[0.06] dark:bg-white/[0.04]">
        <div className="flex items-center gap-2 font-medium">
          <Zap className="size-4 text-amber-500" aria-hidden />
          Transaction details
        </div>
        <div className="mt-3 flex items-center justify-between">
          <span className="text-muted-foreground">Network</span>
          <span className="flex items-center gap-1.5">
            <NetworkLogo network={fromWallet.network} className="size-4" />
            {fromWallet.network.name}
          </span>
        </div>
        <div className="mt-3 flex items-center justify-between">
          <span className="text-muted-foreground">Network fee</span>
          <span className="tabular-nums">
            {sending && pending ? pending.fee : feeLabel}
          </span>
        </div>
        {feeSponsor ? (
          <div className="bg-muted/60 mt-3 flex items-center justify-between rounded-xl px-3 py-2.5 text-xs dark:bg-white/[0.05]">
            <span className="text-muted-foreground">
              Network fee sponsored by
            </span>
            <span>{feeSponsor}</span>
          </div>
        ) : null}
      </div>
    </div>
  );

  // While sending, show exactly what was submitted, whatever balances do.
  const shown =
    sendStep === "sending" && pending
      ? pending
      : token
        ? { from: fromWallet, to: trimmedRecipient, token, amount: tokenAmount }
        : null;
  const reviewToken = shown?.token;
  const reviewFrom = shown?.from ?? fromWallet;
  const reviewTo = shown?.to ?? trimmedRecipient;
  const reviewBody = reviewToken ? (
    <div className="flex min-h-0 flex-1 [scrollbar-width:none] flex-col gap-2 overflow-y-auto overscroll-contain px-4 pb-3 [&::-webkit-scrollbar]:hidden">
      <div className="bg-background/70 border-border/60 flex flex-1 flex-col items-center justify-center rounded-[22px] border p-6 text-center dark:border-white/[0.06] dark:bg-white/[0.04]">
        <TokenLogo
          symbol={reviewToken.symbol}
          logo={reviewToken.logo}
          className="size-12"
        />
        <p className="text-muted-foreground mt-3 text-xs">You send</p>
        <p className="mt-1 text-[32px] leading-tight font-normal tracking-tight tabular-nums">
          {formatAmount(shown?.amount ?? 0)} {reviewToken.symbol}
        </p>
        <p className="text-muted-foreground mt-1 text-sm">
          {"\u2248"} {formatUsd((shown?.amount ?? 0) * tokenPrice(reviewToken))}
        </p>
      </div>
      <div className="bg-background/70 border-border/60 rounded-[22px] border p-4 text-sm dark:border-white/[0.06] dark:bg-white/[0.04]">
        <div className="flex items-center justify-between">
          <span className="text-muted-foreground">From</span>
          <span className="flex items-center gap-1.5">
            <NetworkLogo network={reviewFrom.network} className="size-4" />
            <span className="font-mono text-xs">
              {shortAddress(reviewFrom.address)}
            </span>
          </span>
        </div>
        <div className="mt-3 flex items-start justify-between gap-4">
          <span className="text-muted-foreground">To</span>
          <span className="flex min-w-0 items-start gap-1.5">
            <AddressAvatar address={reviewTo} className="size-5 shrink-0" />
            <span className="min-w-0 text-right font-mono text-xs break-all">
              {reviewTo}
            </span>
          </span>
        </div>
        <div className="mt-3 flex items-center justify-between">
          <span className="text-muted-foreground">Network</span>
          <span className="flex items-center gap-1.5">
            <NetworkLogo network={reviewFrom.network} className="size-4" />
            {reviewFrom.network.name}
          </span>
        </div>
        <div className="mt-3 flex items-center justify-between">
          <span className="text-muted-foreground">Network fee</span>
          <span className="tabular-nums">
            {sending && pending ? pending.fee : feeLabel}
          </span>
        </div>
      </div>
    </div>
  ) : null;

  return (
    <>
      <PageHeader
        title={
          sendStep === "review" || sendStep === "sending" ? "Review" : "Send"
        }
        onBack={onBack}
        backDisabled={sending}
        onClose={onClose}
        closeDisabled={sending}
      />
      {sendStep === "form" || (sendStep === "review" && !token)
        ? formBody
        : reviewBody}
      {sendStep === "form" ? (
        <div className="px-4 pt-2 pb-4">
          <PixelButton
            disabled={formDisabled}
            onClick={onReview}
            className={primaryButton}
          >
            <SwapLabel id={formLabel} reducedMotion={reducedMotion}>
              {formLabel}
            </SwapLabel>
          </PixelButton>
          <p className="text-muted-foreground mt-2 text-center text-[11px]">
            Transfers on {fromWallet.network.name} can{"'"}t be reversed.
          </p>
        </div>
      ) : (
        <div className="px-4 pt-2 pb-4">
          {sendError && sendStep === "review" ? (
            <div
              role="alert"
              className="mb-2 rounded-xl bg-red-500/10 px-3 py-2 text-xs text-red-600 dark:text-red-400"
            >
              {sendError}
            </div>
          ) : null}
          <PixelButton
            onClick={confirmSend}
            aria-disabled={sending}
            data-autofocus={sending ? true : undefined}
            className={primaryButton}
          >
            <SwapLabel id={sendStep} reducedMotion={reducedMotion}>
              {sendStep === "sending" ? (
                <>
                  <Loader2
                    className="size-4 animate-spin motion-reduce:animate-none"
                    aria-hidden
                  />
                  Sending{"\u2026"}
                </>
              ) : (
                "Confirm send"
              )}
            </SwapLabel>
          </PixelButton>
        </div>
      )}
    </>
  );
}

export function EmbeddedWalletSendDone({
  sent,
  reducedMotion,
  onDone,
  onBack,
  onClose,
}: {
  sent: {
    amount: number;
    symbol: string;
    to: string;
    explorerUrl?: string;
  } | null;
  reducedMotion: boolean;
  onDone: () => void;
  onBack: () => void;
  onClose?: () => void;
}) {
  return (
    <>
      <PageHeader title="Send" onBack={onBack} onClose={onClose} />
      <div className="flex min-h-0 flex-1 flex-col items-center justify-center px-4 text-center">
        <motion.div
          initial={{ opacity: 0, scale: reducedMotion ? 1 : 0.8 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{
            type: "spring",
            bounce: 0,
            duration: reducedMotion ? 0.15 : 0.32,
          }}
          className="grid size-14 place-items-center rounded-full bg-emerald-500/15"
        >
          {/* The tick draws itself once the circle lands: a rare, earned moment. */}
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth={2.5}
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden
            className="size-7 text-emerald-600 dark:text-emerald-400"
          >
            <motion.path
              d="M20 6 9 17l-5-5"
              initial={{ pathLength: reducedMotion ? 1 : 0 }}
              animate={{ pathLength: 1 }}
              transition={{
                duration: 0.35,
                delay: 0.15,
                ease: [0.23, 1, 0.32, 1],
              }}
            />
          </svg>
        </motion.div>
        <p className="mt-4 text-lg font-medium">Sent</p>
        <p className="text-muted-foreground mt-1 text-sm">
          {sent
            ? `${formatAmount(sent.amount)} ${sent.symbol} to ${shortAddress(sent.to)}`
            : null}
        </p>
        {sent?.explorerUrl ? (
          <a
            href={sent.explorerUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="text-muted-foreground hover:text-foreground focus-visible:ring-ring mt-3 inline-flex items-center gap-1 text-sm underline underline-offset-2 transition-colors focus-visible:ring-2 focus-visible:outline-none"
          >
            View on explorer
            <ExternalLink className="size-3.5" aria-hidden />
          </a>
        ) : null}
      </div>
      <div className="px-4 pt-2 pb-4">
        <PixelButton onClick={onDone} data-autofocus className={primaryButton}>
          Done
        </PixelButton>
      </div>
    </>
  );
}
