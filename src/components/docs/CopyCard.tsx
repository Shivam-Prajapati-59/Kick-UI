"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import {
  ArrowUpRight,
  ChevronRight,
  Download,
  FileText,
  MessageSquareText,
  Terminal,
} from "lucide-react";
import { CopyIcon } from "@/components/custom/CopyIcon";
import { toast } from "@/components/feedback/Toaster";
import type { GuideCommand, GuideLink, GuideRow } from "@/config/docs";
import { useCodeOptions } from "@/hooks/useCodeOptions";
import { CLI_PREFIXES } from "@/lib/cli-commands";
import { trackCopy } from "@/lib/analytics";
import { copyText, fetchText } from "@/lib/copy-text";
import { SITE_CONFIG } from "@/lib/site-config";
import { playErrorCue, unlockSound, useCopyChime } from "@/lib/sound";
import { PkgManagerTabs } from "../code/CommandTabs";
import { ChatGPTLogo, ClaudeLogo, CursorLogo, VSCodeLogo } from "./ai-links";
import { CommandText } from "./CopyInstallCommand";

const SKILL_FILE = "/.well-known/agent-skills/kick-ui/SKILL.md";

const ICONS = {
  terminal: Terminal,
  file: FileText,
  prompt: MessageSquareText,
  claude: ClaudeLogo,
  cursor: CursorLogo,
  vscode: VSCodeLogo,
  codex: ChatGPTLogo,
};

const panel =
  "bg-card border-border rounded-[calc(var(--kick-radius)+2px)] border";
const action =
  "kick-key text-muted-foreground hover:text-foreground focus-visible:ring-ring flex h-9 min-w-9 shrink-0 items-center justify-center rounded-(--kick-radius) transition-[color,scale] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] outline-none focus-visible:ring-2 active:scale-[0.97] motion-reduce:active:scale-100 pointer-coarse:h-11 pointer-coarse:min-w-11";

/** Rows of things to copy, set in one well. */
export function CopyCard({ children }: { children: ReactNode }) {
  return (
    <div className="kick-well space-y-1 rounded-[calc(var(--kick-radius)+6px)] p-1">
      {children}
    </div>
  );
}

function Row({
  icon,
  children,
}: {
  icon: keyof typeof ICONS;
  children: ReactNode;
}) {
  const Icon = ICONS[icon];
  return (
    <div
      className={`${panel} flex min-h-13 items-center gap-2 py-1.5 pr-1.5 pl-3.5`}
    >
      <Icon
        aria-hidden="true"
        className="text-muted-foreground mr-1 size-4 shrink-0"
      />
      {children}
    </div>
  );
}

function CopyButton({
  label,
  what,
  text,
}: {
  label: string;
  what: Parameters<typeof trackCopy>[0];
  text: () => string | Promise<string>;
}) {
  const [copied, setCopied] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const chime = useCopyChime();
  useEffect(() => () => clearTimeout(timer.current), []);

  const copy = async () => {
    void unlockSound();
    try {
      await copyText(text());
    } catch {
      playErrorCue();
      toast("Couldn’t copy. Try again.");
      return;
    }
    trackCopy(what);
    setCopied(true);
    chime.chime();
    clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      setCopied(false);
      chime.reset();
    }, 1500);
  };

  return (
    <button
      type="button"
      title={label}
      aria-label={copied ? "Copied" : label}
      onClick={() => void copy()}
      className={action}
    >
      <CopyIcon copied={copied} />
      <span aria-live="polite" className="sr-only">
        {copied ? "Copied" : ""}
      </span>
    </button>
  );
}

/** A command or prompt per row, with its agent's name and one-click install. */
export function CopyRows({ rows }: { rows: GuideRow[] }) {
  return rows.map(({ icon, label, text, addHref }) => (
    <Row key={text} icon={icon}>
      <div className="min-w-0 flex-1 sm:flex sm:items-center">
        {label && (
          <span className="block w-28 shrink-0 text-sm font-medium">
            {label}
          </span>
        )}
        {icon === "prompt" ? (
          <span className="text-sm">{text}</span>
        ) : (
          // Inline-block words wrap whole, so "--client" is never split.
          <code className="font-mono text-[13px] wrap-anywhere [&>span]:inline-block">
            <CommandText command={text} />
          </code>
        )}
      </div>
      {addHref && (
        // It opens a desktop app, so it does nothing on a phone.
        <a
          href={addHref}
          aria-label={`Add to ${label}`}
          className={`${action} px-3 text-sm font-medium pointer-coarse:hidden`}
        >
          Add
        </a>
      )}
      <CopyButton
        label={
          icon === "prompt"
            ? "Copy prompt"
            : `Copy ${label ?? "install"} command`
        }
        what={icon === "prompt" ? "prompt" : "command"}
        text={() => text}
      />
    </Row>
  ));
}

