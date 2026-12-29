"use client";
// The coin, wallet and phone screens that open over the card.

import { useEffect, useState } from "react";
import type { RefObject } from "react";
import {
  ArrowUpRight,
  Check,
  ChevronLeft,
  ChevronsUpDown,
  QrCode,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Alert, Countdown, Logo } from "./crypto-checkout-parts";
import type {
  CheckoutCoin,
  CheckoutWalletOption,
} from "./crypto-checkout-utils";

const FOCUS =
  "focus-visible:outline-ring focus-visible:outline-2 focus-visible:outline-offset-2 outline-none";
const SURFACE = "bg-foreground/[0.045] hover:bg-foreground/[0.075]";
const BOX = "border-input bg-popover overflow-hidden rounded-[14px] border";
const BOX_ROW =
  "flex h-[62px] w-full items-center gap-3 px-3.5 text-left outline-none focus-visible:outline-ring focus-visible:outline-2 focus-visible:-outline-offset-2";
const LIST_ROW = `${SURFACE} flex h-[58px] w-full items-center gap-3 rounded-[14px] px-3 text-left transition-[scale,background-color] duration-150 active:scale-[0.985] ${FOCUS}`;

/** The top row of a sub-screen: back button and title. The back button gets focus when the screen opens. */
function ViewHeader({
  id,
  title,
  backRef,
  onBack,
}: {
  id: string;
  title: string;
  backRef: RefObject<HTMLButtonElement | null>;
  onBack: () => void;
}) {
  return (
    <header className="grid h-10 grid-cols-[2.5rem_1fr_2.5rem] items-center">
      <button
        ref={backRef}
        type="button"
        aria-label="Back"
        onClick={onBack}
        className={cn(
          SURFACE,
          "grid size-10 place-items-center rounded-full transition-[scale,background-color] duration-150 active:scale-95",
          FOCUS,
        )}
      >
        <ChevronLeft className="-ml-0.5 size-5" aria-hidden="true" />
      </button>
      <h3 id={id} className="text-center font-semibold">
        {title}
      </h3>
    </header>
  );
}

/** The wallet list. Each row connects one wallet. The phone row starts a code, when the provider supports it. */
export function WalletsView({
  titleId,
  wallets,
  connecting,
  connectedId,
  error,
  backRef,
  onBack,
  onPick,
  onPhone,
}: {
  titleId: string;
  wallets: CheckoutWalletOption[];
  /** The wallet being connected, or "phone" while it waits. */
  connecting?: string;
  connectedId?: string;
  error?: string;
  backRef: RefObject<HTMLButtonElement | null>;
  onBack: () => void;
  onPick: (id: string) => void;
  /** Shows the phone row when set. */
  onPhone?: () => void;
}) {
  return (
    <>
      <ViewHeader
        id={titleId}
        title="Choose a wallet"
        backRef={backRef}
        onBack={onBack}
      />
      {error && <Alert className="mt-3">{error}</Alert>}
      <div className="mt-4 space-y-1.5">
        {wallets.map((option) => {
          const link = !!option.installUrl && !option.installed;
          const status =
            connecting === option.id
              ? "Connecting"
              : option.id === connectedId
                ? "Connected"
                : link
                  ? "Get"
                  : "";
          const content = (
            <>
              <Logo
                src={option.icon}
                name={option.name}
                className="size-9 rounded-[10px]"
              />
              <span className="min-w-0 flex-1 truncate text-[15px] leading-5 font-medium">
                {option.name}
              </span>
              <span className="text-muted-foreground flex shrink-0 items-center gap-1.5 text-sm tabular-nums">
                {status === "Get" ? (
                  <>
                    Get
                    <ArrowUpRight className="size-3.5" aria-hidden="true" />
                  </>
                ) : (
                  status || (
                    <ChevronLeft
                      className="size-4 rotate-180"
                      aria-hidden="true"
                    />
                  )
                )}
              </span>
            </>
          );
          return link ? (
            <a
              key={option.id}
              href={option.installUrl}
              target="_blank"
              rel="noopener noreferrer"
              className={LIST_ROW}
            >
              {content}
            </a>
          ) : (
            <button
              key={option.id}
              type="button"
              aria-disabled={connecting !== undefined || undefined}
              onClick={() => !connecting && onPick(option.id)}
              className={cn(
                LIST_ROW,
                connecting && connecting !== option.id && "opacity-40",
              )}
            >
              {content}
            </button>
          );
        })}
        {onPhone && (
          // Pointless on the phone that would have to scan it.
          <button
            type="button"
            aria-disabled={connecting !== undefined || undefined}
            onClick={() => connecting === undefined && onPhone?.()}
            className={cn(
              LIST_ROW,
              "[@media(hover:none)]:hidden",
              connecting !== undefined && "opacity-40",
            )}
          >
            <span className="bg-foreground/[0.06] grid size-9 shrink-0 place-items-center rounded-[10px]">
              <QrCode className="size-5" aria-hidden="true" />
            </span>
            <span className="min-w-0 flex-1 truncate text-[15px] leading-5 font-medium">
              Wallet on my phone
            </span>
            <ChevronLeft
              className="text-muted-foreground size-4 shrink-0 rotate-180"
              aria-hidden="true"
            />
          </button>
        )}
      </div>
    </>
  );
}

