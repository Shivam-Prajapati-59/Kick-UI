"use client";

import { useEffect, useMemo, useState, type ReactNode } from "react";
import {
  AnimatePresence,
  motion,
  useIsPresent,
  type HTMLMotionProps,
} from "motion/react";
import {
  ArrowLeft,
  AtSign,
  Check,
  ChevronDown,
  Copy,
  Mail,
  Wallet,
  X,
} from "lucide-react";
import { create as createQrCode } from "qrcode";
import { PixelButton } from "@/components/ui/pixel-button";
import { cn } from "@/lib/utils";
import {
  addressGradient,
  changeTone,
  expandSpring,
  formatAmount,
  formatPercent,
  formatUsd,
  primaryButton,
  signFor,
  surfaceRing,
  type AccountIdentity,
  type WalletNetwork,
  type WalletToken,
} from "./embedded-wallet-utils";

// A token's logo, falling back to its first letter when it is missing or broken.
export function TokenLogo({
  symbol,
  logo,
  className,
}: {
  symbol: string;
  logo?: string;
  className?: string;
}) {
  const [failedLogo, setFailedLogo] = useState<string | null>(null);

  if (!logo || failedLogo === logo) {
    return (
      <span
        aria-hidden
        className={cn(
          "bg-muted text-muted-foreground grid shrink-0 place-items-center rounded-full text-[11px] font-semibold",
          className,
        )}
      >
        {symbol.charAt(0).toUpperCase()}
      </span>
    );
  }

  return (
    <>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={logo}
        alt=""
        draggable={false}
        onError={() => setFailedLogo(logo)}
        className={cn("bg-muted shrink-0 rounded-full object-cover", className)}
      />
    </>
  );
}

// One token in a balance list: logo, symbol, price and 24h change, then
// USD value over balance. `showNetwork` adds the chain badge to the logo.
export function TokenRow({
  token,
  showNetwork = false,
  logoClassName,
  className,
}: {
  token: WalletToken;
  showNetwork?: boolean;
  logoClassName: string;
  className: string;
}) {
  const change = token.change24h;
  return (
    <li className={cn("flex items-center gap-3", className)}>
      <div className="relative shrink-0">
        <TokenLogo
          symbol={token.symbol}
          logo={token.logo}
          className={logoClassName}
        />
        {showNetwork && token.network && !token.native ? (
          <NetworkLogo
            network={token.network}
            className={cn(
              "absolute -right-0.5 -bottom-0.5 size-4 ring-2",
              surfaceRing,
            )}
          />
        ) : null}
      </div>
      <div className="min-w-0 flex-1">
        <p className="text-sm font-medium">{token.symbol}</p>
        {token.price != null || change != null ? (
          <p className="text-muted-foreground mt-0.5 text-xs">
            {token.price != null ? <span>{formatUsd(token.price)}</span> : null}
            {token.price != null && change != null ? (
              <span>{" \u00b7 "}</span>
            ) : null}
            {change != null ? (
              <span className={changeTone(change)}>
                {signFor(change)}
                {formatPercent(change)}
              </span>
            ) : null}
          </p>
        ) : null}
      </div>
      <div className="shrink-0 text-right">
        <p className="text-sm font-medium tabular-nums">
          {formatUsd(token.usdValue)}
        </p>
        <p className="text-muted-foreground mt-0.5 text-xs tabular-nums">
          {formatAmount(token.balance)} {token.symbol}
        </p>
      </div>
    </li>
  );
}

// A chain's logo, with the same fallback as a token.
export function NetworkLogo({
  network,
  className,
}: {
  network: WalletNetwork;
  className?: string;
}) {
  return (
    <TokenLogo
      symbol={network.name}
      logo={network.logo}
      className={className}
    />
  );
}

