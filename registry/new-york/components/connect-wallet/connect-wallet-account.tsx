"use client";

import { useState } from "react";
import {
  ArrowLeftRight,
  Check,
  ChevronRight,
  ExternalLink,
  X,
} from "lucide-react";
import { cn } from "@/lib/utils";
import {
  CopyIcon,
  shortAddress,
  Spinner,
  useCopy,
  WalletLogo,
  type WalletActivity,
  type WalletConnection,
  type WalletOption,
} from "./connect-wallet-parts";
import {
  focusRing,
  Heading,
  LeaveIcon,
  pane,
  press,
  quiet,
  softButton,
  solid,
  wideButton,
} from "./connect-wallet-views";

/** More than this and the pop-up outgrows a small screen. */
const LISTED = 3;

const card = cn("rounded-[calc(var(--cw-radius)*0.75)]", pane);
const divided = "divide-y divide-(--cw-ink)/[0.07]";
const value = cn(
  "-mr-2 flex h-9 min-w-0 items-center gap-2 rounded-[calc(var(--cw-radius)*0.375)] px-2 font-medium tabular-nums [&_svg]:size-4 [&_svg]:shrink-0",
  "transition-colors duration-150 [@media(hover:hover)]:hover:bg-(--cw-tint)",
  focusRing,
);

function timeAgo(from: number, now: number) {
  const minutes = Math.floor((now - from) / 60_000);
  if (minutes < 1) return "Now";
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  return hours < 24 ? `${hours}h ago` : `${Math.floor(hours / 24)}d ago`;
}

const STATUS = {
  pending: { text: "Processing", className: "text-(--cw-ink)/70" },
  success: {
    text: "Confirmed",
    className: "bg-(--cw-accent) text-(--cw-on-accent)",
  },
  error: { text: "Failed", className: "bg-red-600/12 text-(--cw-bad)" },
};

function Activity({ activity }: { activity: WalletActivity[] }) {
  const [now] = useState(Date.now);
  return (
    <ul className={cn("p-1.5", card)}>
      {activity.slice(0, LISTED).map((item) => {
        const { text, className } = STATUS[item.status];
        const content = (
          <>
            <span
              className={cn(
                "grid size-8 shrink-0 place-items-center rounded-full transition-colors duration-200 [&_svg]:size-4 [&_svg]:stroke-[2.5]",
                className,
              )}
            >
              {item.status === "pending" ? (
                <Spinner />
              ) : item.status === "success" ? (
                <Check aria-hidden="true" />
              ) : (
                <X aria-hidden="true" />
              )}
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate font-medium tabular-nums">
                {item.title}
              </span>
              <span className={cn("block truncate text-[13px]", quiet)}>
                {item.status === "success" && item.detail ? (
                  <>
                    <span className="sr-only">{text}. </span>
                    {item.detail}
                  </>
                ) : (
                  text
                )}
              </span>
            </span>
            <span className={cn("shrink-0 text-[13px] tabular-nums", quiet)}>
              {timeAgo(item.sentAt, now)}
            </span>
          </>
        );
        const box =
          "flex h-14 items-center gap-3 rounded-[calc(var(--cw-radius)*0.5625)] px-2.5 text-sm leading-5";
        return (
          <li key={item.id}>
            {item.explorerUrl ? (
              <a
                href={item.explorerUrl}
                target="_blank"
                rel="noreferrer"
                className={cn(
                  box,
                  "transition-colors duration-150 [@media(hover:hover)]:hover:bg-(--cw-tint)",
                  focusRing,
                )}
              >
                {content}
              </a>
            ) : (
              <div className={box}>{content}</div>
            )}
          </li>
        );
      })}
    </ul>
  );
}