/** The coin list. Picking a coin hands it to the card, which closes this list. */
export function CoinsView({
  titleId,
  coins,
  value,
  backRef,
  onBack,
  onPick,
}: {
  titleId: string;
  coins: CheckoutCoin[];
  value: string;
  backRef: RefObject<HTMLButtonElement | null>;
  onBack: () => void;
  onPick: (coin: CheckoutCoin) => void;
}) {
  return (
    <>
      <ViewHeader
        id={titleId}
        title="Pay with"
        backRef={backRef}
        onBack={onBack}
      />
      <div className="mt-4 space-y-1.5">
        {coins.map((coin) => {
          const current = coin.id === value;
          return (
            <button
              key={coin.id}
              type="button"
              aria-pressed={current}
              onClick={() => onPick(coin)}
              className={LIST_ROW}
            >
              <Logo src={coin.icon} name={coin.symbol} className="size-9" />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[15px] leading-5 font-medium">
                  {coin.symbol}
                </span>
                <span className="text-muted-foreground block truncate text-sm leading-5">
                  on {coin.network}
                </span>
              </span>
              <span className="flex shrink-0 items-center gap-2 text-[15px] font-medium tabular-nums">
                {coin.amount}
                <Check
                  className={cn("size-4", !current && "invisible")}
                  aria-hidden="true"
                />
              </span>
            </button>
          );
        })}
      </div>
    </>
  );
}

/** An empty path means the code could not be drawn. */
type Code = { uri: string; path: string; size: number };

/** Draws the phone wallet's code. The QR library loads only when it is needed. */
function PhoneQr({ uri }: { uri?: string }) {
  const [code, setCode] = useState<Code>();
  useEffect(() => {
    if (!uri) return;
    const target = uri;
    // `current` drops a code that finishes late, so an old one cannot replace the newer one.
    let current = true;
    void import("qrcode")
      .then(({ create }) => {
        if (!current) return;
        const { modules } = create(target, { errorCorrectionLevel: "M" });
        let path = "";
        for (let row = 0; row < modules.size; row += 1)
          for (let col = 0; col < modules.size; col += 1)
            if (modules.get(row, col)) path += `M${col} ${row}h1v1h-1z`;
        setCode({ uri: target, path, size: modules.size });
      })
      .catch(() => {
        if (current) setCode({ uri: target, path: "", size: 0 });
      });
    return () => {
      current = false;
    };
  }, [uri]);

  const shown = code?.uri === uri ? code : undefined;
  const failed = !!shown && !shown.path;
  const drawn = shown?.path ? shown : undefined;
  // White in both themes: phone cameras need the contrast.
  return (
    <div className="mx-auto mt-5 flex size-[228px] items-center justify-center rounded-[18px] bg-white p-[18px] ring-1 ring-black/10">
      {failed ? (
        <p role="alert" className="text-center text-sm text-balance text-black">
          Couldn’t draw the code. Copy the link instead.
        </p>
      ) : drawn ? (
        <svg
          viewBox={`0 0 ${drawn.size} ${drawn.size}`}
          shapeRendering="crispEdges"
          role="img"
          aria-label="QR code to connect a phone wallet"
          className="size-full text-black"
        >
          <path d={drawn.path} fill="currentColor" />
        </svg>
      ) : (
        <div
          role="status"
          aria-label="Loading QR code"
          className="size-full animate-pulse rounded-[8px] bg-black/8 motion-reduce:animate-none"
        />
      )}
    </div>
  );
}

/** The phone screen: the code, a copy button, and Try again when the connect failed. */
export function PhoneView({
  titleId,
  uri,
  error,
  backRef,
  onBack,
  onRetry,
}: {
  titleId: string;
  uri?: string;
  error?: string;
  backRef: RefObject<HTMLButtonElement | null>;
  onBack: () => void;
  onRetry: () => void;
}) {
  const [copy, setCopy] = useState<"idle" | "copied" | "failed">("idle");
  useEffect(() => {
    if (copy === "idle") return;
    const timer = setTimeout(() => setCopy("idle"), 1600);
    return () => clearTimeout(timer);
  }, [copy]);

  /** Copies the wallet link. The button shows Copied or Couldn’t copy for 1.6 seconds. */
  const copyLink = async () => {
    if (!uri) return;
    try {
      await navigator.clipboard.writeText(uri);
      setCopy("copied");
    } catch {
      setCopy("failed");
    }
  };

  return (
    <>
      <ViewHeader
        id={titleId}
        title="Scan with your phone"
        backRef={backRef}
        onBack={onBack}
      />
      {error && <Alert className="mt-3">{error}</Alert>}
      <PhoneQr uri={uri} />
      <p className="text-muted-foreground mt-4 text-center text-sm text-balance">
        Open your wallet app and point it at the code.
      </p>
      <button
        type="button"
        aria-disabled={(!uri && !error) || undefined}
        onClick={() => (error ? onRetry() : void copyLink())}
        className={cn(
          SURFACE,
          "mt-5 h-12 w-full rounded-[14px] text-[15px] font-medium transition-[scale,background-color] duration-150 active:scale-[0.98] aria-disabled:pointer-events-none aria-disabled:opacity-50",
          FOCUS,
        )}
      >
        {error
          ? "Try again"
          : copy === "copied"
            ? "Copied"
            : copy === "failed"
              ? "Couldn’t copy"
              : "Copy link"}
      </button>
    </>
  );
}

