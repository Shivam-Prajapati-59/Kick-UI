"use client";

import { useState, type PointerEvent, type ReactNode, type Ref } from "react";
import { flushSync } from "react-dom";
import { ArrowRight, Mail, QrCode } from "lucide-react";
import { cn } from "@/lib/utils";
import {
  CopyLabel,
  shortAddress,
  useCopy,
  useLate,
  WalletLogo,
  type WalletConnection,
  type WalletOption,
} from "./connect-wallet-parts";

// The pop-up has its own light and dark look, so it never reads the page's tokens.
export const focusRing =
  "outline-none focus-visible:ring-2 focus-visible:ring-(--cw-ink)";
export const press =
  "transition-[scale,background-color,color] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] active:scale-[0.97]";
export const wideButton = cn(
  "flex h-[52px] w-full items-center justify-center gap-2 rounded-[calc(var(--cw-radius)*0.5625)] px-4 text-[15px] font-medium [&_svg]:size-4",
  press,
  focusRing,
);
export const solid = "bg-(--cw-primary) text-(--cw-on-primary)";
/** A faded black button turns muddy over the colors behind it. */
export const notReady = "bg-(--cw-ink)/12 text-(--cw-ink)/55";
export const pane =
  "bg-(--cw-paper)/75 shadow-[0_1px_2px_color-mix(in_oklab,var(--cw-shadow)_6%,transparent)]";
export const softButton = cn(
  pane,
  "[@media(hover:hover)]:hover:bg-(--cw-paper)",
);
export const quiet = "text-(--cw-ink)/65";

/** A small link or button below the main one. */
export const quietButton = cn(
  "mx-auto flex h-10 w-fit items-center gap-2 rounded-[calc(var(--cw-radius)*0.375)] px-3 text-sm transition-colors duration-150 hover:text-(--cw-ink) [&_svg]:size-4",
  quiet,
  focusRing,
);

/** The usual way out. The arrow takes a small step on hover. */
export function LeaveIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className="overflow-visible"
    >
      <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
      <path
        d="M9 12h12m-5-5 5 5-5 5"
        className="transition-transform duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] motion-reduce:transition-none [@media(hover:hover)]:motion-safe:group-hover/leave:translate-x-[2.5px]"
      />
    </svg>
  );
}

/** How long a wallet can stay quiet before we say where to look. */
const HINT_MS = 8000;

export function Panel({
  active,
  className,
  children,
}: {
  active: boolean;
  className?: string;
  children: ReactNode;
}) {
  return (
    <div
      inert={!active}
      className={cn(
        "absolute inset-0 [scrollbar-width:none] overflow-x-hidden overflow-y-auto transition-opacity delay-75 duration-250 ease-out [&::-webkit-scrollbar]:hidden",
        !active && "opacity-0 delay-0 duration-100",
        className,
      )}
    >
      {children}
    </div>
  );
}

export function Heading({ children }: { children: ReactNode }) {
  return (
    <p className="text-[27px] leading-[1.1] [font-weight:var(--cw-title)] tracking-[-0.04em] text-balance">
      {children}
    </p>
  );
}

/** Room for the large title above the wallets. */
const LIST_TOP = 116;

export function ListTitle({
  ref,
  changing,
  children,
  size = 34,
  align = "left",
}: {
  ref: Ref<HTMLParagraphElement>;
  /** Someone looks for another wallet. */
  changing: boolean;
  children?: string;
  size?: number;
  align?: "left" | "center";
}) {
  return (
    <p
      ref={ref}
      aria-hidden="true"
      // Your own title can be one line or two.
      style={{
        height:
          children && !changing ? undefined : LIST_TOP + (size - 34) * 2.08,
        fontSize: size,
        textAlign: align,
      }}
      className={cn(
        "shrink-0 px-5 leading-[1.04] [font-weight:var(--cw-title)] tracking-[-0.045em]",
        // One line, below the back arrow.
        changing ? "pt-[60px]" : "pt-5 pb-[21px]",
      )}
    >
      {changing ? (
        "Switch wallet"
      ) : children ? (
        <span
          className={cn(
            "line-clamp-2 pb-1 text-balance",
            align === "center" ? "px-12" : "pr-12",
          )}
        >
          {children}
        </span>
      ) : (
        <>
          Connect
          <br />a wallet
        </>
      )}
    </p>
  );
}

/** The line under a heading. Swaps to `hint` when the wallet stays quiet. */
export function Detail({
  waiting = false,
  hint,
  children,
}: {
  waiting?: boolean;
  hint?: string;
  children: ReactNode;
}) {
  const late = useLate(waiting, HINT_MS) && hint;
  return (
    <p
      key={late ? "hint" : "text"}
      className={cn(
        "mt-2 line-clamp-3 min-h-5 text-sm text-pretty break-words",
        quiet,
        late && "transition-opacity duration-250 starting:opacity-0",
      )}
    >
      {late || children}
    </p>
  );
}

