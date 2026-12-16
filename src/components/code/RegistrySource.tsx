"use client";

import { useEffect, useState, type ReactNode } from "react";
import {
  ChevronDown,
  ChevronRight,
  FileCode,
  FileText,
  Folder,
  FolderOpen,
} from "lucide-react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { cn } from "@/lib/utils";
import CodeHighlighter from "./CodeHighlighter";
import CodeOptions from "./CodeOptions";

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

interface SourceTabsProps {
  files: RegistryFile[];
  slug: string;
  value: string;
  onValueChange: (value: string) => void;
}

interface FileGroup {
  folder: string;
  label: string;
  depth: number;
  entries: { file: RegistryFile; index: number }[];
}

interface FileTreeNode {
  name: string;
  files: { file: RegistryFile; index: number }[];
  folders: FileTreeNode[];
}

/** Artifacts are immutable per build, so one fetch per slug per session. */
const sourceCache = new Map<string, RegistryFile[]>();

const keycapClass =
  "text-muted-foreground hover:text-foreground data-[state=active]:text-foreground data-[state=active]:kick-key! transition-[color,background-color,box-shadow] duration-150 ease-out";

function fileLabel(file: RegistryFile) {
  return file.target ?? `components/ui/${file.path.split("/").pop()}`;
}

function fileName(file: RegistryFile) {
  const label = fileLabel(file);
  return label.split("/").pop() ?? label;
}

function fileLanguage(label: string) {
  if (label.endsWith(".ts")) return "ts";
  if (label.endsWith(".css")) return "css";
  return "tsx";
}

function folderOf(file: RegistryFile) {
  const label = fileLabel(file);
  const slash = label.lastIndexOf("/");
  return slash === -1 ? "" : label.slice(0, slash);
}

function groupByFolder(files: RegistryFile[]): FileGroup[] {
  const groups = new Map<string, FileGroup>();
  files.forEach((file, index) => {
    const folder = folderOf(file);
    const group = groups.get(folder);
    if (group) group.entries.push({ file, index });
    else
      groups.set(folder, {
        folder,
        label: folder,
        depth: 0,
        entries: [{ file, index }],
      });
  });
  const list = [...groups.values()];
  list.forEach((group, index) => {
    const parent = list
      .slice(0, index)
      .filter(
        (earlier) =>
          earlier.folder !== "" &&
          group.folder.startsWith(`${earlier.folder}/`),
      )
      .sort((a, b) => b.folder.length - a.folder.length)[0];
    group.label = parent
      ? group.folder.slice(parent.folder.length + 1)
      : group.folder;
    group.depth = parent ? 1 : 0;
  });
  return list;
}

function buildFileTree(files: RegistryFile[]) {
  const root: FileTreeNode = { name: "", files: [], folders: [] };
  files.forEach((file, index) => {
    const parts = fileLabel(file).split("/");
    const name = parts.pop() ?? fileLabel(file);
    let node = root;
    for (const part of parts) {
      let folder = node.folders.find((item) => item.name === part);
      if (!folder) {
        folder = { name: part, files: [], folders: [] };
        node.folders.push(folder);
      }
      node = folder;
    }
    node.files.push({ file: { ...file, path: name }, index });
  });
  return root;
}

function compactFolder(node: FileTreeNode) {
  const parts = [node.name];
  let current = node;
  while (current.files.length === 0 && current.folders.length === 1) {
    current = current.folders[0];
    parts.push(current.name);
  }
  return { label: parts.join("/"), node: current };
}

function fileIcon(label: string) {
  return /\.(tsx?|jsx?|css)$/.test(label) ? FileCode : FileText;
}

