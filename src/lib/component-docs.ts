import fs from "fs";
import path from "path";
import matter from "gray-matter";
import {
  componentDocSchema,
  type ComponentDocFrontmatter,
} from "./component-doc-schema.ts";
import type { ComponentCategory } from "@/lib/component-categories";
import type { PropItem } from "@/lib/types";

import { componentCategories } from "@/lib/component-categories";

const contentDirectory = path.join(process.cwd(), "content", "components");
const registryPath = path.join(process.cwd(), "registry.json");

interface RegistryFile {
  type?: string;
  target?: string;
}

interface RegistryItem {
  name: string;
  dependencies?: string[];
  registryDependencies?: string[];
  files?: RegistryFile[];
}

function getPreviewPath(item?: RegistryItem) {
  const target = item?.files?.find(
    (file) => file.type === "registry:page",
  )?.target;
  if (!target) return undefined;
  return `/${target
    .replace(/^(?:src\/)?app\//, "")
    .replace(/\/page\.tsx?$/, "")}`;
}

interface RegistryConfig {
  homepage: string;
  items: RegistryItem[];
}

export interface ComponentDoc extends ComponentDocFrontmatter {
  slug: string;
  body: string;
  dependencies: string[];
  registryDependencies: string[];
  registryUrl?: string;
  previewPath?: string;
}

function getRegistryConfig(): RegistryConfig {
  return JSON.parse(fs.readFileSync(registryPath, "utf8")) as RegistryConfig;
}

function getRegistryItem(slug: string) {
  return getRegistryConfig().items.find((item) => item.name === slug);
}

function getDocFiles(directory = contentDirectory): string[] {
  return fs
    .readdirSync(/*turbopackIgnore: true*/ directory, { withFileTypes: true })
    .flatMap((entry) => {
      const entryPath = path.join(
        /*turbopackIgnore: true*/ directory,
        entry.name,
      );
      if (entry.isDirectory()) return getDocFiles(entryPath);
      return entry.name.endsWith(".mdx") ? [entryPath] : [];
    });
}

function parseDoc(filePath: string): ComponentDoc {
  const slug = path.basename(filePath, ".mdx");
  const parsed = matter(fs.readFileSync(filePath, "utf8"));
  const frontmatter = componentDocSchema.parse(parsed.data);
  const registryItem = getRegistryItem(slug);

  return {
    ...frontmatter,
    slug,
    body: parsed.content,
    dependencies: registryItem?.dependencies ?? [],
    registryDependencies: registryItem?.registryDependencies ?? [],
    registryUrl: registryItem
      ? `${getRegistryConfig().homepage}/r/${registryItem.name}.json`
      : undefined,
    previewPath: getPreviewPath(registryItem),
  };
}

export function getAllComponentDocs(): ComponentDoc[] {
  if (!fs.existsSync(contentDirectory)) return [];
  return getDocFiles().sort().map(parseDoc);
}

export function getComponentDoc(slug: string): ComponentDoc | undefined {
  return getAllComponentDocs().find((doc) => doc.slug === slug);
}

export const TEMPLATE_CATEGORY = "templates";

export function isTemplate(doc: { category: string }) {
  return doc.category === TEMPLATE_CATEGORY;
}

export function getTemplateDocs(): ComponentDoc[] {
  return getAllComponentDocs().filter(isTemplate);
}

export function docHref(doc: { slug: string; category: string }): string {
  return isTemplate(doc) ? `/templates/${doc.slug}` : `/components/${doc.slug}`;
}

export function getComponentDocsByCategory() {
  const groups = Object.fromEntries(
    componentCategories.map((category) => [category.id, [] as ComponentDoc[]]),
  ) as Record<ComponentCategory, ComponentDoc[]>;
  return getAllComponentDocs().reduce((acc, doc) => {
    if (isTemplate(doc)) return acc;
    if (acc[doc.category]) acc[doc.category].push(doc);
    return acc;
  }, groups);
}

export function getProps(props: ComponentDoc["props"]): PropItem[] {
  return props;
}