/** For a bug report or a support chat. */
export function CopyError({ error }: { error?: WalletConnection["error"] }) {
  const [copied, copy] = useCopy();
  const message = !error?.rejected && error?.message;
  if (!message) return null;
  return (
    <button
      type="button"
      onClick={() => void copy(message)}
      className={cn(quietButton, "mt-1")}
    >
      <CopyLabel state={copied}>Copy error</CopyLabel>
    </button>
  );
}

export function IconButton({
  label,
  onClick,
  children,
}: {
  label: string;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      onClick={onClick}
      className={cn(
        "pointer-events-auto grid size-10 place-items-center rounded-full bg-(--cw-paper)/55 [&_svg]:size-[18px] [@media(hover:hover)]:hover:bg-(--cw-paper)",
        press,
        focusRing,
      )}
    >
      {children}
    </button>
  );
}

// Each gap is shorter than the last, so the list lands as one wave.
const WAVE = [40, 80, 112, 136];
const rowIn =
  "relative transition-[translate,opacity] duration-300 ease-[cubic-bezier(0.23,1,0.32,1)] starting:opacity-0 motion-safe:starting:translate-y-2.5";
const row = cn(
  "group/row flex h-[60px] w-full items-center gap-3.5 rounded-[calc(var(--cw-radius)*0.5625)] px-2.5 text-left transition-[scale] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] active:scale-[0.98]",
  focusRing,
);

const tile = cn(
  "group/row flex h-[98px] w-full flex-col items-center justify-center gap-2 rounded-[calc(var(--cw-radius)*0.5625)] px-1.5 text-center transition-[scale,background-color] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] active:scale-[0.97] [@media(hover:hover)]:hover:bg-(--cw-tint)",
  focusRing,
);

/** The name and the small line below it in a tile. */
function TileText({ name, note }: { name: string; note?: ReactNode }) {
  return (
    <span className="grid w-full gap-1">
      <span className="truncate text-[13px] leading-4 font-medium">{name}</span>
      <span className={cn("h-3 text-[11px] leading-3 tabular-nums", quiet)}>
        {note}
      </span>
    </span>
  );
}

