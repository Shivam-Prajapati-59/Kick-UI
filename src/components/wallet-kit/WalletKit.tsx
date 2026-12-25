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
  type LucideIcon,
} from "lucide-react";
import CodeHighlighter from "@/components/code/CodeHighlighter";
import { KickButton } from "@/components/custom/KickButton";
import { toast } from "@/components/feedback/Toaster";
import { unlockSound, useCopyChime } from "@/lib/sound";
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
import { kitPrompt } from "@/lib/wallet-kit-prompt";
import {
  KIT_SCREENS,
  screenForTab,
  type KitScreen,
} from "@/lib/wallet-kit-screens";
import { cn } from "@/lib/utils";
import { isDefault, KitColorControls, KitControl, Segments } from "./controls";

const subscribe = (callback: () => void) => {
  window.addEventListener("popstate", callback);
  return () => window.removeEventListener("popstate", callback);
};
const serverSearch = () => "";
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

export default function WalletKit() {
  const search = useSyncExternalStore(subscribe, clientSearch, serverSearch);
  const parsed = useMemo(() => parseKitQuery(search), [search]);
  const [changed, setChanged] = useState<KitSettings>();
  const settings = changed ?? parsed;
  const [tab, setTab] = useState<KitTab>("theme");
  const [screen, setScreen] = useState<KitScreen>("wallets");
  const [phone, setPhone] = useState(false);
  const [copied, setCopied] = useState<"code" | "prompt">();
  const [file, setFile] = useState<"button" | "providers">("button");
  const frame = useRef<HTMLIFrameElement>(null);
  const copyTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const { resolvedTheme } = useTheme();
  const chime = useCopyChime();
  // The code below can lag behind a slider; the preview must not.
  const calm = useDeferredValue(settings);
  const code = useMemo(() => kitCode(calm), [calm]);
  const provider = KIT_PROVIDERS[settings.provider];
  const update = (next: Partial<KitSettings>) =>
    setChanged((now) => ({ ...(now ?? parsed), ...next }));

  useEffect(() => {
    const timer = setTimeout(
      () => history.replaceState(null, "", pathWith(settings)),
      300,
    );
    return () => clearTimeout(timer);
  }, [settings]);

  useEffect(() => {
    const send = () => {
      const target = frame.current?.contentWindow;
      if (!target) return;
      target.postMessage(
        { type: "kickui:preview-theme", theme: resolvedTheme },
        location.origin,
      );
      target.postMessage(
        { type: "kickui:wallet-kit", settings, screen },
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
  }, [settings, screen, resolvedTheme]);

  useEffect(() => {
    frame.current?.contentWindow?.postMessage(
      { type: "kickui:request-preview-ready" },
      location.origin,
    );
  }, []);

  const write = async (text: string, message: string) => {
    void unlockSound();
    try {
      await navigator.clipboard.writeText(text);
    } catch {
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
      what === "code" ? kitCode(settings).button : kitPrompt(settings);
    if (await write(text, "Copied to clipboard")) setCopied(what);
  };

  const openTab = (next: KitTab) => {
    setTab(next);
    setScreen((now) => screenForTab(next, now));
  };

  return (
    <>
      {/* From xl both columns end above the bottom edge of the window. */}
      <div className="grid gap-5 xl:h-[clamp(30rem,calc(100dvh-11.5rem),52rem)] xl:grid-cols-[minmax(0,1fr)_352px] xl:grid-rows-1">
        {/* Below xl the preview shrinks and stays in view above the settings. */}
        <div className="border-border bg-background flex flex-col overflow-hidden rounded-xl border max-xl:sticky max-xl:top-16 max-xl:z-10 max-xl:self-start max-xl:shadow-lg">
          <div className="border-border flex h-14 shrink-0 [scrollbar-width:none] items-center justify-between gap-2 overflow-x-auto border-b px-2.5 [&::-webkit-scrollbar]:hidden">
            <fieldset className="shrink-0">
              <legend className="sr-only">Screen</legend>
              <Segments
                name="screen"
                options={KIT_SCREENS}
                value={screen}
                onChange={setScreen}
              />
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
              />
            </fieldset>
            <div
              role="tablist"
              aria-label="Settings"
              className="kick-well grid grid-cols-5 rounded-(--kick-radius) p-[3px]"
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
                    "focus-visible:ring-ring h-8 rounded-[calc(var(--kick-radius)-4px)] text-xs outline-none focus-visible:ring-2 pointer-coarse:h-10",
                    tab === name
                      ? "kick-key text-foreground"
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
              <KitControl
                key={key}
                name={key}
                settings={settings}
                update={update}
              />
            ))}
          </div>
          <div className="border-border grid shrink-0 grid-cols-2 gap-2 border-t p-3">
            <KickButton
              variant="soft"
              className="h-10 px-2"
              onClick={() => void copy("prompt")}
            >
              {copied === "prompt" ? "Copied" : "Copy prompt"}
            </KickButton>
            <KickButton className="h-10 px-2" onClick={() => void copy("code")}>
              {copied === "code" ? "Copied" : "Copy code"}
            </KickButton>
          </div>
        </aside>
      </div>
      <section className="mt-10 space-y-5">
        <h2 className="font-heading text-2xl font-semibold">Your code</h2>
        <div>
          <p className="mb-2 text-sm">Already have {provider} set up?</p>
          <CodeHighlighter
            language="bash"
            showLineNumbers={false}
            codeString={code.install}
            snippetId="wallet-kit-install"
          />
        </div>
        <div>
          <p className="mb-2 text-sm">
            Starting from zero? Install {provider} first
          </p>
          <CodeHighlighter
            language="bash"
            showLineNumbers={false}
            codeString={code.setup}
            snippetId="wallet-kit-setup"
          />
        </div>
        {settings.provider === "connectkit" && (
          <p className="text-muted-foreground text-sm">
            ConnectKit&apos;s latest version lists React 18. On React 19, add
            --legacy-peer-deps.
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
              {name === "button" ? "wallet-button.tsx" : "providers.tsx"}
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