export default function RegistrySource({
  slug,
  registryUrl,
}: RegistrySourceProps) {
  const [files, setFiles] = useState<RegistryFile[] | undefined>(() =>
    sourceCache.get(slug),
  );
  const [failed, setFailed] = useState(false);
  const [value, setValue] = useState("0");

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
  } else if (files.length <= 4) {
    body = (
      <SegmentedTabs
        files={files}
        slug={slug}
        value={value}
        onValueChange={setValue}
      />
    );
  } else {
    body = (
      <FileExplorer
        files={files}
        slug={slug}
        value={value}
        onValueChange={setValue}
      />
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

function SegmentedTabs({ files, slug, value, onValueChange }: SourceTabsProps) {
  return (
    <Tabs value={value} onValueChange={onValueChange}>
      <TabsList className="kick-well h-auto flex-wrap justify-start gap-0.5 rounded-(--kick-radius) bg-transparent p-[3px] group-data-[orientation=horizontal]/tabs:h-auto">
        {files.map((file, index) => (
          <TabsTrigger
            key={file.path}
            value={String(index)}
            title={fileLabel(file)}
            className={cn(
              "h-7 flex-none rounded-[calc(var(--kick-radius)-4px)] px-3 font-mono text-xs",
              keycapClass,
            )}
          >
            {fileName(file)}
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

function FileExplorer({ files, slug, value, onValueChange }: SourceTabsProps) {
  const groups = groupByFolder(files);
  const tree = buildFileTree(files);
  const activeIndex = Number(value);
  const activePath = files[activeIndex] ? fileLabel(files[activeIndex]) : "";
  const [collapsed, setCollapsed] = useState<Set<string>>(() => new Set());
  const toggleFolder = (path: string) =>
    setCollapsed((current) => {
      const next = new Set(current);
      if (next.has(path)) next.delete(path);
      else next.add(path);
      return next;
    });
  const renderTree = (
    parent: FileTreeNode,
    parentPath = "",
    depth = 0,
  ): ReactNode => (
    <>
      {parent.files.map(({ file, index }) => {
        const fullPath = `${parentPath}${file.path}`;
        const Icon = fileIcon(fullPath);
        return (
          <TabsTrigger
            key={file.path}
            value={String(index)}
            title={fullPath}
            style={{ marginLeft: `${depth * 16}px` }}
            className={cn(
              "[&[data-state=active]_svg]:text-foreground hover:bg-foreground/5 h-7 w-auto min-w-0 flex-none justify-start rounded-[calc(var(--kick-radius)-4px)] pr-2.5 pl-1 font-mono text-xs group-data-[orientation=vertical]/tabs:w-auto",
              keycapClass,
            )}
          >
            <Icon
              className="text-muted-foreground size-3.5 shrink-0"
              aria-hidden="true"
            />
            <span className="min-w-0 truncate">{file.path}</span>
          </TabsTrigger>
        );
      })}
      {parent.folders.map((folder) => {
        const compacted = compactFolder(folder);
        const path = `${parentPath}${compacted.label}/`;
        const isOpen = !collapsed.has(path);
        const countFiles = (node: FileTreeNode): number =>
          node.files.length +
          node.folders.reduce((sum, child) => sum + countFiles(child), 0);
        return (
          <div key={path} className="flex flex-col">
            <button
              type="button"
              aria-expanded={isOpen}
              onClick={() => toggleFolder(path)}
              title={path.slice(0, -1)}
              style={{ marginLeft: `${depth * 16}px` }}
              className="hover:bg-foreground/5 focus-visible:outline-ring flex h-7 min-w-0 items-center gap-0.5 rounded-[calc(var(--kick-radius)-4px)] pr-2.5 pl-1 text-left focus-visible:outline-2"
            >
              <ChevronRight
                className={cn(
                  "size-3.5 shrink-0 transition-transform duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] motion-reduce:transition-none",
                  isOpen && "rotate-90",
                )}
                aria-hidden="true"
              />
              {isOpen ? (
                <FolderOpen
                  className="text-primary size-3.5 shrink-0"
                  aria-hidden="true"
                />
              ) : (
                <Folder
                  className="text-primary size-3.5 shrink-0"
                  aria-hidden="true"
                />
              )}
              <span className="text-foreground ml-1 min-w-0 truncate text-[13px] font-medium">
                {compacted.label}
              </span>
              <span className="text-muted-foreground ml-auto text-[11px] tabular-nums">
                {countFiles(compacted.node)}
              </span>
            </button>
            {isOpen && (
              <div className="relative">
                <div
                  className={cn(
                    "pointer-events-none absolute top-0 bottom-1.5 w-px transition-colors duration-150 ease-out motion-reduce:transition-none",
                    activePath.startsWith(path)
                      ? "bg-foreground/25"
                      : "bg-border",
                  )}
                  style={{ left: `${10.5 + depth * 16}px` }}
                  aria-hidden="true"
                />
                <div className="relative flex flex-col">
                  {renderTree(compacted.node, path, depth + 1)}
                </div>
              </div>
            )}
          </div>
        );
      })}
    </>
  );
  return (
    <>
      <div className="relative mb-3 md:hidden">
        <select
          aria-label="Source file"
          value={value}
          onChange={(event) => onValueChange(event.target.value)}
          className="kick-well text-foreground h-9 w-full appearance-none rounded-(--kick-radius) px-3 font-mono text-base md:text-[13px]"
        >
          {groups.map((group) => (
            <optgroup key={group.folder} label={group.folder || "/"}>
              {group.entries.map(({ file, index }) => (
                <option key={file.path} value={String(index)}>
                  {fileName(file)}
                </option>
              ))}
            </optgroup>
          ))}
        </select>
        <ChevronDown
          className="text-muted-foreground pointer-events-none absolute top-1/2 right-3 size-4 -translate-y-1/2"
          aria-hidden="true"
        />
      </div>
      <Tabs
        orientation="vertical"
        value={value}
        onValueChange={onValueChange}
        className="md:grid md:grid-cols-[14rem_minmax(0,1fr)] md:gap-4 lg:grid-cols-[16rem_minmax(0,1fr)]"
      >
        <TabsList className="kick-well hidden h-auto w-full flex-col items-stretch justify-start gap-0.5 self-start overflow-x-hidden rounded-(--kick-radius) bg-transparent p-[3px] group-data-[orientation=vertical]/tabs:h-auto md:sticky md:top-20 md:flex md:max-h-[70vh] md:overflow-y-auto">
          {renderTree(tree)}
        </TabsList>
        {files.map((file, index) => (
          <TabsContent
            key={file.path}
            value={String(index)}
            className="mt-0 min-w-0"
          >
            <FileSource file={file} slug={slug} />
          </TabsContent>
        ))}
      </Tabs>
    </>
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