export function WalletRows({
  wallets,
  currentId,
  recent,
  travelingId,
  layout = "list",
  max = 5,
  onPick,
  rowHeight = 60,
}: {
  wallets: WalletOption[];
  /** The connected wallet, while someone looks for another one. */
  currentId?: string;
  /** Name of the wallet used last time. */
  recent?: string;
  travelingId?: string;
  layout?: "list" | "grid";
  /** A longer list shows this many wallets first. */
  max?: number;
  onPick: (wallet: WalletOption, logo: Element) => void;
  rowHeight?: number;
}) {
  const effectiveRowHeight = Math.max(44, rowHeight);
  // One highlight glides between rows. It fades in where the pointer enters.
  const [spot, setSpot] = useState({ index: 0, on: false, glide: false });
  const [all, setAll] = useState(false);
  const grid = layout === "grid";
  // Never hides a single wallet behind a row of the same size.
  const few = !all && wallets.length > max + 1;
  const listed = few ? wallets.slice(0, max) : wallets;
  const rest = wallets.slice(max);
  const pointTo = (index: number) => (event: PointerEvent) => {
    if (event.pointerType === "mouse")
      setSpot((now) => ({ index, on: true, glide: now.on }));
  };
  if (!wallets.length)
    return (
      <p className={cn("grid h-20 place-items-center text-sm", quiet)}>
        No wallet found in this browser.
      </p>
    );
  return (
    <>
      {wallets.some(({ appLink }) => appLink) ? (
        <p className={cn("px-2.5 pt-3 pb-2 text-[13px]", quiet)}>
          Continue in your wallet app
        </p>
      ) : null}
      <ul
        className={cn("relative", grid && "grid grid-cols-3 gap-1")}
        onPointerLeave={() => setSpot((now) => ({ ...now, on: false }))}
      >
        {grid ? null : (
          <span
            aria-hidden="true"
            style={{
              transform: `translateY(${spot.index * effectiveRowHeight}px)`,
              height: effectiveRowHeight,
            }}
            className={cn(
              "absolute inset-x-0 top-0 rounded-[calc(var(--cw-radius)*0.5625)] bg-(--cw-tint) duration-200 ease-[cubic-bezier(0.23,1,0.32,1)]",
              spot.glide
                ? "transition-[transform,opacity] motion-reduce:transition-opacity"
                : "transition-opacity",
              !spot.on && "opacity-0",
            )}
          />
        )}
        {listed.map((wallet, index) => {
          const app = wallet.appLink?.(window.location.href);
          const link =
            app ?? (wallet.installed ? undefined : wallet.installUrl);
          const note =
            wallet.id === currentId
              ? "Connected"
              : wallet.name === recent
                ? "Recent"
                : wallet.installed
                  ? "Installed"
                  : null;
          const content = (
            <>
              <span
                data-logo
                className={cn(
                  grid ? "size-12 shrink-0" : "size-10 shrink-0",
                  wallet.id === travelingId && "invisible",
                )}
              >
                <WalletLogo wallet={wallet} className="size-full" />
              </span>
              {grid ? (
                <TileText
                  name={wallet.name}
                  note={link ? (app ? "Open" : "Get") : note}
                />
              ) : (
                <span className="min-w-0 flex-1 truncate text-base font-medium tracking-[-0.01em]">
                  {wallet.name}
                </span>
              )}
              {grid ? null : link ? (
                <span className="rounded-full bg-(--cw-primary) px-3 py-1 text-[13px] font-medium text-(--cw-on-primary)">
                  {app ? "Open" : "Get"}
                </span>
              ) : (
                <span className="grid shrink-0 items-center justify-items-end *:[grid-area:1/1]">
                  <span
                    className={cn(
                      "text-[13px] transition-[translate,opacity] duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] group-focus-visible/row:opacity-0 [@media(hover:hover)]:group-hover/row:opacity-0 [@media(hover:hover)]:motion-safe:group-hover/row:-translate-x-2",
                      quiet,
                    )}
                  >
                    {note}
                  </span>
                  <ArrowRight
                    aria-hidden="true"
                    className="size-[18px] opacity-0 transition-[translate,opacity] duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] group-focus-visible/row:opacity-100 motion-safe:-translate-x-2 motion-safe:group-focus-visible/row:translate-x-0 [@media(hover:hover)]:group-hover/row:opacity-100 [@media(hover:hover)]:motion-safe:group-hover/row:translate-x-0"
                  />
                </span>
              )}
            </>
          );
          return (
            <li
              key={wallet.id}
              style={{
                transitionDelay: `${WAVE[all ? index - max : index] ?? 150}ms`,
              }}
              className={rowIn}
              onPointerEnter={pointTo(index)}
            >
              {link ? (
                <a
                  href={link}
                  // Phones only hand a link to an app from the same tab.
                  target={app ? undefined : "_blank"}
                  rel="noreferrer"
                  aria-label={
                    app
                      ? `Open this page in ${wallet.name}`
                      : `Get ${wallet.name}`
                  }
                  className={
                    grid
                      ? tile
                      : cn(row, "h-[max(44px,var(--cw-row-height,60px))]")
                  }
                >
                  {content}
                </a>
              ) : (
                <button
                  type="button"
                  className={
                    grid
                      ? tile
                      : cn(row, "h-[max(44px,var(--cw-row-height,60px))]")
                  }
                  onClick={(event) => {
                    const logo =
                      event.currentTarget.querySelector("[data-logo]");
                    if (logo) onPick(wallet, logo);
                  }}
                >
                  {content}
                </button>
              )}
            </li>
          );
        })}
        {few ? (
          <li
            key="more"
            style={{ transitionDelay: "150ms" }}
            className={rowIn}
            onPointerEnter={pointTo(max)}
          >
            <button
              type="button"
              className={
                grid ? tile : cn(row, "h-[max(44px,var(--cw-row-height,60px))]")
              }
              onClick={(event) => {
                const list = event.currentTarget.closest("ul");
                flushSync(() => setAll(true));
                // This row is gone: go on from the wallet that took its place.
                list
                  ?.querySelectorAll<HTMLElement>("a, button")
                  [max]?.focus({ preventScroll: true });
              }}
            >
              <span
                className={cn(
                  "grid shrink-0 grid-cols-2 place-items-center rounded-[var(--cw-logo-radius,28%)] bg-(--cw-paper)/80 p-1 inset-ring inset-ring-(--cw-ink)/10",
                  grid ? "size-12" : "size-10",
                )}
              >
                {rest.slice(0, 4).map((wallet) => (
                  <WalletLogo
                    key={wallet.id}
                    wallet={wallet}
                    className="size-3.5 text-[8px] leading-none"
                  />
                ))}
              </span>
              {grid ? (
                <TileText name="More" note={rest.length} />
              ) : (
                <>
                  <span className="min-w-0 flex-1 truncate text-base font-medium tracking-[-0.01em]">
                    More wallets
                  </span>
                  <span className={cn("text-[13px] tabular-nums", quiet)}>
                    {rest.length}
                  </span>
                </>
              )}
            </button>
          </li>
        ) : null}
      </ul>
    </>
  );
}