function Avatar({
  avatar,
  wallet,
}: {
  avatar?: string;
  wallet?: WalletOption;
}) {
  const [loaded, setLoaded] = useState(false);
  const [failed, setFailed] = useState(false);
  const ready = loaded && !failed;
  const measure = (image: HTMLImageElement | null) => {
    if (image?.complete && image.naturalWidth) setLoaded(true);
  };
  return (
    <span className="relative size-10 shrink-0">
      {avatar && !failed ? (
        <span
          className={cn(
            "absolute inset-0 overflow-hidden rounded-full bg-(--cw-tint) transition-opacity duration-200 ease-out after:absolute after:inset-0 after:rounded-full after:inset-ring after:inset-ring-(--cw-ink)/10 motion-reduce:transition-none",
            ready ? "opacity-100" : "opacity-0",
          )}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            key={avatar}
            ref={measure}
            src={avatar}
            alt=""
            draggable={false}
            onLoad={() => setLoaded(true)}
            onError={() => setFailed(true)}
            className="size-10 rounded-full object-cover"
          />
        </span>
      ) : null}
      {ready ? (
        <WalletLogo
          wallet={wallet}
          className="absolute -right-1 -bottom-1 size-[18px] text-[8px] ring-2 ring-(--cw-surface)"
        />
      ) : (
        <WalletLogo wallet={wallet} className="size-10 text-lg" />
      )}
    </span>
  );
}

export function Account({
  connection,
  activity,
  switching,
  onSwitchNetwork,
  onNetworks,
  onSwitchWallet,
  onDisconnect,
}: {
  connection: WalletConnection;
  activity: WalletActivity[];
  switching: boolean;
  onSwitchNetwork: () => void;
  /** Opens the network list. Left out when there is only one. */
  onNetworks?: () => void;
  /** Left out when the provider cannot change wallets. */
  onSwitchWallet?: () => void;
  onDisconnect: () => void;
}) {
  const {
    wallet,
    address,
    displayName,
    avatar,
    balance,
    explorerUrl,
    networks,
  } = connection;
  const [copied, copy] = useCopy();
  const wrong = connection.status === "wrong-network";
  const [amount, unit] = balance?.split(" ") ?? [];
  const network = connection.network ?? (wrong ? "Unsupported" : undefined);
  const networkLogo = networks?.find(({ id }) => id === connection.networkId);
  const row = "flex h-[52px] items-center justify-between gap-4 px-4 text-sm";
  const explorer = address && explorerUrl;
  return (
    <>
      <div className="flex items-center gap-3 px-2 pr-14">
        <Avatar key={avatar} avatar={avatar} wallet={wallet} />
        <div className="min-w-0">
          <p
            className="truncate text-base leading-tight font-medium tracking-[-0.01em]"
            title={displayName}
          >
            {displayName ?? wallet?.name}
          </p>
          <p
            className={cn(
              "mt-0.5 flex items-center gap-1.5 text-[13px]",
              quiet,
            )}
          >
            <span
              className={cn(
                "size-1.5 rounded-full",
                wrong ? "bg-amber-600" : "bg-green-600",
              )}
            />
            {wrong
              ? "Wrong network"
              : displayName && wallet?.name
                ? `Connected with ${wallet.name}`
                : "Connected"}
          </p>
        </div>
      </div>

      {amount ? (
        <div className="px-2 pt-8">
          <p className={cn("text-[13px]", quiet)}>Balance</p>
          <p className="mt-1 truncate text-[46px] leading-none font-light tracking-[-0.05em] tabular-nums">
            {amount}{" "}
            <span className="text-[22px] tracking-[-0.03em] text-(--cw-ink)/65">
              {unit}
            </span>
          </p>
        </div>
      ) : null}

      {address || network ? (
        <dl className={cn("mt-7", divided, card)}>
          {address ? (
            <div className={row}>
              <dt className={quiet}>Address</dt>
              <dd>
                <button
                  type="button"
                  title={address}
                  aria-label={`Copy address ${address}`}
                  onClick={() => void copy(address)}
                  className={value}
                >
                  <span aria-live="polite">
                    {copied === "failed"
                      ? "Couldn’t copy"
                      : shortAddress(address)}
                  </span>
                  <CopyIcon copied={copied === "copied"} />
                </button>
              </dd>
            </div>
          ) : null}
          {network ? (
            <div className={row}>
              <dt className={quiet}>Network</dt>
              <dd className="min-w-0">
                {onNetworks ? (
                  <button
                    type="button"
                    aria-label={`Network ${network}, change it`}
                    onClick={onNetworks}
                    className={value}
                  >
                    {networkLogo ? (
                      <WalletLogo
                        wallet={networkLogo}
                        className="size-5 text-[11px]"
                      />
                    ) : null}
                    <span className="truncate">{network}</span>
                    <ChevronRight aria-hidden="true" />
                  </button>
                ) : (
                  <span className="block truncate font-medium">{network}</span>
                )}
              </dd>
            </div>
          ) : null}
          {explorer && !activity.length ? (
            <div className={row}>
              <dt className={quiet}>Activity</dt>
              <dd>
                <a
                  href={explorer}
                  target="_blank"
                  rel="noreferrer"
                  className={value}
                >
                  View on explorer
                  <ExternalLink aria-hidden="true" />
                </a>
              </dd>
            </div>
          ) : null}
        </dl>
      ) : null}

      {activity.length ? (
        <section aria-label="Recent activity">
          <div className="mt-3 flex h-9 items-center justify-between px-4 text-[13px]">
            <p className={quiet}>Recent activity</p>
            {explorer ? (
              <a
                href={explorer}
                target="_blank"
                rel="noreferrer"
                className={cn(value, "[&_svg]:size-3.5")}
              >
                View all
                <ExternalLink aria-hidden="true" />
              </a>
            ) : null}
          </div>
          <Activity activity={activity} />
        </section>
      ) : null}

      <div
        className={cn(
          "grid grid-cols-1 gap-2",
          address || network ? "mt-2" : "mt-6",
          onSwitchWallet && "grid-cols-2",
        )}
      >
        {wrong && connection.switchNetwork ? (
          <button
            type="button"
            disabled={switching}
            onClick={onSwitchNetwork}
            className={cn(
              "col-span-full",
              wideButton,
              solid,
              "disabled:opacity-60",
            )}
          >
            {switching ? "Switching" : "Switch to"}{" "}
            {connection.networkName ?? "network"}
          </button>
        ) : null}
        {onSwitchWallet ? (
          <button
            type="button"
            onClick={onSwitchWallet}
            className={cn(wideButton, softButton)}
          >
            <ArrowLeftRight aria-hidden="true" />
            Switch wallet
          </button>
        ) : null}
        <button
          type="button"
          onClick={onDisconnect}
          className={cn("group/leave", wideButton, softButton)}
        >
          <LeaveIcon />
          Disconnect
        </button>
      </div>
    </>
  );
}

