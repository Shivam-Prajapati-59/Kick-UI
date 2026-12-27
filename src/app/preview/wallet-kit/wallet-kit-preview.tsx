"use client";

import { useEffect, useRef, useState } from "react";
import {
  ConnectWallet,
  openConnectWallet,
  type WalletConnection,
  type WalletOption,
} from "@registry/new-york/components/connect-wallet/connect-wallet";
import { WALLET_ICON } from "@registry/new-york/components/connect-wallet/connect-wallet-socials";
import {
  FAKE_SENDS,
  FakeSendButton,
  useFakeSend,
  useFakeWallet,
} from "@/demos/shared/fake-wallet";
import {
  KIT_DEFAULTS,
  kitActive,
  kitButtonClass,
  kitHidden,
  kitTheme,
  type KitSettings,
} from "@/lib/wallet-kit";
import { KIT_SCREENS, type KitScreen } from "@/lib/wallet-kit-screens";

const START = {
  wallets: undefined,
  connecting: "connecting",
  sign: "needs-signature",
  connected: "connected",
  sending: "connected",
  error: "error",
  button: undefined,
} as const;

const BUTTONS = [
  ["disconnected", "Not connected"],
  ["connecting", "Connecting"],
  ["connected", "Connected"],
] as const;

// Made-up wallets, enough to see what the list does with a long one.
const MORE: WalletOption[] = [
  ["Nova", "#fb7185", "#c026d3", "M32 13l5 14 14 5-14 5-5 14-5-14-14-5 14-5z"],
  [
    "Harbor",
    "#38bdf8",
    "#1d4ed8",
    "M32 14v24H16zM35 22l13 16H35zM14 42h36l-6 8H20z",
  ],
  ["Pine", "#34d399", "#047857", "M32 12l15 21h-9l8 12H18l8-12h-9z"],
  ["Lumen", "#fcd34d", "#ea580c", "M32 18a14 14 0 1 0 0 28 14 14 0 1 0 0-28z"],
  ["Prism", "#a78bfa", "#4f46e5", "M32 14l18 32H14z"],
  [
    "Tide",
    "#5eead4",
    "#0e7490",
    "M32 13c9 11 13 17 13 23a13 13 0 0 1-26 0c0-6 4-12 13-23z",
  ],
].map(([name, from, to, shape]) => ({
  id: name,
  name,
  icon: `data:image/svg+xml,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><linearGradient id="g" x2="1" y2="1"><stop stop-color="${from}"/><stop offset="1" stop-color="${to}"/></linearGradient><path fill="url(#g)" d="M0 0h64v64H0z"/><path fill="#fff" d="${shape}"/></svg>`,
  )}`,
  installUrl: "https://ethereum.org/wallets/find-wallet/",
}));

export default function WalletKitPreview() {
  const [sent, setSent] = useState<{
    settings: KitSettings;
    screen: KitScreen;
    lookMotion: number;
  }>();

  useEffect(() => {
    // Opened on its own, nothing sends settings, so the defaults stay.
    if (parent === window) return;
    const receive = (event: MessageEvent) => {
      const data = event.data as {
        type?: unknown;
        settings?: KitSettings;
        screen?: string;
        lookMotion?: number;
      } | null;
      if (
        event.origin !== location.origin ||
        event.source !== parent ||
        data?.type !== "kickui:wallet-kit" ||
        !data.settings
      )
        return;
      setSent({
        settings: data.settings,
        screen:
          data.screen && Object.hasOwn(KIT_SCREENS, data.screen)
            ? (data.screen as KitScreen)
            : "wallets",
        lookMotion: data.lookMotion ?? 0,
      });
    };
    addEventListener("message", receive);
    return () => removeEventListener("message", receive);
  }, []);

  const settings = kitActive(sent?.settings ?? KIT_DEFAULTS);
  const screen = sent?.screen ?? "wallets";
  const chain = settings.provider === "solana" ? "solana" : "evm";
  // A new way of opening is replayed once the slider rests.
  const motion = useSettled(
    `${settings.animation}-${settings.speed}-${sent?.lookMotion ?? 0}`,
  );

  if (screen === "button")
    return (
      <div className="flex flex-wrap items-end justify-center gap-6">
        {BUTTONS.map(([start, caption]) => (
          <div key={`${chain}-${start}`} className="grid gap-3 text-center">
            <KitWallet settings={settings} chain={chain} start={start} />
            <span className="text-muted-foreground text-xs">{caption}</span>
          </div>
        ))}
      </div>
    );
  return (
    <KitWallet
      key={[
        settings.provider,
        chain,
        settings.signature,
        screen,
        motion,
      ].join()}
      settings={settings}
      chain={chain}
      start={START[screen]}
      sending={screen === "sending"}
      opens={sent !== undefined}
    />
  );
}

function useSettled(value: string) {
  const [settled, setSettled] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setSettled(value), 150);
    return () => clearTimeout(timer);
  }, [value]);
  return settled;
}

function KitWallet({
  settings,
  chain,
  start,
  sending = false,
  opens = false,
}: {
  settings: KitSettings;
  chain: "evm" | "solana";
  start?: WalletConnection["status"];
  sending?: boolean;
  opens?: boolean;
}) {
  const live = useFakeWallet({
    chain,
    signature:
      settings.provider === "privy" ||
      settings.signature ||
      start === "needs-signature",
    socialConnect: settings.provider === "privy",
    start,
  });
  const pay = useFakeSend(live, FAKE_SENDS[chain]);
  const [since] = useState(() => Date.now());

  // Only what the copied code gives: the connectors have no email or Google
  // login, and Solana has no phone code.
  const hidden = [
    ...(settings.provider === "privy" ? [] : ["email", "logins"]),
    ...(chain === "solana" ? ["qr"] : []),
    ...kitHidden(settings),
  ];
  const wallet = {
    ...live,
    // Opening a failed connection tries again. Here the message has to stay.
    connect: (id: string) => {
      if (start !== "error" || Date.now() - since > 500) live.connect(id);
    },
    ...Object.fromEntries(hidden.map((field) => [field, undefined])),
    ...(settings.provider === "privy"
      ? {
          email: settings.email ? live.email : undefined,
          logins: [
            ...(settings.google
              ? (live.logins ?? []).filter((login) => login.id === "google")
              : []),
            {
              id: "more",
              label: "Other wallets",
              icon: WALLET_ICON,
              mono: true,
              onSelect: () => live.connect(live.wallets[0].id),
            },
          ],
          qr: undefined,
          displayName: undefined,
          avatar: undefined,
          canSwitchWallet: undefined,
        }
      : {}),
    wallets:
      settings.max === KIT_DEFAULTS.max && settings.layout === "list"
        ? live.wallets
        : [...live.wallets, ...MORE],
  };

  // Strict mode runs effects twice, so the ref keeps the pop-up from closing.
  const opened = useRef(false);
  useEffect(() => {
    if (!opens || opened.current) return;
    opened.current = true;
    openConnectWallet();
  }, [opens]);

  return (
    <div className="relative flex w-full flex-wrap items-center justify-center gap-3">
      <ConnectWallet
        wallet={wallet}
        label={settings.label || undefined}
        title={
          settings.title === KIT_DEFAULTS.title
            ? undefined
            : settings.title || undefined
        }
        maxWallets={settings.max}
        className={kitButtonClass(settings)}
        theme={kitTheme(settings)}
        showBalance={settings.buttonBalance}
        terms={
          settings.terms ? (
            <>
              By connecting, you agree to our{" "}
              <a
                href="#terms"
                onClick={(event) => event.preventDefault()}
                className="underline"
              >
                Terms
              </a>
              .
            </>
          ) : undefined
        }
        transaction={
          sending
            ? {
                status: "pending",
                title: pay.title,
                detail: FAKE_SENDS[chain].detail,
                explorerUrl: FAKE_SENDS[chain].explorerUrl,
                sentAt: since,
                dismiss: () => {},
              }
            : pay.transaction
        }
        activity={pay.activity}
      />
      {settings.transactions && opens && !sending ? (
        <FakeSendButton
          wallet={wallet}
          title={pay.title}
          busy={pay.busy}
          onSend={pay.send}
        />
      ) : null}
    </div>
  );
}