/** The coin and wallet box under the tiles, with its quiet price line. */
export function CryptoPanel({
  coin,
  coins,
  linked,
  walletOption,
  balance,
  low,
  counting,
  expired,
  onCoins,
  onWallet,
  onExpire,
}: {
  coin: CheckoutCoin;
  coins: CheckoutCoin[];
  linked: boolean;
  walletOption?: CheckoutWalletOption;
  /** Shown only while a wallet is linked. */
  balance?: string;
  low: boolean;
  counting: boolean;
  expired: boolean;
  onCoins: (from: HTMLElement) => void;
  onWallet: (from: HTMLElement) => void;
  onExpire: (expiresAt: number) => void;
}) {
  const coinRow = (
    <>
      <span className="relative shrink-0">
        <Logo src={coin.icon} name={coin.symbol} className="size-9" />
        {coin.networkIcon && (
          <Logo
            src={coin.networkIcon}
            name={coin.network}
            className="ring-popover absolute -right-0.5 -bottom-0.5 size-3.5 rounded-[4px] ring-2"
          />
        )}
      </span>
      <span className="min-w-0 flex-1">
        <span
          className="block truncate text-[17px] leading-6 font-semibold tracking-tight tabular-nums"
          title={`${coin.amount} ${coin.symbol}`}
        >
          {coin.amount} {coin.symbol}
        </span>
        <span
          className="text-muted-foreground block truncate text-sm leading-5"
          title={`on ${coin.network}`}
        >
          on {coin.network}
        </span>
      </span>
    </>
  );

  const price = expired ? (
    "This price has expired."
  ) : coin.expiresAt ? (
    <>
      Price held for{" "}
      <Countdown
        expiresAt={coin.expiresAt}
        active={counting}
        onExpire={onExpire}
      />
      .
    </>
  ) : coin.rate ? (
    `${coin.rate}.`
  ) : null;
  const fee = coin.fee
    ? `Network fee ${coin.fee.charAt(0).toLowerCase()}${coin.fee.slice(1)}.`
    : null;

  return (
    <>
      <div className={BOX}>
        {coins.length > 1 ? (
          <button
            type="button"
            onClick={(event) => onCoins(event.currentTarget)}
            className={cn(BOX_ROW, "hover:bg-muted/60")}
          >
            {coinRow}
            <ChevronsUpDown
              className="text-muted-foreground size-4 shrink-0"
              aria-hidden="true"
            />
            <span className="sr-only">Change coin</span>
          </button>
        ) : (
          <div className={BOX_ROW}>{coinRow}</div>
        )}
        {linked && (
          <button
            type="button"
            onClick={(event) => onWallet(event.currentTarget)}
            className={cn(BOX_ROW, "border-input hover:bg-muted/60 border-t")}
          >
            <Logo
              src={walletOption?.icon}
              name={walletOption?.name ?? ""}
              className="size-9 rounded-[10px]"
            />
            <span className="min-w-0 flex-1">
              <span
                className="block truncate text-[15px] leading-6 font-medium"
                title={walletOption?.name}
              >
                {walletOption?.name}
              </span>
              <span className="text-muted-foreground flex items-center text-sm leading-5 tabular-nums">
                {low && (
                  <span
                    aria-hidden="true"
                    className="bg-destructive mr-1.5 size-[7px] shrink-0 rounded-full"
                  />
                )}
                <span className="min-w-0 truncate">
                  {balance === undefined
                    ? "Connected"
                    : `${balance} ${coin.symbol} available`}
                </span>
              </span>
            </span>
            <ChevronsUpDown
              className="text-muted-foreground size-4 shrink-0"
              aria-hidden="true"
            />
            <span className="sr-only">Change wallet</span>
          </button>
        )}
      </div>
      {(price || fee) && (
        <p className="text-muted-foreground mt-3 px-0.5 text-sm tabular-nums">
          {price}
          {price && fee && " "}
          {fee}
        </p>
      )}
    </>
  );
}