// The address as a QR code. Error correction is on High because the chain logo
// covers the middle.
export function QrCard({
  value,
  size,
  network,
}: {
  value: string;
  size: number;
  network: WalletNetwork;
}) {
  // One path for the whole code: ~800 rects become a single DOM node.
  const { count, path } = useMemo(() => {
    if (!value) return { count: 0, path: "" };
    const { modules } = createQrCode(value, { errorCorrectionLevel: "H" });
    let d = "";
    for (let row = 0; row < modules.size; row += 1) {
      for (let col = 0; col < modules.size; col += 1) {
        if (modules.get(row, col)) d += `M${col} ${row}h1v1h-1z`;
      }
    }
    return { count: modules.size, path: d };
  }, [value]);
  const quietZone = 1;
  const total = count + quietZone * 2;

  return (
    <div className="rounded-2xl bg-white p-3">
      <div className="relative" style={{ width: size, height: size }}>
        <svg
          width={size}
          height={size}
          viewBox={`${-quietZone} ${-quietZone} ${total} ${total}`}
          shapeRendering="crispEdges"
          role="img"
          aria-label={`QR code for ${network.name} address`}
        >
          <path d={path} fill="#0a0a0a" />
        </svg>
        <span className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-white p-1">
          <NetworkLogo network={network} className="size-8" />
        </span>
      </div>
    </div>
  );
}

// A colored dot standing in for an address.
export function AddressAvatar({
  address,
  className,
}: {
  address: string;
  className?: string;
}) {
  return (
    <span
      aria-hidden
      className={cn("shrink-0 rounded-full", className)}
      style={{ background: addressGradient(address) }}
    />
  );
}

// Copies the address, then reports "copied" or "failed" for 1.5 seconds.
function useCopied(address: string) {
  // Keyed to the copied address, so switching address drops the tick.
  const [copiedFor, setCopiedFor] = useState<string | null>(null);
  const [failedFor, setFailedFor] = useState<string | null>(null);
  const copied = address !== "" && copiedFor === address;
  const failed = address !== "" && failedFor === address;

  useEffect(() => {
    if (copiedFor === null && failedFor === null) return;
    const timer = window.setTimeout(() => {
      setCopiedFor(null);
      setFailedFor(null);
    }, 1500);
    return () => window.clearTimeout(timer);
  }, [copiedFor, failedFor]);

  async function copy() {
    if (!address) return;
    try {
      await navigator.clipboard.writeText(address);
      setCopiedFor(address);
      setFailedFor(null);
    } catch {
      setCopiedFor(null);
      setFailedFor(address);
    }
  }

  return { copied, failed, copy };
}

// Crossfades Copy into its result so the swap reads as one icon changing.
function CopyIcon({
  copied,
  failed = false,
  className,
}: {
  copied: boolean;
  failed?: boolean;
  className: string;
}) {
  const icon =
    "[grid-area:1/1] transition-[opacity,scale,filter] duration-150 ease-out motion-reduce:transition-opacity";
  const hidden =
    "scale-50 opacity-0 blur-[2px] motion-reduce:scale-100 motion-reduce:blur-none";
  return (
    <span aria-hidden className="grid place-items-center">
      <Copy className={cn(icon, className, (copied || failed) && hidden)} />
      <Check className={cn(icon, className, !copied && hidden)} />
      <X className={cn(icon, className, !failed && hidden)} />
    </span>
  );
}

// Small icon button beside an address.
export function CopyButton({
  address,
  network,
}: {
  address: string;
  network: string;
}) {
  const { copied, failed, copy } = useCopied(address);

  return (
    <button
      type="button"
      onClick={copy}
      aria-label={`Copy ${network} address`}
      title={failed ? "Couldn't copy" : "Copy address"}
      className="text-muted-foreground hover:text-foreground hover:bg-muted focus-visible:ring-ring grid size-6 shrink-0 place-items-center rounded-full transition-colors focus-visible:ring-2 focus-visible:outline-none"
    >
      <CopyIcon copied={copied} failed={failed} className="size-3.5" />
      <span className="sr-only" aria-live="polite">
        {copied ? "Copied" : failed ? "Couldn't copy" : ""}
      </span>
    </button>
  );
}

// Crossfades a button label when its state changes; exit is quicker than enter.
export function SwapLabel({
  id,
  reducedMotion,
  children,
}: {
  id: string;
  reducedMotion: boolean;
  children: ReactNode;
}) {
  const shift = reducedMotion ? 0 : 6;
  const blur = reducedMotion ? "blur(0px)" : "blur(2px)";
  return (
    <AnimatePresence mode="popLayout" initial={false}>
      <motion.span
        key={id}
        initial={{ opacity: 0, y: shift, filter: blur }}
        animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
        exit={{
          opacity: 0,
          y: -shift,
          filter: blur,
          transition: { type: "spring", bounce: 0, duration: 0.15 },
        }}
        transition={{ type: "spring", bounce: 0, duration: 0.25 }}
        className="inline-flex items-center gap-2 whitespace-nowrap"
      >
        {children}
      </motion.span>
    </AnimatePresence>
  );
}

