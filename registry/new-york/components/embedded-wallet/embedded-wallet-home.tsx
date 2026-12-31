"use client";

import {
  useId,
  type Dispatch,
  type RefObject,
  type SetStateAction,
} from "react";
import { motion } from "motion/react";
import {
  ArrowDownLeft,
  ArrowDownUp,
  ArrowLeftRight,
  ArrowUpRight,
  ChevronDown,
  History,
  Loader2,
  Plus,
  Settings,
  Wallet,
  X,
  type LucideIcon,
} from "lucide-react";
import { PixelButton } from "@/components/ui/pixel-button";
import { cn } from "@/lib/utils";
import {
  CopyButton,
  DisclosureChevron,
  HeaderIconButton,
  METHOD_LABEL,
  MethodMark,
  NetworkLogo,
  RollingNumber,
  TokenLogo,
  TokenRow,
} from "./embedded-wallet-parts";
import {
  changeTone,
  expandSpring,
  followReveal,
  formatPercent,
  formatUsd,
  sectionBadge,
  sectionLabel,
  sectionTotal,
  shortAddress,
  signFor,
  surfaceBorder,
  surfaceRing,
  tileHint,
  walletTotal,
  type AccountIdentity,
  type FundOption,
  type SendDraft,
  type SendResult,
  type WalletAccount,
  type WalletToken,
} from "./embedded-wallet-utils";

