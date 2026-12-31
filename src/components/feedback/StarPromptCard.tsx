"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ChevronRight, Github, X } from "lucide-react";
import { KickButton } from "@/components/custom/KickButton";
import { KickMark } from "@/components/svgs/brand/KickMark";
import XIcon from "@/components/svgs/brand/XIcon";
import { WalletIcon } from "@/components/svgs/icons/KickIcons";
import { SITE_CONFIG } from "@/lib/site-config";

const CLOSE_MS = 200;

export default function StarPromptCard({ onClose }: { onClose: () => void }) {
  const pathname = usePathname();
  const [closing, setClosing] = useState(false);

  useEffect(() => {
    if (!closing) return;
    const timer = setTimeout(onClose, CLOSE_MS);
    return () => clearTimeout(timer);
  }, [closing, onClose]);

  const requestClose = () => setClosing(true);

  return (
    <aside
      aria-label="Support Kick UI"
      onKeyDown={(event) => {
        if (event.key === "Escape") requestClose();
      }}
      className={`border-border bg-card fixed inset-x-3 bottom-[calc(0.75rem+env(safe-area-inset-bottom))] z-50 rounded-[calc(var(--kick-radius)+4px)] border p-5 shadow-2xl transition-[opacity,translate] motion-reduce:transition-opacity sm:inset-x-auto sm:right-4 sm:bottom-4 sm:w-[360px] ${
        closing
          ? "pointer-events-none translate-y-4 opacity-0 duration-200 motion-reduce:translate-y-0"
          : "duration-400 ease-[cubic-bezier(0.23,1,0.32,1)] starting:translate-y-4 starting:opacity-0 motion-reduce:starting:translate-y-0"
      }`}
    >
      <div className="flex items-start justify-between gap-3">
        <KickMark className="h-7 w-auto" />
        <button
          type="button"
          aria-label="Close"
          onClick={requestClose}
          className="text-muted-foreground hover:text-foreground focus-visible:ring-ring -mt-1 -mr-1 flex size-8 items-center justify-center rounded-(--kick-radius) transition-[scale,color] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] outline-none focus-visible:ring-2 active:scale-[0.97] motion-reduce:active:scale-100 pointer-coarse:-m-1.5 pointer-coarse:size-11"
        >
          <X aria-hidden="true" className="size-4" />
        </button>
      </div>
      <h2 className="font-heading mt-4 text-lg font-semibold">
        Liking Kick UI so far?
      </h2>
      <p className="text-muted-foreground mt-2 text-[15px] text-pretty">
        Star the repo and follow along on X to hear about new components.
      </p>
      <div className="mt-4 grid grid-cols-2 gap-2">
        <KickButton asChild className="w-full">
          <a
            href={SITE_CONFIG.github}
            target="_blank"
            rel="noopener noreferrer"
            onClick={requestClose}
          >
            <Github aria-hidden="true" />
            Star
          </a>
        </KickButton>
        <KickButton variant="soft" asChild className="w-full">
          <a
            href={SITE_CONFIG.twitter}
            target="_blank"
            rel="noopener noreferrer"
            onClick={requestClose}
          >
            <XIcon />
            Follow
          </a>
        </KickButton>
      </div>
      {pathname !== "/wallet-kit" && (
        <Link
          href="/wallet-kit"
          onClick={requestClose}
          className="border-border bg-muted/60 text-foreground focus-visible:ring-ring hover:bg-muted mt-3 flex items-center gap-3 rounded-[calc(var(--kick-radius)+2px)] border p-3 transition-[scale,background-color] duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] outline-none focus-visible:ring-2 active:scale-[0.98] motion-reduce:active:scale-100"
        >
          <span className="bg-background border-border flex size-8 shrink-0 items-center justify-center rounded-lg border">
            <WalletIcon
              aria-hidden="true"
              className="size-4 [--icon-accent:var(--primary)]"
            />
          </span>
          <span className="flex min-w-0 flex-col">
            <span className="text-sm font-medium">Try the Wallet Kit</span>
            <span className="text-muted-foreground text-xs">
              Design your own connect button
            </span>
          </span>
          <ChevronRight
            aria-hidden="true"
            className="text-muted-foreground ml-auto size-4"
          />
        </Link>
      )}
    </aside>
  );
}