// Full-width copy button at the bottom of Fund and Receive.
export function PrimaryCopyButton({
  address,
  reducedMotion,
}: {
  address: string;
  reducedMotion: boolean;
}) {
  const { copied, failed, copy } = useCopied(address);

  return (
    <PixelButton onClick={copy} className={primaryButton}>
      <span className="inline-flex items-center gap-2">
        <CopyIcon copied={copied} className="size-4" />
        <SwapLabel
          id={copied ? "copied" : failed ? "failed" : "idle"}
          reducedMotion={reducedMotion}
        >
          {copied ? "Copied" : failed ? "Couldn't copy" : "Copy address"}
        </SwapLabel>
      </span>
      <span className="sr-only" aria-live="polite">
        {copied ? "Address copied" : failed ? "Couldn't copy" : ""}
      </span>
    </PixelButton>
  );
}

export const METHOD_LABEL: Record<AccountIdentity["method"], string> = {
  google: "Google",
  email: "email",
  apple: "Apple",
  x: "X",
  wallet: "wallet",
};

// How the visitor signed in: Google, email, wallet or a social handle.
export function MethodMark({ method }: { method: AccountIdentity["method"] }) {
  if (method === "google") {
    return (
      <svg viewBox="0 0 24 24" aria-hidden className="size-3.5 shrink-0">
        <path
          fill="#4285F4"
          d="M23.5 12.27c0-.85-.08-1.67-.22-2.45H12v4.64h6.46a5.52 5.52 0 0 1-2.4 3.62v3h3.88c2.27-2.09 3.56-5.17 3.56-8.81z"
        />
        <path
          fill="#34A853"
          d="M12 24c3.24 0 5.96-1.07 7.94-2.91l-3.88-3c-1.07.72-2.45 1.15-4.06 1.15-3.12 0-5.77-2.11-6.71-4.95H1.28v3.1A12 12 0 0 0 12 24z"
        />
        <path
          fill="#FBBC05"
          d="M5.29 14.29a7.2 7.2 0 0 1 0-4.58v-3.1H1.28a12 12 0 0 0 0 10.78l4.01-3.1z"
        />
        <path
          fill="#EA4335"
          d="M12 4.77c1.76 0 3.34.61 4.59 1.8l3.44-3.44A11.96 11.96 0 0 0 12 0 12 12 0 0 0 1.28 6.61l4.01 3.1C6.23 6.88 8.88 4.77 12 4.77z"
        />
      </svg>
    );
  }
  const Icon =
    method === "email" ? Mail : method === "wallet" ? Wallet : AtSign;
  return (
    <Icon
      aria-hidden
      className="text-muted-foreground size-3.5 shrink-0"
      strokeWidth={2}
    />
  );
}

// A page leaving under AnimatePresence stays visible but takes no input.
export function Page(props: HTMLMotionProps<"div">) {
  const isPresent = useIsPresent();
  return <motion.div {...props} inert={!isPresent} />;
}

// Round icon button in a page header (Back, Activity, Settings, Close).
export function HeaderIconButton({
  label,
  onClick,
  disabled,
  children,
}: {
  label: string;
  onClick: () => void;
  disabled?: boolean;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={onClick}
      disabled={disabled}
      className="text-foreground/70 hover:text-foreground hover:bg-background focus-visible:ring-ring grid size-9 place-items-center rounded-full transition-[scale,background-color,color] duration-100 ease-out focus-visible:ring-2 focus-visible:outline-none active:scale-[0.92] disabled:pointer-events-none disabled:opacity-40 dark:hover:bg-white/[0.08]"
    >
      {children}
    </button>
  );
}

// The arrow on anything that opens. Reduced motion turns it over at once: the
// direction still says "open", only the spin is gone.
export function DisclosureChevron({
  open,
  reducedMotion,
  className,
}: {
  open: boolean;
  reducedMotion: boolean;
  className?: string;
}) {
  return (
    <motion.span
      aria-hidden
      initial={false}
      animate={{ rotate: open ? 180 : 0 }}
      transition={reducedMotion ? { duration: 0 } : expandSpring}
      // Rotating lifts it above a row's button; let taps pass through.
      className={cn(
        "text-muted-foreground pointer-events-none size-4 shrink-0",
        className,
      )}
    >
      <ChevronDown className="size-full" />
    </motion.span>
  );
}