export function Networks({
  connection,
  switchingTo,
  failed,
  onPick,
}: {
  connection: WalletConnection;
  /** The network the wallet is asked for. */
  switchingTo?: string;
  failed: boolean;
  onPick: (id: string) => void;
}) {
  const { networks = [], networkId, wallet } = connection;
  return (
    <>
      <div className="px-2">
        <Heading>Choose a network</Heading>
        <p role="status" className={cn("mt-1.5 min-h-5 text-sm", quiet)}>
          {failed
            ? `${wallet?.name ?? "Your wallet"} didn’t switch. Try again.`
            : "Your wallet may ask you to approve."}
        </p>
      </div>
      <ul className={cn("mt-4 p-1.5", card)}>
        {networks.map((network) => {
          const current = network.id === networkId;
          return (
            <li key={network.id}>
              <button
                type="button"
                aria-current={current || undefined}
                disabled={Boolean(switchingTo)}
                onClick={() => onPick(network.id)}
                className={cn(
                  "flex h-14 w-full items-center gap-3 rounded-[calc(var(--cw-radius)*0.5625)] pr-3 pl-2.5 text-left text-[15px] font-medium [@media(hover:hover)]:hover:bg-(--cw-tint)",
                  press,
                  focusRing,
                  switchingTo && switchingTo !== network.id && "opacity-50",
                )}
              >
                <WalletLogo wallet={network} className="size-9 text-sm" />
                <span className="min-w-0 flex-1 truncate">{network.name}</span>
                {switchingTo === network.id ? (
                  <Spinner />
                ) : current ? (
                  <Check aria-hidden="true" className="size-[18px]" />
                ) : null}
              </button>
            </li>
          );
        })}
      </ul>
    </>
  );
}
