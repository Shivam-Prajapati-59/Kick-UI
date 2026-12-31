"use client";

import {
  useDeferredValue,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { useTheme } from "next-themes";
import {
  Link2,
  Monitor,
  RotateCcw,
  Shuffle,
  Smartphone,
  Terminal,
  Undo2,
  type LucideIcon,
} from "lucide-react";
import CodeHighlighter from "@/components/code/CodeHighlighter";
import { getPromptLinks } from "@/components/docs/ai-links";
import { CommandCard } from "@/components/docs/CopyCard";
import { AiActions } from "@/components/docs/PageAiActions";
import { KickButton } from "@/components/custom/KickButton";
import { toast } from "@/components/feedback/Toaster";
import { playErrorCue, unlockSound, useCopyChime } from "@/lib/sound";
import {
  KIT_DEFAULTS,
  KIT_KEYS,
  KIT_OPTIONS,
  KIT_PROVIDERS,
  KIT_TABS,
  kitQuery,
  kitUses,
  parseKitQuery,
  shuffleKit,
  type KitSettings,
  type KitTab,
} from "@/lib/wallet-kit";
import { kitCode } from "@/lib/wallet-kit-code";
import { kitThemeName } from "@/lib/wallet-kit-colors";
import { kitLinkPrompt, kitPrompt } from "@/lib/wallet-kit-prompt";
import { trackCopy } from "@/lib/analytics";
import { copyText, fetchText } from "@/lib/copy-text";
import { CLI_PREFIXES } from "@/lib/cli-commands";
import { useCodeOptions } from "@/hooks/useCodeOptions";
import {
  KIT_SCREENS,
  screenForPart,
  screenForTab,
  type KitScreen,
} from "@/lib/wallet-kit-screens";
import { cn } from "@/lib/utils";
import { isDefault, KitColorControls, KitControl, Segments } from "./controls";
import { LookCard } from "./LookCard";
import {
  KIT_LOOKS,
  applyLook,
  kitLookName,
  type KitLookName,
} from "@/lib/wallet-kit-looks";

const subscribe = (callback: () => void) => {
  window.addEventListener("popstate", callback);
  return () => window.removeEventListener("popstate", callback);
};
const clientSearch = () => location.search;

const pathWith = (settings: KitSettings) => {
  const query = kitQuery(settings);
  return `${location.pathname}${query ? `?${query}` : ""}`;
};

const TABS = Object.keys(KIT_TABS) as KitTab[];

function IconAction({
  icon: Icon,
  label,
  pressed,
  className,
  onClick,
}: {
  icon: LucideIcon;
  label: string;
  pressed?: boolean;
  className?: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      aria-pressed={pressed}
      onClick={onClick}
      className={cn(
        "text-muted-foreground hover:text-foreground focus-visible:ring-ring aria-pressed:bg-foreground/10 aria-pressed:text-foreground grid size-8 shrink-0 place-items-center rounded-lg transition-[scale,color] duration-150 outline-none focus-visible:ring-2 active:scale-[0.94] motion-reduce:active:scale-100 pointer-coarse:size-11 [&_svg]:size-4",
        className,
      )}
    >
      <Icon />
    </button>
  );
}

export default function WalletKit({
  initialSearch = "",
}: {
  initialSearch?: string;
}) {
  const search = useSyncExternalStore(
    subscribe,
    clientSearch,
    () => initialSearch,
  );
  const parsed = useMemo(() => parseKitQuery(search), [search]);
  const [changed, setChanged] = useState<KitSettings>();
  const settings = changed ?? parsed;
  const [undoHistory, setUndoHistory] = useState<KitSettings[]>([]);
  const settled = useRef(settings);
  const [tab, setTab] = useState<KitTab>("looks");
  const [screen, setScreen] = useState<KitScreen>("wallets");
  const [phone, setPhone] = useState(false);
  const [copied, setCopied] = useState<"code" | "prompt">();
  const [file, setFile] = useState<"button" | "providers">("button");
  const [lookMotion, setLookMotion] = useState(0);
  const frame = useRef<HTMLIFrameElement>(null);
  const screenRow = useRef<HTMLDivElement>(null);
  const copyTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const { resolvedTheme } = useTheme();
  const chime = useCopyChime();
  const { packageManager } = useCodeOptions();
  // The code below can lag behind a slider; the preview must not.
  const calm = useDeferredValue(settings);
  const query = kitQuery(settings);
  const code = useMemo(() => kitCode(calm), [calm]);
  const provider = KIT_PROVIDERS[settings.provider];
  const activeLook = kitLookName(settings);
  const selectLook = (name: KitLookName) => {
    setChanged(applyLook(settings, name));
    setLookMotion((value) => value + 1);
  };
  const update = (next: Partial<KitSettings>) =>
    setChanged((now) => ({ ...(now ?? parsed), ...next }));

  useEffect(() => {
    const timer = setTimeout(() => {
      history.replaceState(null, "", pathWith(settings));
      // One slider drag is one step to undo.
      const before = settled.current;
      if (JSON.stringify(before) !== JSON.stringify(settings)) {
        setUndoHistory((past) => [...past, before]);
        settled.current = settings;
      }
    }, 300);
    return () => clearTimeout(timer);
  }, [settings]);

  useEffect(() => {
    const row = screenRow.current;
    const selected = row?.querySelector("input:checked")?.parentElement;
    if (!row || !selected) return;
    // Only this row moves. scrollIntoView would move the page too.
    row.scrollTo({
      left: selected.offsetLeft - (row.clientWidth - selected.offsetWidth) / 2,
      behavior: matchMedia("(prefers-reduced-motion: reduce)").matches
        ? "auto"
        : "smooth",
    });
  }, [screen]);

  useEffect(() => {
    const send = () => {
      const target = frame.current?.contentWindow;
      if (!target) return;
      target.postMessage(
        { type: "kickui:preview-theme", theme: resolvedTheme },
        location.origin,
      );
      target.postMessage(
        { type: "kickui:wallet-kit", settings, screen, lookMotion },
        location.origin,
      );
    };
    const ready = (event: MessageEvent) => {
      if (
        event.origin === location.origin &&
        event.source === frame.current?.contentWindow &&
        event.data?.type === "kickui:preview-ready"
      )
        send();
    };
    window.addEventListener("message", ready);
    send();
    return () => window.removeEventListener("message", ready);
  }, [settings, screen, resolvedTheme, lookMotion]);

  useEffect(() => {
    frame.current?.contentWindow?.postMessage(
      { type: "kickui:request-preview-ready" },
      location.origin,
    );
  }, []);

  const write = async (text: string, message: string) => {
    void unlockSound();
    try {
      await copyText(text);
    } catch {
      chime.reset();
      playErrorCue();
      toast("Couldn’t copy. Try again.");
      return false;
    }
    chime.chime();
    toast(message);
    clearTimeout(copyTimer.current);
    copyTimer.current = setTimeout(() => {
      setCopied(undefined);
      chime.reset();
    }, 2000);
    return true;
  };
  useEffect(() => () => clearTimeout(copyTimer.current), []);

  const copy = async (what: "code" | "prompt") => {
    const text =
      what === "code"
        ? `${CLI_PREFIXES[packageManager]} ${kitCode(settings).install}`
        : kitPrompt(settings);
    if (
      await write(
        text,
        what === "code"
          ? "Paste it in your app’s terminal"
          : "Paste it into your coding agent",
      )
    ) {
      trackCopy(what === "code" ? "install" : "prompt");
      setCopied(what);
    }
  };

  const openTab = (next: KitTab) => {
    setTab(next);
    setScreen((now) => screenForTab(next, now));
  };

  return (
    <>
      <header className="flex items-start justify-between gap-3 max-sm:flex-col">
        <div className="space-y-1.5">
          <h1 className="text-3xl font-bold tracking-tight">Wallet Kit</h1>
          <p className="text-muted-foreground">
            Pick your wallet provider, match your app’s look, then install it
            with one command or hand it to your coding agent.
          </p>
        </div>
        <AiActions
          pageText={() => fetchText(`/wallet-kit.md${query && `?${query}`}`)}
          rows={[
            {
              action: "install",
              label: "Copy command with setup",
              icon: Terminal,
              text: () =>
                `${CLI_PREFIXES[packageManager]} ${kitCode(settings).installWithSetup}`,
            },
          ]}
          links={getPromptLinks(kitLinkPrompt(settings))}
        />
      </header>
      {/* From xl both columns end above the bottom edge of the window. */}
      <div className="grid gap-5 xl:h-[clamp(30rem,calc(100dvh-11.5rem),52rem)] xl:grid-cols-[minmax(0,1fr)_352px] xl:grid-rows-1">
        {/* Below xl the preview shrinks and stays in view above the settings. */}
        <div className="border-border bg-background flex flex-col overflow-hidden rounded-xl border max-xl:sticky max-xl:top-16 max-xl:z-10 max-xl:self-start max-xl:shadow-lg">
          <div className="border-border flex h-14 shrink-0 items-center justify-between gap-2 border-b px-2.5">
            <fieldset className="min-w-0 mask-[linear-gradient(to_right,#000_calc(100%-24px),transparent)]">
              <legend className="sr-only">Screen</legend>
              <div
                ref={screenRow}
                className="relative [scrollbar-width:none] overflow-x-auto [&::-webkit-scrollbar]:hidden"
              >
                <div className="w-max pr-6">
                  <Segments
                    name="screen"
                    options={KIT_SCREENS}
                    value={screen}
                    onChange={setScreen}
                  />
                </div>
              </div>
            </fieldset>
            <div className="flex max-sm:hidden">
              <IconAction
                icon={Monitor}
                label="Desktop size"
                pressed={!phone}
                onClick={() => setPhone(false)}
              />
              <IconAction
                icon={Smartphone}
                label="Phone size"
                pressed={phone}
                onClick={() => setPhone(true)}
              />
            </div>
          </div>
          <div className="relative h-[300px] overflow-hidden sm:h-[352px] xl:h-auto xl:flex-1">
            <iframe
              ref={frame}
              src="/preview/wallet-kit"
              title="Connect Wallet preview"
              className={cn(
                "border-border bg-background absolute top-0 left-1/2 h-[640px] origin-top -translate-x-1/2 scale-[0.47] max-sm:w-[390px] max-sm:border-x sm:max-xl:scale-[0.55] xl:h-full xl:scale-100",
                phone ? "w-[390px] border-x" : "sm:w-[182%] xl:w-full",
              )}
            />
          </div>
        </div>

        <aside className="border-border bg-card flex flex-col rounded-xl border">
          <header className="flex shrink-0 items-center gap-0.5 px-4 pt-3">
            <h2 className="mr-auto font-medium">Customize</h2>
            <IconAction
              icon={Undo2}
              label="Undo"
              className={!undoHistory.length ? "opacity-40" : undefined}
              onClick={() => {
                // A change from a moment ago is not in the history yet.
                const fresh =
                  JSON.stringify(settled.current) !== JSON.stringify(settings);
                const previous = fresh ? settled.current : undoHistory.at(-1);
                if (!previous) return;
                if (!fresh) setUndoHistory((past) => past.slice(0, -1));
                settled.current = previous;
                setChanged(previous);
              }}
            />
            {/* Stays in place when there is nothing to reset, so focus does too. */}
            <IconAction
              icon={RotateCcw}
              label="Reset"
              className={isDefault(settings) ? "opacity-40" : undefined}
              onClick={() => setChanged(KIT_DEFAULTS)}
            />
            <IconAction
              icon={Link2}
              label="Copy link to this look"
              onClick={() =>
                void write(
                  `${location.origin}${pathWith(settings)}`,
                  "Link copied",
                )
              }
            />
            <IconAction
              icon={Shuffle}
              label="Shuffle the look"
              className="-mr-1.5"
              onClick={() => setChanged(shuffleKit(settings))}
            />
          </header>
          <div className="shrink-0 space-y-3 px-4 pt-2 pb-3">
            <fieldset>
              <legend className="sr-only">Provider</legend>
              <Segments
                name="provider"
                options={KIT_PROVIDERS}
                value={settings.provider}
                onChange={(next) => update({ provider: next })}
                spread
              />
            </fieldset>
            <div
              role="tablist"
              aria-label="Settings"
              className="border-border flex h-11 items-stretch justify-between border-b"
              onKeyDown={(event) => {
                const step =
                  event.key === "ArrowRight"
                    ? 1
                    : event.key === "ArrowLeft"
                      ? -1
                      : 0;
                if (!step) return;
                event.preventDefault();
                const next =
                  TABS[(TABS.indexOf(tab) + step + TABS.length) % TABS.length];
                openTab(next);
                document.getElementById(`kit-tab-${next}`)?.focus();
              }}
            >
              {TABS.map((name) => (
                <button
                  key={name}
                  type="button"
                  role="tab"
                  id={`kit-tab-${name}`}
                  aria-selected={tab === name}
                  aria-controls="kit-panel"
                  tabIndex={tab === name ? 0 : -1}
                  onClick={() => openTab(name)}
                  className={cn(
                    "focus-visible:ring-ring relative text-[13px] outline-none focus-visible:ring-2 max-[400px]:text-xs",
                    tab === name
                      ? "text-foreground after:bg-primary after:absolute after:right-0 after:bottom-[-1px] after:left-0 after:h-0.5"
                      : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  {KIT_TABS[name]}
                </button>
              ))}
            </div>
          </div>
          <div
            key={tab}
            role="tabpanel"
            id="kit-panel"
            aria-labelledby={`kit-tab-${tab}`}
            className={cn(
              "[scrollbar-width:none] space-y-3 px-4 pt-1 pb-4 max-xl:min-h-[330px] xl:min-h-0 xl:flex-1 xl:overflow-y-auto xl:overscroll-contain xl:mask-[linear-gradient(#000_calc(100%-16px),transparent)] [&::-webkit-scrollbar]:hidden",
              // Tighter rows on short windows, so a tab still fits without scrolling.
              tab === "parts"
                ? "xl:[@media(max-height:900px)]:space-y-0"
                : "xl:[@media(max-height:900px)]:space-y-2",
            )}
          >
            {tab === "looks" ? (
              <fieldset>
                <legend className="sr-only">Looks</legend>
                <p
                  aria-hidden="true"
                  className="mb-2 flex justify-between text-[13px] font-medium"
                >
                  Start from a look
                  <span className="text-muted-foreground font-normal">
                    {activeLook ? KIT_LOOKS[activeLook].label : "Custom"}
                  </span>
                </p>
                <div className="grid grid-cols-2 gap-x-3 gap-y-2 sm:max-xl:grid-cols-4 xl:[@media(max-height:900px)]:gap-y-1">
                  {(Object.keys(KIT_LOOKS) as KitLookName[]).map((name) => (
                    <LookCard
                      key={name}
                      name={name}
                      selected={activeLook === name}
                      onSelect={() => selectLook(name)}
                    />
                  ))}
                </div>
              </fieldset>
            ) : null}
            {tab === "theme" ? (
              <KitColorControls
                colors={settings.colors}
                current={kitThemeName(settings.colors)}
                update={update}
              />
            ) : null}
            {KIT_KEYS.filter(
              (key) => KIT_OPTIONS[key].tab === tab && kitUses(settings, key),
            ).map((key) => (
              <div
                key={key}
                // Outline and Glass share a line, so this long tab still fits.
                className={
                  tab === "theme" && KIT_OPTIONS[key].type === "switch"
                    ? "inline-block w-1/2 odd:pl-4 even:pr-4"
                    : undefined
                }
              >
                <KitControl
                  name={key}
                  settings={settings}
                  update={(next) => {
                    update(next);
                    const target = screenForPart(key, next[key]);
                    if (target) setScreen(target);
                  }}
                />
              </div>
            ))}
          </div>
          <div className="border-border bg-card sticky bottom-0 z-10 grid shrink-0 grid-cols-2 gap-2 rounded-b-xl border-t p-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] max-xl:shadow-[0_-12px_18px_var(--color-card)]">
            <KickButton
              variant="soft"
              className="h-10 px-2"
              onClick={() => void copy("prompt")}
            >
              {copied === "prompt" ? "Copied" : "Copy prompt"}
            </KickButton>
            <KickButton className="h-10 px-2" onClick={() => void copy("code")}>
              {copied === "code" ? "Copied" : "Copy command"}
            </KickButton>
          </div>
        </aside>
      </div>
      <section className="mt-10 space-y-5">
        <h2 className="font-heading text-2xl font-semibold">
          Add it to your app
        </h2>
        {KIT_KEYS.some(
          (key) => KIT_OPTIONS[key].tab === "setup" && kitUses(settings, key),
        ) ? (
          <div className="border-border rounded-xl border p-4">
            <p className="mb-3 text-[13px] font-medium">Your app</p>
            <div className="grid gap-3 md:grid-cols-2">
              {KIT_KEYS.filter(
                (key) =>
                  KIT_OPTIONS[key].tab === "setup" && kitUses(settings, key),
              ).map((key) => (
                <KitControl
                  key={key}
                  name={key}
                  settings={settings}
                  update={update}
                />
              ))}
            </div>
            <p className="text-muted-foreground mt-2 text-sm">
              {settings.provider === "privy"
                ? "These go into your button and the setup file."
                : "These go into the setup file."}
            </p>
          </div>
        ) : null}
        <CommandCard
          picker
          lines={[
            { label: "Already set up", command: code.install, managed: true },
            {
              label: "Start fresh",
              command: code.installWithSetup,
              managed: true,
            },
          ]}
        />
        <p className="text-muted-foreground text-sm">
          Use the first if your app already has {provider}: it adds the pop-up
          with your look. The second also adds {provider}’s packages and its
          setup file.
        </p>
        {settings.provider === "connectkit" && (
          <p className="text-muted-foreground text-sm">
            ConnectKit lists React 18. On React 19 with npm, add
            legacy-peer-deps=true to .npmrc first.
          </p>
        )}
        {settings.provider === "privy" && (
          <p className="text-muted-foreground text-sm">
            Turn on external Ethereum wallets and the logins you picked under
            Login Methods in the Privy dashboard.
          </p>
        )}
        <div className="kick-well inline-flex rounded-(--kick-radius) p-[3px]">
          {(["button", "providers"] as const).map((name) => (
            <button
              key={name}
              type="button"
              aria-pressed={file === name}
              onClick={() => setFile(name)}
              className={`h-9 rounded-[calc(var(--kick-radius)-4px)] px-3 text-sm ${file === name ? "kick-key text-foreground" : "text-muted-foreground"}`}
            >
              {name === "button" ? "wallet-button.tsx" : "wallet-providers.tsx"}
            </button>
          ))}
        </div>
        <CodeHighlighter
          codeString={code[file]}
          language="tsx"
          showLineNumbers={false}
          maxLines={9999}
          snippetId={`wallet-kit-${file}`}
        />
      </section>
    </>
  );
}
