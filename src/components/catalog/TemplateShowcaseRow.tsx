"use client";

import Link from "next/link";
import { ScanEye } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { CopyIcon } from "@/components/custom/CopyIcon";
import { trackCopy } from "@/lib/analytics";
import { cn } from "@/lib/utils";
import { KickButton } from "@/components/custom/KickButton";
import {
  TemplateThumbnails,
  type ThumbnailSection,
} from "@/components/catalog/TemplateThumbnails";
import { templateShots } from "@/generated/template-shots";
import { generateInstallCommands } from "@/lib/cli-commands";

type Screenshot = {
  section: string;
  alt: string;
};

type TemplateShowcaseRowProps = {
  slug: string;
  title: string;
  description: string;
  screenshots: Screenshot[];
};

/** "how-it-works" -> "How it works". */
function sectionLabel(id: string) {
  const label = id.replace(/-/g, " ");
  return label.charAt(0).toUpperCase() + label.slice(1);
}

function CopyInstallButton({
  slug,
  command,
}: {
  slug: string;
  command: string;
}) {
  const [copied, setCopied] = useState(false);
  const timerRef = useRef<number | undefined>(undefined);

  useEffect(() => () => window.clearTimeout(timerRef.current), []);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(command);
    } catch {
      return;
    }
    trackCopy("install", { item: slug });
    setCopied(true);
    window.clearTimeout(timerRef.current);
    timerRef.current = window.setTimeout(() => setCopied(false), 1500);
  };

  return (
    <>
      <KickButton
        type="button"
        variant="soft"
        onClick={handleCopy}
        title={command}
        className="col-span-2 h-9 w-full justify-between gap-3 px-3 font-mono text-xs font-normal sm:w-auto"
      >
        <span className="min-w-0 flex-1 truncate text-left sm:max-w-[34ch]">
          {command}
        </span>
        <CopyIcon
          copied={copied}
          className={cn("size-4", copied && "text-primary")}
        />
      </KickButton>
      <span aria-live="polite" className="sr-only">
        {copied ? "Copied" : ""}
      </span>
    </>
  );
}

export function TemplateShowcaseRow({
  slug,
  title,
  description,
  screenshots,
}: TemplateShowcaseRowProps) {
  const shot = templateShots[slug];
  const sections: ThumbnailSection[] = shot
    ? screenshots.flatMap((screenshot) => {
        const section = shot.sections.find(
          (entry) => entry.id === screenshot.section,
        );
        if (!section) return [];
        return [
          {
            id: section.id,
            label: sectionLabel(section.id),
            alt: screenshot.alt,
            desktop: section.desktop,
            mobile: section.mobile,
          },
        ];
      })
    : [];

  return (
    <article className="border-border/60 bg-card @container space-y-5 rounded-[28px] border p-4 sm:p-6">
      <header className="flex flex-col gap-4 @4xl:flex-row @4xl:items-start @4xl:justify-between">
        <div className="max-w-xl space-y-1.5">
          <h2 className="font-heading text-2xl font-semibold tracking-tight">
            {title}
          </h2>
          <p className="text-muted-foreground text-[15px] leading-[22px]">
            {description}
          </p>
        </div>
        <div className="grid w-full grid-cols-2 gap-2 sm:flex sm:w-auto sm:items-center">
          <KickButton variant="soft" bezel asChild className="w-full sm:w-auto">
            <Link
              href={`/preview/${slug}`}
              target="_blank"
              rel="noopener noreferrer"
            >
              <ScanEye />
              Live preview
            </Link>
          </KickButton>
          <KickButton asChild className="w-full sm:w-auto">
            <Link href={`/templates/${slug}`}>Get template</Link>
          </KickButton>
          <CopyInstallButton
            slug={slug}
            command={
              generateInstallCommands({ name: slug, dependencies: [] }).shadcn
                .npm
            }
          />
        </div>
      </header>

      {shot && sections.length > 0 ? (
        <TemplateThumbnails slug={slug} sections={sections} />
      ) : null}
    </article>
  );
}