/** `managed` commands start with the visitor's package manager. */
export type CommandLine = GuideCommand & { managed: boolean };

/** Commands that belong together. The page's first card picks the manager. */
export function CommandCard({
  lines,
  picker,
}: {
  lines: CommandLine[];
  picker: boolean;
}) {
  const { packageManager, setPackageManager } = useCodeOptions();
  return (
    <div className="space-y-2">
      {picker && (
        <PkgManagerTabs
          value={packageManager}
          onValueChange={setPackageManager}
          showIcons
        />
      )}
      <CopyCard>
        <CopyRows
          rows={lines.map(({ command, label, managed }) => ({
            icon: "terminal",
            label,
            text: managed
              ? `${CLI_PREFIXES[packageManager]} ${command}`
              : command,
          }))}
        />
      </CopyCard>
    </div>
  );
}

/** Pages to go to next, one per row. */
export function LinkCard({ links }: { links: GuideLink[] }) {
  return (
    <CopyCard>
      {links.map(({ href, label, text }) => (
        <Link
          key={href}
          href={href}
          className={`${panel} hover:bg-muted focus-visible:ring-ring flex min-h-13 items-center gap-3 px-3.5 py-2.5 transition-colors duration-150 outline-none focus-visible:ring-2`}
        >
          <span className="min-w-0 flex-1 text-sm sm:flex">
            <span className="block w-48 shrink-0 font-medium">{label}</span>
            <span className="text-muted-foreground">{text}</span>
          </span>
          <ChevronRight
            aria-hidden="true"
            className="text-muted-foreground size-4 shrink-0"
          />
        </Link>
      ))}
    </CopyCard>
  );
}

/** A file to add by hand: its name, then the highlighted code. */
export function FileCard({
  filename,
  code,
  children,
}: {
  /** Left out for output that is only there to read. */
  filename?: string;
  code: string;
  children: ReactNode;
}) {
  return (
    <CopyCard>
      {filename && (
        <Row icon="file">
          <span className="min-w-0 flex-1 text-sm font-medium">{filename}</span>
          <CopyButton
            label={`Copy ${filename} code`}
            what="code"
            text={() => code}
          />
        </Row>
      )}
      <pre
        tabIndex={0}
        aria-label={filename ? `${filename} code` : "Example output"}
        className={`${panel} scrollbar-hide focus-visible:ring-ring overflow-x-auto p-4 font-mono text-[13px] leading-6 outline-none [--code-light-weight:600] focus-visible:ring-2 focus-visible:ring-inset dark:[--code-light-weight:400]`}
      >
        {children}
      </pre>
    </CopyCard>
  );
}

/** The agent skill as one card: the install command, then the file itself. */
export function SkillCard({ command }: { command: string }) {
  return (
    <CopyCard>
      <CopyRows rows={[{ icon: "terminal", text: command }]} />
      <Row icon="file">
        <div className="min-w-0 flex-1">
          <a
            href={`${SITE_CONFIG.github}/blob/main/skills/kick-ui/SKILL.md`}
            target="_blank"
            rel="noopener noreferrer"
            className="focus-visible:ring-ring inline-flex items-center gap-1.5 rounded-md text-sm font-medium underline-offset-4 outline-none hover:underline focus-visible:ring-2"
          >
            SKILL.md
            <ArrowUpRight aria-hidden="true" className="size-3.5" />
            <span className="sr-only">(opens GitHub)</span>
          </a>
        </div>
        <CopyButton
          label="Copy SKILL.md"
          what="code"
          text={() => fetchText(SKILL_FILE)}
        />
        <a
          href={SKILL_FILE}
          download="SKILL.md"
          title="Download SKILL.md"
          aria-label="Download SKILL.md"
          className={action}
        >
          <Download aria-hidden="true" className="size-4" />
        </a>
      </Row>
    </CopyCard>
  );
}