// The first page: balance, action tiles, main wallet and embedded wallets.
export function EmbeddedWalletHome({
  identity,
  mainWallet,
  embeddedWallets,
  sendable,
  totalUsd,
  change24h,
  sortedTokens,
  mainEmpty,
  fundEnabled,
  fundOptions,
  onFund,
  openFund,
  openSend,
  openReceive,
  onSwap,
  onBridge,
  onSend,
  onCreateEmbeddedWallets,
  onRetryWallet,
  onSwitchAccount,
  onActivity,
  onSettings,
  onClose,
  homeScrollRef,
  onScroll,
  openWalletIds,
  setOpenWalletIds,
  onTileFocus,
  reducedMotion,
}: {
  identity: AccountIdentity;
  mainWallet: WalletAccount;
  embeddedWallets?: WalletAccount[];
  sendable: WalletAccount[];
  totalUsd: number;
  change24h?: { usd: number; percent: number };
  sortedTokens: WalletToken[];
  mainEmpty: boolean;
  fundEnabled: boolean;
  fundOptions?: FundOption[];
  onFund?: () => void;
  openFund: () => void;
  openSend: () => void;
  openReceive: () => void;
  onSwap?: () => void;
  onBridge?: () => void;
  onSend?: (draft: SendDraft) => Promise<SendResult | void>;
  onCreateEmbeddedWallets?: () => void;
  onRetryWallet?: (w: WalletAccount) => void;
  onSwitchAccount?: () => void;
  onActivity?: () => void;
  onSettings?: () => void;
  onClose?: () => void;
  homeScrollRef: RefObject<HTMLDivElement | null>;
  onScroll: () => void;
  openWalletIds: string[];
  setOpenWalletIds: Dispatch<SetStateAction<string[]>>;
  onTileFocus: (key: string) => void;
  reducedMotion: boolean;
}) {
  const disclosureId = useId();
  const embedded = embeddedWallets ?? [];

  // Only the actions the host app supports get a tile.
  const tiles: {
    key: string;
    label: string;
    icon: LucideIcon;
    onClick?: () => void;
    disabled?: boolean;
  }[] = [];

  const nothingToSend = sendable.every((wallet) =>
    wallet.tokens.every((item) => item.balance === 0),
  );

  if (fundEnabled) {
    tiles.push({
      key: "fund",
      label: "Fund",
      icon: Plus,
      onClick: fundOptions?.length ? openFund : onFund,
    });
  }
  if (onSwap) {
    tiles.push({
      key: "swap",
      label: "Swap",
      icon: ArrowDownUp,
      onClick: onSwap,
      disabled: nothingToSend,
    });
  }
  tiles.push({
    key: "send",
    label: "Send",
    icon: ArrowUpRight,
    onClick: onSend ? openSend : undefined,
    disabled: !onSend || nothingToSend,
  });
  tiles.push({
    key: "receive",
    label: "Receive",
    icon: ArrowDownLeft,
    onClick: openReceive,
  });

  const tileCols =
    { 1: "grid-cols-1", 2: "grid-cols-2", 3: "grid-cols-3", 4: "grid-cols-4" }[
      tiles.length
    ] ?? "grid-cols-4";

  const avatar = identity.avatarUrl ? (
    <>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={identity.avatarUrl}
        alt=""
        draggable={false}
        className="bg-muted size-9 shrink-0 rounded-full object-cover"
      />
    </>
  ) : (
    <span className="bg-muted grid size-9 shrink-0 place-items-center rounded-full text-sm font-medium dark:bg-white/10">
      {identity.label.charAt(0).toUpperCase()}
    </span>
  );
  const identityChip = (
    <>
      {avatar}
      <span className="flex min-w-0 flex-1 items-center gap-1.5">
        <MethodMark method={identity.method} />
        <span className="sr-only">
          Signed in with {METHOD_LABEL[identity.method]}:
        </span>
        <span className="truncate text-sm font-medium">{identity.label}</span>
      </span>
    </>
  );

  return (
    <>
      <header className="flex items-center gap-2 px-4 pt-3 pb-2">
        {onSwitchAccount ? (
          <button
            type="button"
            onClick={onSwitchAccount}
            aria-label={`Switch account, ${identity.label}`}
            className={cn(
              "bg-background/70 hover:bg-background focus-visible:ring-ring flex h-11 min-w-0 items-center gap-2 rounded-full pr-2.5 pl-[3px] transition-colors focus-visible:ring-2 focus-visible:outline-none dark:bg-white/[0.05] dark:hover:bg-white/[0.08]",
              surfaceBorder,
            )}
          >
            {identityChip}
            <ChevronDown
              className="text-muted-foreground size-3.5 shrink-0"
              aria-hidden
            />
          </button>
        ) : (
          <div
            className={cn(
              "bg-background/70 flex h-11 min-w-0 items-center gap-2 rounded-full pr-3.5 pl-[3px] dark:bg-white/[0.05]",
              surfaceBorder,
            )}
          >
            {identityChip}
          </div>
        )}

        {onActivity || onSettings || onClose ? (
          <div
            className={cn(
              "bg-background/70 ml-auto flex h-11 shrink-0 items-center gap-0.5 rounded-full p-[3px] dark:bg-white/[0.05]",
              surfaceBorder,
            )}
          >
            {onActivity ? (
              <HeaderIconButton label="Activity" onClick={onActivity}>
                <History
                  className="size-[18px]"
                  strokeWidth={1.75}
                  aria-hidden
                />
              </HeaderIconButton>
            ) : null}
            {onSettings ? (
              <HeaderIconButton label="Settings" onClick={onSettings}>
                <Settings
                  className="size-[18px]"
                  strokeWidth={1.75}
                  aria-hidden
                />
              </HeaderIconButton>
            ) : null}
            {onClose ? (
              <HeaderIconButton label="Close" onClick={onClose}>
                <X className="size-[18px]" strokeWidth={1.75} aria-hidden />
              </HeaderIconButton>
            ) : null}
          </div>
        ) : null}
      </header>

      <div
        ref={homeScrollRef}
        onScroll={onScroll}
        className="min-h-0 flex-1 [scrollbar-width:none] overflow-y-auto overscroll-contain px-4 pt-3 pb-5 data-[more=true]:[mask-image:linear-gradient(to_bottom,black_calc(100%-40px),transparent)] [&::-webkit-scrollbar]:hidden"
      >
        <section aria-label="Balance">
          <p className="text-[40px] leading-none font-normal tracking-tight tabular-nums">
            <RollingNumber
              value={formatUsd(totalUsd)}
              reducedMotion={reducedMotion}
            />
          </p>
          {change24h ? (
            <p className="mt-2 text-sm">
              <span className={changeTone(change24h.percent)}>
                {signFor(change24h.usd)}
                {formatUsd(Math.abs(change24h.usd))} (
                {signFor(change24h.percent)}
                {formatPercent(change24h.percent)})
              </span>{" "}
              <span className="text-muted-foreground">Today</span>
            </p>
          ) : null}
        </section>

        <div className={cn("mt-4 grid gap-2", tileCols)}>
          {tiles.map(({ key, label, icon: Icon, onClick, disabled }) => (
            <motion.button
              key={key}
              type="button"
              data-tile={key}
              // Names a state; the icon below holds the matching variant. Motion
              // skips hover on touch, so a tap never leaves an icon stuck.
              whileHover="hover"
              onClick={() => {
                onTileFocus(key);
                onClick?.();
              }}
              disabled={disabled}
              className="group bg-background/70 hover:bg-background focus-visible:ring-ring border-border/60 flex h-16 flex-col items-center justify-center gap-1.5 rounded-2xl border text-xs font-medium transition-[scale,background-color] duration-150 ease-out focus-visible:ring-2 focus-visible:outline-none active:scale-[0.97] disabled:pointer-events-none disabled:opacity-50 dark:border-white/[0.06] dark:bg-white/[0.05] dark:hover:bg-white/[0.08]"
            >
              {/* Motion drives the hover through transform and CSS the press
                  through scale, so the two never fight. */}
              <motion.span
                variants={{ hover: reducedMotion ? {} : tileHint[key] }}
                transition={{ type: "spring", bounce: 0, duration: 0.3 }}
                className="grid size-[26px] place-items-center transition-[scale] duration-150 ease-out motion-safe:group-active:scale-[0.92]"
              >
                <Icon
                  className={cn(
                    "size-[22px]",
                    // Diagonal arrows fill less of their box.
                    (key === "send" || key === "receive") && "size-[26px]",
                  )}
                  strokeWidth={1.75}
                  aria-hidden
                />
              </motion.span>
              {label}
            </motion.button>
          ))}
        </div>

        <section aria-label="Main wallet" className="mt-4">
          <div className="mb-1.5 flex items-center justify-between px-1">
            <p className={sectionLabel}>
              Main wallet
              <span className={sectionBadge}>{mainWallet.network.name}</span>
            </p>
            <span className={sectionTotal}>
              {formatUsd(walletTotal(mainWallet))}
            </span>
          </div>

          <div className="bg-background/70 border-border/60 rounded-2xl border px-3 dark:border-white/[0.06] dark:bg-white/[0.04]">
            <div className="text-muted-foreground flex h-9 items-center gap-2 text-xs">
              <NetworkLogo network={mainWallet.network} className="size-4" />
              <span className="font-mono">
                {shortAddress(mainWallet.address)}
              </span>
              <CopyButton
                address={mainWallet.address}
                network={mainWallet.network.name}
              />
            </div>
            <div className="bg-border/60 h-px dark:bg-white/[0.06]" />
            {mainEmpty ? (
              <div className="flex flex-col items-center gap-1.5 py-5 text-center">
                <p className="text-sm font-medium">
                  Fund your wallet to get started
                </p>
                <p className="text-muted-foreground text-xs">
                  Add {mainWallet.tokens[0]?.symbol ?? mainWallet.network.name}{" "}
                  to send, swap and trade.
                </p>
                {fundEnabled ? (
                  <PixelButton
                    onClick={() => {
                      onTileFocus("fund");
                      (fundOptions?.length ? openFund : onFund)?.();
                    }}
                    className="mt-1.5 h-10 px-5 text-sm"
                  >
                    <span className="inline-flex items-center gap-1.5">
                      <Plus className="size-4" aria-hidden />
                      Fund wallet
                    </span>
                  </PixelButton>
                ) : null}
              </div>
            ) : (
              <ul className="divide-border/60 divide-y dark:divide-white/[0.06]">
                {sortedTokens.map((token) => (
                  <TokenRow
                    key={token.symbol}
                    token={token}
                    showNetwork
                    logoClassName="size-9"
                    className="h-14"
                  />
                ))}
              </ul>
            )}
          </div>
        </section>

        {embeddedWallets ? (
          <section aria-label="Embedded wallets" className="mt-4">
            <div className="mb-1.5 flex items-center justify-between px-1">
              <p className={sectionLabel}>
                Embedded wallets
                <span className={sectionBadge}>{embedded.length}</span>
              </p>
              <span className={sectionTotal}>
                {formatUsd(
                  embedded.reduce(
                    (sum, wallet) => sum + walletTotal(wallet),
                    0,
                  ),
                )}
              </span>
            </div>

            {embedded.length === 0 ? (
              <div className="bg-background/70 border-border/60 flex flex-col items-center gap-2 rounded-2xl border px-4 py-4 text-center dark:border-white/[0.06] dark:bg-white/[0.04]">
                <span className="bg-muted grid size-10 place-items-center rounded-full dark:bg-white/10">
                  <Wallet
                    className="text-muted-foreground size-5"
                    aria-hidden
                  />
                </span>
                <p className="text-sm font-medium">Create embedded wallets</p>
                <p className="text-muted-foreground text-xs">
                  Your app creates one wallet per chain for you.
                </p>
                {onCreateEmbeddedWallets ? (
                  <button
                    type="button"
                    onClick={onCreateEmbeddedWallets}
                    className="bg-muted text-foreground hover:bg-muted/70 focus-visible:ring-ring mt-1 h-9 rounded-full px-4 text-sm font-medium transition-[scale,background-color] duration-150 ease-out focus-visible:ring-2 focus-visible:outline-none active:scale-[0.97] dark:bg-white/10 dark:hover:bg-white/[0.14]"
                  >
                    Create wallets
                  </button>
                ) : null}
              </div>
            ) : (
              <div className="bg-background/70 border-border/60 rounded-2xl border px-3 dark:border-white/[0.06] dark:bg-white/[0.04]">
                <ul className="divide-border/60 divide-y dark:divide-white/[0.06]">
                  {embedded.map((wallet) => {
                    const ready =
                      wallet.status === undefined || wallet.status === "ready";
                    const open = ready && openWalletIds.includes(wallet.id);
                    const panelId = `wallet-tokens-${disclosureId}-${wallet.id}`;
                    const walletTokens = [...wallet.tokens].sort(
                      (a, b) => b.usdValue - a.usdValue,
                    );
                    const previewTokens = walletTokens.slice(0, 3);
                    return (
                      <li key={wallet.id} className="relative">
                        <div className="relative flex h-14 items-center gap-3">
                          {ready ? (
                            <button
                              type="button"
                              aria-expanded={open}
                              aria-controls={panelId}
                              aria-label={`${open ? "Hide" : "Show"} ${wallet.network.name} tokens`}
                              onClick={(event) => {
                                setOpenWalletIds((ids) =>
                                  open
                                    ? ids.filter((id) => id !== wallet.id)
                                    : [...ids, wallet.id],
                                );
                                const row = event.currentTarget.closest("li");
                                if (!open && row)
                                  followReveal(row, reducedMotion);
                              }}
                              className="focus-visible:ring-ring hover:bg-foreground/[0.04] absolute inset-y-1 -right-1.5 -left-1.5 rounded-xl transition-colors focus-visible:ring-2 focus-visible:outline-none dark:hover:bg-white/[0.04]"
                            />
                          ) : null}
                          <NetworkLogo
                            network={wallet.network}
                            className="size-9"
                          />
                          <div className="min-w-0 flex-1">
                            <p className="text-sm font-medium">
                              {wallet.network.name}
                            </p>
                            <p className="text-muted-foreground mt-0.5 text-xs">
                              {ready ? (
                                `${walletTokens.length} ${walletTokens.length === 1 ? "token" : "tokens"}`
                              ) : (
                                <span className="font-mono">
                                  {shortAddress(wallet.address)}
                                </span>
                              )}
                            </p>
                          </div>

                          {wallet.status === "creating" ? (
                            <span className="text-muted-foreground flex shrink-0 items-center gap-1.5 text-xs">
                              <Loader2
                                className="size-3.5 animate-spin motion-reduce:animate-none"
                                aria-hidden
                              />
                              Creating{"\u2026"}
                            </span>
                          ) : wallet.status === "failed" ? (
                            <div className="flex shrink-0 flex-col items-end gap-0.5">
                              <span className="text-xs font-medium text-amber-600 dark:text-amber-400">
                                Failed
                              </span>
                              {onRetryWallet ? (
                                <button
                                  type="button"
                                  onClick={() => onRetryWallet(wallet)}
                                  className="hover:text-foreground focus-visible:ring-ring text-xs font-medium underline underline-offset-2 transition-colors focus-visible:ring-2 focus-visible:outline-none"
                                >
                                  Retry
                                </button>
                              ) : null}
                            </div>
                          ) : (
                            <div className="flex shrink-0 items-center gap-2">
                              {previewTokens.length > 0 ? (
                                <div className="flex items-center -space-x-1.5">
                                  {previewTokens.map((token) => (
                                    <TokenLogo
                                      key={token.symbol}
                                      symbol={token.symbol}
                                      logo={token.logo}
                                      className={cn(
                                        "size-5 rounded-full ring-2",
                                        surfaceRing,
                                      )}
                                    />
                                  ))}
                                </div>
                              ) : null}
                              {walletTokens.length > previewTokens.length ? (
                                <span className="text-muted-foreground text-[11px]">
                                  +{walletTokens.length - previewTokens.length}
                                </span>
                              ) : null}
                              <span className="text-sm font-medium tabular-nums">
                                {formatUsd(walletTotal(wallet))}
                              </span>
                              <DisclosureChevron
                                open={open}
                                reducedMotion={reducedMotion}
                              />
                            </div>
                          )}
                        </div>
                        {ready ? (
                          // Stays mounted so aria-controls always points at it;
                          // inert keeps a closed list out of the tab order.
                          <motion.div
                            id={panelId}
                            inert={!open}
                            initial={false}
                            animate={
                              open
                                ? { height: "auto", opacity: 1 }
                                : { height: 0, opacity: 0 }
                            }
                            // Reduced motion resizes at once and only fades.
                            transition={
                              reducedMotion
                                ? { duration: 0.15, height: { duration: 0 } }
                                : expandSpring
                            }
                            className="overflow-hidden"
                          >
                            <ul className="divide-border/60 divide-y pb-1 dark:divide-white/[0.06]">
                              <li className="text-muted-foreground flex h-9 items-center gap-1 pl-12 text-xs">
                                <span className="font-mono">
                                  {shortAddress(wallet.address)}
                                </span>
                                <CopyButton
                                  address={wallet.address}
                                  network={wallet.network.name}
                                />
                              </li>
                              {walletTokens.map((token) => (
                                <TokenRow
                                  key={token.symbol}
                                  token={token}
                                  logoClassName="size-7"
                                  className="h-12 pr-0 pl-12"
                                />
                              ))}
                            </ul>
                          </motion.div>
                        ) : null}
                      </li>
                    );
                  })}
                </ul>
              </div>
            )}

            {onBridge ? (
              <button
                type="button"
                onClick={onBridge}
                className={cn(
                  "bg-background/70 hover:bg-background focus-visible:ring-ring mt-2 flex h-10 w-full items-center justify-center gap-2 rounded-full text-sm font-medium transition-[scale,background-color] duration-150 ease-out focus-visible:ring-2 focus-visible:outline-none active:scale-[0.97] dark:bg-white/[0.05] dark:hover:bg-white/[0.08]",
                  surfaceBorder,
                )}
              >
                <ArrowLeftRight className="size-4" aria-hidden />
                Bridge to trade
              </button>
            ) : null}
          </section>
        ) : null}
      </div>
    </>
  );
}
