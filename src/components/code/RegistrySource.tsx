"use client";

import { useEffect, useState, type ReactNode } from "react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import CodeHighlighter from "./CodeHighlighter";
import CodeOptions from "./CodeOptions";

/* ------------------------------------------------------------------ */
/*  Types                                                              */
/* ------------------------------------------------------------------ */

interface RegistryFile {
  path: string;
  target?: string;
  content: string;
}

interface RegistrySourceProps {
  /** Registry item name (e.g. "trading-chart") */
  slug: string;
  /** Public registry URL, used only in the error state */
  registryUrl?: string;
}

/** Artifacts are immutable per build, so one fetch per slug per session. */
const sourceCache = new Map<string, RegistryFile[]>();

function fileLabel(file: RegistryFile) {
  return file.target ?? `components/ui/${file.path.split("/").pop()}`;
}

function fileLanguage(label: string) {
  if (label.endsWith(".ts")) return "ts";
  if (label.endsWith(".css")) return "css";
  return "tsx";
}

/* ------------------------------------------------------------------ */
/*  Component                                                          */
/* ------------------------------------------------------------------ */

export default function RegistrySource({
  slug,
  registryUrl,
}: RegistrySourceProps) {
  const [files, setFiles] = useState<RegistryFile[] | undefined>(() =>
    sourceCache.get(slug),
  );
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    // The slug is fixed for the life of a page; the cache only seeds a remount.
    if (sourceCache.has(slug)) return;
    const controller = new AbortController();
    fetch(`/r/${slug}.json`, { signal: controller.signal })
      .then((response) => {
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        return response.json() as Promise<{ files?: RegistryFile[] }>;
      })
      .then((artifact) => {
        const next = artifact.files ?? [];
        sourceCache.set(slug, next);
        setFiles(next);
      })
      .catch(() => {
        if (!controller.signal.aborted) setFailed(true);
      });
    return () => controller.abort();
  }, [slug]);

  let body: ReactNode;
  if (failed || (files && files.length === 0)) {
    body = (
      <p className="text-muted-foreground text-sm">
        Couldn&apos;t load the source.
        {registryUrl && (
          <>
            {" "}
            <a
              href={registryUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-foreground underline"
            >
              View registry item
            </a>
          </>
        )}
      </p>
    );
  } else if (!files) {
    body = (
      <div
        className="bg-muted/60 h-64 rounded-xl motion-safe:animate-pulse"
        aria-hidden="true"
      />
    );
  } else if (files.length === 1) {
    body = <FileSource file={files[0]} slug={slug} />;
  } else {
    body = (
      <Tabs defaultValue="0">
        <TabsList className="scrollbar-hide max-w-full justify-start overflow-x-auto">
          {files.map((file, index) => (
            <TabsTrigger
              key={file.path}
              value={String(index)}
              className="font-mono text-xs"
            >
              {file.path.split("/").pop()}
            </TabsTrigger>
          ))}
        </TabsList>
        {files.map((file, index) => (
          <TabsContent key={file.path} value={String(index)}>
            <FileSource file={file} slug={slug} />
          </TabsContent>
        ))}
      </Tabs>
    );
  }

  return (
    <div>
      <h3 className="mb-3 text-base font-semibold tracking-tight">
        Source Code
      </h3>
      {body}
    </div>
  );
}

function FileSource({ file, slug }: { file: RegistryFile; slug: string }) {
  const label = fileLabel(file);
  return (
    <CodeOptions filename={label}>
      <CodeHighlighter
        language={fileLanguage(label)}
        codeString={file.content}
        snippetId={`${slug}-${label}`}
      />
    </CodeOptions>
  );
}