// The dropdown surface used by every picker in the wallet.
export function MenuPanel({
  reducedMotion,
  className,
  children,
}: {
  reducedMotion: boolean;
  className?: string;
  children: ReactNode;
}) {
  return (
    <motion.div
      // Drops out of its trigger: a short slide makes the open readable.
      initial={{
        opacity: 0,
        scale: reducedMotion ? 1 : 0.96,
        y: reducedMotion ? 0 : -8,
      }}
      animate={{ opacity: 1, scale: 1, y: 0 }}
      exit={{
        opacity: 0,
        scale: reducedMotion ? 1 : 0.96,
        y: reducedMotion ? 0 : -4,
        transition: { type: "spring", bounce: 0, duration: 0.15 },
      }}
      transition={{
        type: "spring",
        bounce: 0,
        duration: reducedMotion ? 0.15 : 0.24,
      }}
      className={cn(
        "bg-card ring-border/60 absolute top-full z-20 mt-1 origin-top rounded-2xl p-1 shadow-lg ring-1",
        className,
      )}
    >
      {children}
    </motion.div>
  );
}

// Rolls only the characters that changed, so a new balance reads as an update.
// With reduced motion it is plain text.
export function RollingNumber({
  value,
  reducedMotion,
}: {
  value: string;
  reducedMotion: boolean;
}) {
  if (reducedMotion) return <>{value}</>;
  const chars = value.split("");
  const spring = { type: "spring", bounce: 0, duration: 0.4 } as const;
  const enter = { opacity: 0, y: "0.35em", filter: "blur(4px)" };
  const exit = { opacity: 0, y: "-0.35em", filter: "blur(4px)" };
  return (
    <span className="inline-flex">
      <span className="sr-only">{value}</span>
      <span aria-hidden className="inline-flex">
        <AnimatePresence mode="popLayout" initial={false}>
          {chars.map((char, i) => {
            const key = chars.length - i;
            if (!/\d/.test(char)) {
              return (
                <motion.span
                  key={key}
                  layout
                  initial={enter}
                  animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
                  exit={exit}
                  transition={spring}
                  className="inline-block"
                >
                  {char}
                </motion.span>
              );
            }
            return (
              <motion.span
                key={key}
                layout
                initial={enter}
                animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
                exit={exit}
                transition={spring}
                className="relative inline-block overflow-hidden"
              >
                <span className="invisible">{char}</span>
                <motion.span
                  initial={false}
                  animate={{ y: `${-Number(char) * 10}%` }}
                  transition={{ type: "spring", bounce: 0, duration: 0.55 }}
                  className="absolute inset-x-0 top-0 flex flex-col"
                >
                  {Array.from({ length: 10 }, (_, d) => (
                    <span key={d} className="text-center">
                      {d}
                    </span>
                  ))}
                </motion.span>
              </motion.span>
            );
          })}
        </AnimatePresence>
      </span>
    </span>
  );
}

// The header every inner page shares: back on the left, title centred,
// close on the right when the host can close the wallet.
export function PageHeader({
  title,
  subtitle,
  onBack,
  onClose,
  backDisabled,
  closeDisabled,
}: {
  title: string;
  subtitle?: string;
  onBack: () => void;
  onClose?: () => void;
  backDisabled?: boolean;
  closeDisabled?: boolean;
}) {
  return (
    <div
      className={cn(
        "grid grid-cols-[36px_1fr_36px] items-center px-3",
        // Two lines need more room above, or the title crowds the frame edge.
        subtitle ? "h-16 pt-1.5" : "h-14",
      )}
    >
      <HeaderIconButton label="Back" onClick={onBack} disabled={backDisabled}>
        <ArrowLeft className="size-4" aria-hidden />
      </HeaderIconButton>
      <div className="min-w-0 text-center">
        <h2 className="text-[15px] leading-tight font-medium">{title}</h2>
        {subtitle ? (
          <p className="text-muted-foreground truncate text-[11px]">
            {subtitle}
          </p>
        ) : null}
      </div>
      <div className="flex justify-end">
        {onClose ? (
          <HeaderIconButton
            label="Close"
            // Closing mid-send would lose the receipt; wait for the result.
            disabled={closeDisabled}
            onClick={onClose}
          >
            <X className="size-4" aria-hidden />
          </HeaderIconButton>
        ) : null}
      </div>
    </div>
  );
}
