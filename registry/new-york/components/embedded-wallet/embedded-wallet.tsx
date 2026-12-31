"use client";

import { AnimatePresence } from "motion/react";
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
  type KeyboardEvent as ReactKeyboardEvent,
} from "react";
import { cn } from "@/lib/utils";
import { EmbeddedWalletFund } from "./embedded-wallet-fund";
import { EmbeddedWalletHome } from "./embedded-wallet-home";
import { Page } from "./embedded-wallet-parts";
import { EmbeddedWalletReceive } from "./embedded-wallet-receive";
import {
  EmbeddedWalletSend,
  EmbeddedWalletSendDone,
} from "./embedded-wallet-send";
import {
  FEE_RESERVE,
  floorAmount,
  amountFitsLimit,
  isValidAddress,
  parseAmount,
  tokenPrice,
  trimNumber,
  usePrefersReducedMotion,
  walletTotal,
  type EmbeddedWalletProps,
  type FundOption,
  type WalletAccount,
  type WalletToken,
} from "./embedded-wallet-utils";

export type {
  AccountIdentity,
  EmbeddedWalletProps,
  FundOption,
  SendDraft,
  SendResult,
  WalletAccount,
  WalletNetwork,
  WalletToken,
} from "./embedded-wallet-utils";

// Holds all the state and decides which page shows; the pages only draw it.
// Your app does the real work through callbacks such as onSend and estimateFee.
export function EmbeddedWallet({
  identity,
  mainWallet,
  embeddedWallets,
  change24h,
  fundOptions,
  fundStatus,
  onFundOptionChange,
  onBuy,
  onFund,
  onSwap,
  onSend,
  estimateFee,
  feeSponsor,
  onBridge,
  onCreateEmbeddedWallets,
  onRetryWallet,
  onActivity,
  onSettings,
  onClose,
  onSwitchAccount,
  className,
}: EmbeddedWalletProps) {
  const embedded = embeddedWallets ?? [];
  const reducedMotion = usePrefersReducedMotion();
  const receivable = [
    mainWallet,
    ...embedded.filter(
      (wallet) => wallet.status === undefined || wallet.status === "ready",
    ),
  ];
  const fundEnabled = (fundOptions?.length ?? 0) > 0 || onFund !== undefined;

  const totalUsd =
    walletTotal(mainWallet) +
    embedded.reduce((sum, wallet) => sum + walletTotal(wallet), 0);

  const sortedTokens = [...mainWallet.tokens].sort(
    (a, b) => b.usdValue - a.usdValue,
  );

  const mainEmpty = mainWallet.tokens.every((token) => token.balance === 0);

  const [view, setView] = useState<"home" | "send" | "receive" | "fund">(
    "home",
  );
  const [sendStep, setSendStep] = useState<
    "form" | "review" | "sending" | "done"
  >("form");
  const [dir, setDir] = useState<1 | -1>(1);
  const [fromId, setFromId] = useState(mainWallet.id);
  const [tokenSymbol, setTokenSymbol] = useState<string | null>(null);
  const [amountText, setAmountText] = useState("");
  const [inputMode, setInputMode] = useState<"token" | "usd">("token");
  const [recipient, setRecipient] = useState("");
  const [recipientTouched, setRecipientTouched] = useState(false);
  const [openMenu, setOpenMenu] = useState<"from" | "token" | null>(null);
  const [estimate, setEstimate] = useState<{
    key: string;
    value: string | null;
  } | null>(null);
  const [sendError, setSendError] = useState<string | null>(null);
  const [sent, setSent] = useState<{
    amount: number;
    symbol: string;
    to: string;
    explorerUrl?: string;
  } | null>(null);
  const [openWalletIds, setOpenWalletIds] = useState<string[]>([]);
  const [receiveWalletId, setReceiveWalletId] = useState(mainWallet.id);
  const [fundOptionId, setFundOptionId] = useState<string | null>(null);
  const [fundMenuOpen, setFundMenuOpen] = useState(false);
  const [showFundQr, setShowFundQr] = useState(true);
  const submitting = useRef(false);
  const menuTriggerRef = useRef<HTMLElement | null>(null);
  // The token being sent, shown while the send is in flight.
  const [pending, setPending] = useState<{
    from: WalletAccount;
    to: string;
    token: WalletToken;
    amount: number;
    fee: ReactNode;
    // Set when the estimate was still loading at submit, so it can land later.
    feeKey: string | null;
  } | null>(null);
  // Bumped whenever the draft is replaced, so late async results are dropped.
  const draftIdRef = useRef(0);
  const rootRef = useRef<HTMLDivElement>(null);
  const homeScrollRef = useRef<HTMLDivElement>(null);
  // Tile that opened the current page; it gets focus back on return.
  const returnFocus = useRef<string | null>(null);
  const pageKey = view === "send" ? sendStep : view;
  const shownPage = useRef(pageKey);
  const frameRef = useRef<HTMLDivElement>(null);

  const receiveWallet =
    receivable.find((wallet) => wallet.id === receiveWalletId) ?? mainWallet;
  const fundOption =
    fundOptions?.find((option) => option.id === fundOptionId) ??
    fundOptions?.[0];

  const sendable = [
    mainWallet,
    ...embedded.filter(
      (wallet) => wallet.status === undefined || wallet.status === "ready",
    ),
  ];
  const fromWallet =
    sendable.find((wallet) => wallet.id === fromId) ?? mainWallet;
  const sendTokens = fromWallet.tokens.filter((token) => token.balance > 0);
  const token =
    sendTokens.find((item) => item.symbol === tokenSymbol) ??
    (sendStep === "review" || sendStep === "sending"
      ? undefined
      : sendTokens[0]);
  const price = token ? tokenPrice(token) : 0;
  const parsedAmount = parseAmount(amountText) ?? 0;
  const tokenAmount = token
    ? inputMode === "usd"
      ? price > 0
        ? Number(floorAmount(parsedAmount / price))
        : 0
      : parsedAmount
    : 0;
  const usdAmount = tokenAmount * price;
  const feeReserve =
    token?.native && !feeSponsor
      ? Math.min(token.balance, FEE_RESERVE[fromWallet.network.kind ?? "evm"])
      : 0;
  const maxAmount = token ? token.balance - feeReserve : 0;

  const trimmedRecipient = recipient.trim();
  const recipientIsSelf =
    trimmedRecipient !== "" &&
    // Base58 is case-sensitive; only EVM hex addresses ignore case.
    (fromWallet.network.kind === "solana"
      ? trimmedRecipient === fromWallet.address
      : trimmedRecipient.toLowerCase() === fromWallet.address.toLowerCase());
  const recipientValid = isValidAddress(
    trimmedRecipient,
    fromWallet.network.kind,
  );
  const recipientOk = recipientValid && !recipientIsSelf;
  const recipientError =
    recipientTouched && trimmedRecipient !== "" && !recipientOk
      ? recipientValid
        ? "That's this wallet's own address"
        : `Enter a valid ${fromWallet.network.name} address`
      : null;

  const feeKey = token
    ? `${fromWallet.id}:${token.symbol}:${tokenAmount}:${trimmedRecipient}`
    : null;
  const feeEligible =
    view === "send" &&
    sendStep !== "done" &&
    token !== undefined &&
    tokenAmount > 0 &&
    recipientOk &&
    estimateFee !== undefined;
  const feeValue = !feeEligible
    ? "\u2014"
    : estimate?.key === feeKey
      ? (estimate.value ?? "\u2014")
      : "\u2026";
  const feeLabel = feeLabelFor(feeValue);
  // A snapshot taken mid-estimate takes that draft's estimate when it lands.
  const pendingFee =
    pending?.feeKey != null && estimate?.key === pending.feeKey
      ? feeLabelFor(estimate.value ?? "\u2014")
      : pending?.fee;

  // A sponsored fee shows crossed out beside "Free".
  function feeLabelFor(feeValue: string) {
    return feeSponsor && feeValue !== "\u2026" ? (
      <span className="flex items-center gap-1.5">
        {feeValue !== "\u2014" ? (
          <s className="text-muted-foreground">{feeValue}</s>
        ) : null}
        <span className="font-medium text-emerald-600 dark:text-emerald-400">
          Free
        </span>
      </span>
    ) : (
      feeValue
    );
  }

  // Back to an empty send form.
  function resetSend() {
    setSendStep("form");
    setFromId(mainWallet.id);
    setTokenSymbol(null);
    setAmountText("");
    setInputMode("token");
    setRecipient("");
    setRecipientTouched(false);
    setOpenMenu(null);
    setEstimate(null);
    setSendError(null);
    setSent(null);
  }

  function goHome() {
    // Leaving drops the draft; a send still in flight no longer updates it.
    draftIdRef.current += 1;
    submitting.current = false;
    resetSend();
    setDir(-1);
    setView("home");
  }

  // Ask for a fee 350ms after typing stops; an answer for an old draft is ignored.
  useEffect(() => {
    if (!feeEligible || !estimateFee || !token || feeKey === null) return;
    let cancelled = false;
    const timer = window.setTimeout(() => {
      estimateFee({
        from: fromWallet,
        token,
        amount: tokenAmount,
        to: trimmedRecipient,
      })
        .then((value) => {
          if (!cancelled) setEstimate({ key: feeKey, value });
        })
        .catch(() => {
          if (!cancelled) setEstimate({ key: feeKey, value: null });
        });
    }, 350);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [
    feeEligible,
    feeKey,
    estimateFee,
    fromWallet,
    token,
    tokenAmount,
    trimmedRecipient,
  ]);

  // Only this panel reacts: the handler sits on its root, not on window.
  function onKeyDown(event: ReactKeyboardEvent) {
    if (event.key !== "Escape") return;
    // On home, Escape closes the host (a modal); elsewhere it steps back.
    if (view === "home") {
      if (!onClose) return;
      event.stopPropagation();
      onClose();
      return;
    }
    event.stopPropagation();
    if (view === "fund" && fundMenuOpen) {
      setFundMenuOpen(false);
      menuTriggerRef.current?.focus();
      return;
    }
    if (openMenu) {
      setOpenMenu(null);
      menuTriggerRef.current?.focus();
      return;
    }
    back();
  }

  // Move focus into each new page so keyboard and screen reader users follow it.
  useEffect(() => {
    // Compared, not flagged, so Strict Mode's second run does not count.
    if (shownPage.current === pageKey) return;
    shownPage.current = pageKey;
    const page = rootRef.current?.querySelector<HTMLElement>(
      `[data-page="${pageKey}"]`,
    );
    const target =
      pageKey === "home"
        ? // Sending everything disables the Send tile, and a disabled button
          // cannot take focus, so fall back to the next tile that can.
          (page?.querySelector<HTMLElement>(
            `[data-tile="${returnFocus.current}"]:enabled`,
          ) ?? page?.querySelector<HTMLElement>("[data-tile]:enabled"))
        : page?.querySelector<HTMLElement>("[data-autofocus]");
    (target ?? page?.querySelector<HTMLElement>("button:enabled"))?.focus({
      preventScroll: true,
    });
  }, [pageKey]);

  // The root follows the page height; written straight to the DOM so
  // expanding a chain does not re-render the wallet every frame.
  useEffect(() => {
    const frame = frameRef.current;
    const root = rootRef.current;
    if (!frame || !root) return;
    const observer = new ResizeObserver(() => {
      root.style.height = `${frame.offsetHeight + 2}px`;
    });
    observer.observe(frame);
    return () => observer.disconnect();
  }, []);

  // Ease the height only when the page changes, set before the resize lands.
  useLayoutEffect(() => {
    const root = rootRef.current;
    if (!root || reducedMotion) return;
    root.style.transition = "height 300ms cubic-bezier(0.32, 0.72, 0, 1)";
    const timer = window.setTimeout(() => {
      root.style.transition = "";
    }, 350);
    return () => window.clearTimeout(timer);
  }, [pageKey, reducedMotion]);

  // Fade the bottom edge while the home list has more below the fold.
  // Set on the element directly: scrolling must not re-render the wallet.
  const updateMoreBelow = useCallback(() => {
    const el = homeScrollRef.current;
    if (!el) return;
    el.dataset.more = String(
      el.scrollHeight - el.scrollTop - el.clientHeight > 20,
    );
  }, []);

  useEffect(() => {
    const el = homeScrollRef.current;
    if (view !== "home" || !el) return;
    updateMoreBelow();
    const observer = new ResizeObserver(updateMoreBelow);
    observer.observe(el);
    for (const child of el.children) observer.observe(child);
    return () => observer.disconnect();
  }, [view, updateMoreBelow]);

  function openSend() {
    resetSend();
    setDir(1);
    setView("send");
  }

  function openReceive() {
    setReceiveWalletId(mainWallet.id);
    setDir(1);
    setView("receive");
  }

  function openFund() {
    const first = fundOptions?.[0];
    setFundOptionId(first?.id ?? null);
    setFundMenuOpen(false);
    setShowFundQr(true);
    if (first && onFundOptionChange) onFundOptionChange(first);
    setDir(1);
    setView("fund");
  }

  function selectFundOption(option: FundOption) {
    setFundOptionId(option.id);
    setFundMenuOpen(false);
    onFundOptionChange?.(option);
  }

  // One step back; a send in flight cannot be left this way.
  function back() {
    setOpenMenu(null);
    if (sendStep === "sending") return;
    if (sendStep === "review") {
      setDir(-1);
      setSendError(null);
      setSendStep("form");
      return;
    }
    goHome();
  }

  // Another wallet holds other tokens, so the draft starts over.
  function selectFrom(id: string) {
    draftIdRef.current += 1;
    setFromId(id);
    setTokenSymbol(null);
    setAmountText("");
    setRecipient("");
    setRecipientTouched(false);
    setSendError(null);
    setOpenMenu(null);
  }

  // The most that can be sent, after keeping back the network fee.
  function fillMax() {
    if (!token) return;
    setAmountText(
      inputMode === "token"
        ? floorAmount(maxAmount)
        : floorAmount(maxAmount * price),
    );
  }

  // Switch between typing tokens and typing dollars, converting what is there.
  function toggleMode() {
    if (!token) return;
    if (inputMode === "token") {
      setAmountText(parsedAmount > 0 ? trimNumber(parsedAmount * price) : "");
      setInputMode("usd");
    } else {
      setAmountText(parsedAmount > 0 ? trimNumber(tokenAmount) : "");
      setInputMode("token");
    }
  }

  async function pasteRecipient(onPasted: () => void) {
    const id = draftIdRef.current;
    try {
      const text = await navigator.clipboard.readText();
      if (id !== draftIdRef.current) return;
      onPasted();
      setRecipient(text.trim());
      setRecipientTouched(true);
    } catch {
      // Clipboard access can be denied; leave the input unchanged.
    }
  }

  // Send exactly once: re-check the draft, lock, call the app, then show the
  // receipt or go back to Review with the error.
  async function confirmSend() {
    if (!onSend || submitting.current || sendStep !== "review") return;
    // The reviewed wallet must still be there; never send from a fallback.
    if (!sendable.some((wallet) => wallet.id === fromId)) {
      setDir(-1);
      selectFrom(mainWallet.id);
      setSendStep("form");
      return;
    }
    // Balances can change while Review is open; send only what still fits.
    if (
      !token ||
      !recipientOk ||
      tokenAmount <= 0 ||
      !amountFitsLimit(tokenAmount, maxAmount)
    ) {
      setDir(-1);
      setSendError(null);
      setSendStep("form");
      return;
    }
    const id = draftIdRef.current;
    submitting.current = true;
    setPending({
      from: fromWallet,
      to: trimmedRecipient,
      token,
      amount: tokenAmount,
      fee: feeLabel,
      feeKey: feeValue === "\u2026" ? feeKey : null,
    });
    setSendError(null);
    setDir(1);
    setSendStep("sending");
    try {
      const result = await onSend({
        from: fromWallet,
        token,
        amount: tokenAmount,
        to: trimmedRecipient,
      });
      if (id !== draftIdRef.current) return;
      setSent({
        amount: tokenAmount,
        symbol: token.symbol,
        to: trimmedRecipient,
        explorerUrl: result?.explorerUrl,
      });
      setSendStep("done");
    } catch (error) {
      if (id !== draftIdRef.current) return;
      setDir(-1);
      setSendStep("review");
      setSendError(
        error instanceof Error && error.message
          ? error.message
          : "Couldn\u2019t send. Try again.",
      );
    } finally {
      if (id === draftIdRef.current) submitting.current = false;
    }
  }

  function walletLabel(wallet: WalletAccount) {
    return wallet.id === mainWallet.id ? "Main wallet" : wallet.network.name;
  }

  // The modal unmounts on close; inline hosts that stay mounted own resetting after onClose.
  function closeWallet() {
    onClose?.();
  }

  const slideVariants = {
    enter: (direction: number) => ({
      opacity: 0,
      x: reducedMotion ? 0 : direction * 24,
    }),
    center: { opacity: 1, x: 0 },
    exit: (direction: number) => ({
      opacity: 0,
      x: reducedMotion ? 0 : direction * -24,
      transition: {
        type: "spring" as const,
        bounce: 0,
        duration: reducedMotion ? 0.12 : 0.26,
      },
    }),
  };

  const slideTransition = {
    type: "spring",
    bounce: 0,
    duration: reducedMotion ? 0.15 : 0.32,
  } as const;

  const formLabel =
    !token || tokenAmount <= 0
      ? "Enter an amount"
      : !amountFitsLimit(tokenAmount, token.balance)
        ? `Insufficient ${token.symbol}`
        : !amountFitsLimit(tokenAmount, maxAmount)
          ? `Leave ${token.symbol} for the fee`
          : !recipientOk
            ? "Add a recipient"
            : "Review";
  const formDisabled = formLabel !== "Review";

  function reviewSend() {
    if (formDisabled || !token) return;
    draftIdRef.current += 1;
    setTokenSymbol(token.symbol);
    // Review fixes the token amount; later price moves only change the
    // approximate USD shown.
    if (inputMode === "usd") {
      setAmountText(trimNumber(tokenAmount));
      setInputMode("token");
    }
    setDir(1);
    setSendStep("review");
  }

  return (
    <div
      ref={rootRef}
      onKeyDown={onKeyDown}
      // Hosts read this to hold the wallet open until a send settles.
      data-sending={sendStep === "sending" || undefined}
      className={cn(
        "border-border bg-card relative w-full max-w-[400px] overflow-hidden rounded-[28px] border",
        className,
      )}
    >
      <div
        ref={frameRef}
        className="relative flex max-h-[min(640px,calc(100dvh-2rem))] flex-col"
      >
        <AnimatePresence mode="popLayout" initial={false} custom={dir}>
          <Page
            key={pageKey}
            data-page={pageKey}
            custom={dir}
            variants={slideVariants}
            initial="enter"
            animate="center"
            exit="exit"
            transition={slideTransition}
            className={cn(
              "flex min-h-0 flex-col",
              // Home fits its content; the other pages keep the full frame.
              pageKey !== "home" && "h-[min(640px,calc(100dvh-2rem))]",
            )}
          >
            {view === "home" ? (
              <EmbeddedWalletHome
                identity={identity}
                mainWallet={mainWallet}
                embeddedWallets={embeddedWallets}
                sendable={sendable}
                totalUsd={totalUsd}
                change24h={change24h}
                sortedTokens={sortedTokens}
                mainEmpty={mainEmpty}
                fundEnabled={fundEnabled}
                fundOptions={fundOptions}
                onFund={onFund}
                openFund={openFund}
                openSend={openSend}
                openReceive={openReceive}
                onSwap={onSwap}
                onBridge={onBridge}
                onSend={onSend}
                onCreateEmbeddedWallets={onCreateEmbeddedWallets}
                onRetryWallet={onRetryWallet}
                onSwitchAccount={onSwitchAccount}
                onActivity={onActivity}
                onSettings={onSettings}
                onClose={onClose}
                homeScrollRef={homeScrollRef}
                onScroll={updateMoreBelow}
                openWalletIds={openWalletIds}
                setOpenWalletIds={setOpenWalletIds}
                onTileFocus={(key) => {
                  returnFocus.current = key;
                }}
                reducedMotion={reducedMotion}
              />
            ) : view === "send" && sendStep === "done" ? (
              <EmbeddedWalletSendDone
                sent={sent}
                reducedMotion={reducedMotion}
                onDone={goHome}
                onBack={back}
                onClose={onClose ? closeWallet : undefined}
              />
            ) : view === "receive" ? (
              <EmbeddedWalletReceive
                receiveWallet={receiveWallet}
                receivable={receivable}
                reducedMotion={reducedMotion}
                setReceiveWalletId={setReceiveWalletId}
                onBack={back}
                onClose={onClose ? closeWallet : undefined}
              />
            ) : view === "fund" ? (
              <EmbeddedWalletFund
                fundOption={fundOption}
                fundOptions={fundOptions}
                fundMenuOpen={fundMenuOpen}
                setFundMenuOpen={setFundMenuOpen}
                selectFundOption={selectFundOption}
                menuTriggerRef={menuTriggerRef}
                reducedMotion={reducedMotion}
                showFundQr={showFundQr}
                setShowFundQr={setShowFundQr}
                fundStatus={fundStatus}
                onBuy={onBuy}
                onBack={back}
                onClose={onClose ? closeWallet : undefined}
              />
            ) : (
              <EmbeddedWalletSend
                sendStep={sendStep}
                token={token}
                sendTokens={sendTokens}
                fromWallet={fromWallet}
                sendable={sendable}
                walletLabel={walletLabel}
                selectFrom={selectFrom}
                openMenu={openMenu}
                setOpenMenu={setOpenMenu}
                menuTriggerRef={menuTriggerRef}
                amountText={amountText}
                setAmountText={setAmountText}
                inputMode={inputMode}
                fillMax={fillMax}
                toggleMode={toggleMode}
                setTokenSymbol={setTokenSymbol}
                usdAmount={usdAmount}
                recipient={recipient}
                setRecipient={setRecipient}
                recipientTouched={recipientTouched}
                setRecipientTouched={setRecipientTouched}
                recipientOk={recipientOk}
                recipientError={recipientError}
                trimmedRecipient={trimmedRecipient}
                pasteRecipient={pasteRecipient}
                draftIdRef={draftIdRef}
                tokenAmount={tokenAmount}
                feeLabel={feeLabel}
                feeSponsor={feeSponsor}
                pending={pending && { ...pending, fee: pendingFee }}
                sendError={sendError}
                formLabel={formLabel}
                formDisabled={formDisabled}
                onReview={reviewSend}
                confirmSend={confirmSend}
                reducedMotion={reducedMotion}
                onBack={back}
                onClose={onClose ? closeWallet : undefined}
              />
            )}
          </Page>
        </AnimatePresence>
      </div>
    </div>
  );
}