/** Everything below the wallets: phone, email and help. */
export function OtherWays({
  connection,
  onQr,
  onEmail,
  onLogin,
}: {
  connection: WalletConnection;
  onQr: () => void;
  onEmail: () => void;
  onLogin: (select: () => void) => void;
}) {
  const { qr, email, logins = [], newWalletUrl } = connection;
  const option = cn(
    "flex h-12 min-w-[calc(50%-4px)] flex-1 items-center justify-center gap-2 rounded-[calc(var(--cw-radius)*0.5625)] px-3 text-sm font-medium [&_svg]:size-[18px] [&_svg]:shrink-0",
    softButton,
    press,
    focusRing,
  );
  return (
    <>
      {qr || email || logins.length ? (
        <div className="flex flex-wrap gap-2 pt-2">
          {qr ? (
            <button
              type="button"
              onClick={onQr}
              // Pointless on the phone that would have to scan it.
              className={cn(option, "[@media(hover:none)]:hidden")}
            >
              <QrCode />
              Phone wallet
            </button>
          ) : null}
          {email ? (
            <button type="button" onClick={onEmail} className={option}>
              <Mail />
              Email
            </button>
          ) : null}
          {logins.map((login) => (
            <button
              key={login.id}
              type="button"
              onClick={() => onLogin(login.onSelect)}
              className={option}
            >
              {login.icon ? (
                login.mono ? (
                  <span
                    aria-hidden="true"
                    className="size-[18px] shrink-0 bg-current"
                    style={{
                      mask: `url("${login.icon}") center / contain no-repeat`,
                      WebkitMask: `url("${login.icon}") center / contain no-repeat`,
                    }}
                  />
                ) : (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={login.icon} alt="" className="size-[18px]" />
                )
              ) : null}
              <span className="truncate">{login.label}</span>
            </button>
          ))}
        </div>
      ) : null}
      {newWalletUrl ? (
        <a
          href={newWalletUrl}
          target="_blank"
          rel="noreferrer"
          className={cn(quietButton, "mt-2")}
        >
          I don’t have a wallet
        </a>
      ) : null}
    </>
  );
}

export function QrText({ uri }: { uri?: string }) {
  const [copied, copy] = useCopy();
  return (
    <>
      <div className="px-2 pt-5 pb-5 text-center">
        <Heading>Scan with your phone</Heading>
        <p className={cn("mt-1.5 text-sm", quiet)}>
          Open your wallet app and point it at the code.
        </p>
      </div>
      <button
        type="button"
        disabled={!uri}
        onClick={() => uri && void copy(uri)}
        className={cn(wideButton, uri ? solid : notReady)}
      >
        <CopyLabel state={copied}>Copy link</CopyLabel>
      </button>
    </>
  );
}

export function StatusText({
  connection,
  name,
  byEmail,
  settled,
  hint,
  onRetry,
  onSign,
}: {
  connection: WalletConnection;
  name: string;
  /** There is no wallet app to open or confirm in. */
  byEmail: boolean;
  settled: boolean;
  /** Where to look when the wallet does not show up. */
  hint?: string;
  onRetry: () => void;
  onSign: () => void;
}) {
  const { status, error, address } = connection;
  const [title, detail] = settled
    ? ["Connected", address ? shortAddress(address) : name]
    : status === "error"
      ? error?.rejected
        ? ["Request cancelled", `You closed the request in ${name}.`]
        : ["Couldn’t connect", error?.message ?? "Something went wrong."]
      : status === "needs-signature"
        ? [
            "Sign to continue",
            `${address ? shortAddress(address) : name} is connected. Sign to prove it’s yours. It’s free.`,
          ]
        : status === "signing"
          ? ["Check your wallet", `Sign the message in ${name}.`]
          : byEmail
            ? ["Almost there", "Setting up your wallet."]
            : [`Opening ${name}`, "Confirm the connection in your wallet."];
  return (
    <>
      <div role="status" className="px-4 pb-7 text-center">
        <div
          key={title}
          className="transition-[translate,opacity] duration-250 ease-[cubic-bezier(0.23,1,0.32,1)] starting:opacity-0 motion-safe:starting:translate-y-1.5"
        >
          <Heading>{title}</Heading>
          <Detail
            waiting={status === "connecting" || status === "signing"}
            hint={byEmail ? undefined : hint}
          >
            {detail}
          </Detail>
        </div>
      </div>
      {status === "error" || status === "needs-signature" ? (
        <button
          type="button"
          data-autofocus
          onClick={status === "error" ? onRetry : onSign}
          className={cn(wideButton, solid, "animate-in fade-in-0 duration-200")}
        >
          {status === "error" ? "Try again" : "Sign message"}
        </button>
      ) : null}
      {status === "error" ? <CopyError error={error} /> : null}
    </>
  );
}
