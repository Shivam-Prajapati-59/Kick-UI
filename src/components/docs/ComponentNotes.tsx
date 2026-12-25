import { ChevronDown } from "lucide-react";
import {
  AccessibilityIcon,
  ConnectIcon,
  ControlsIcon,
  FieldsIcon,
  InstallIcon,
  LayoutIcon,
  LiveIcon,
  MarketIcon,
  MotionIcon,
  NoteIcon,
  PackageIcon,
  PaintIcon,
  QuoteIcon,
  RouteIcon,
  StatesIcon,
  SwapIcon,
  TypeIcon,
  type KickIcon,
} from "@/components/svgs/icons/KickIcons";
import {
  DocsBlock,
  DocsHeading,
  headingId,
  labelOf,
  parseBlocks,
  type Block,
} from "./ComponentDocs";
import { parseGuideInline } from "./inline-markup";

/** First match wins, so the more specific words come first. */
const TOPIC_ICONS: [RegExp, KickIcon][] = [
  [/accessib|keyboard/i, AccessibilityIcon],
  [/connect|backend/i, ConnectIcon],
  [/included/i, PackageIcon],
  [/install|setup/i, InstallIcon],
  [/font/i, TypeIcon],
  [/color|colour|theme|styling|brand|artwork|illustration/i, PaintIcon],
  [/states?$|loading|\bmode|selection|collapsed/i, StatesIcon],
  [/\blive|sources/i, LiveIcon],
  [/route|transfer/i, RouteIcon],
  [/limit|margin|selector|toolbar/i, ControlsIcon],
  [/quote|\brates?\b/i, QuoteIcon],
  [/order|swap|fee/i, SwapIcon],
  [/motion|timing|autoplay|moving|behaviou?r|performance/i, MotionIcon],
  [/layout|size|resiz|placement|panel|chart|scroll/i, LayoutIcon],
  [/market|account/i, MarketIcon],
  [/field|item|content|data|token|chain|rows|options|image|edit/i, FieldsIcon],
];

/** One plain line that says what is inside: the labels, or the first sentence. */
function preview(blocks: Block[]) {
  const labels = blocks.flatMap((block) =>
    block.kind === "list"
      ? block.items.flatMap((item) => labelOf(item)?.label ?? [])
      : [],
  );
  if (labels.length > 0) {
    return labels
      .map((label) => label.replace(/^status="(.*)"$/, "$1"))
      .join(", ");
  }
  const [text = ""] = blocks.flatMap((block) =>
    block.kind === "paragraph"
      ? [block.text]
      : block.kind === "list"
        ? block.items
        : [],
  );
  return text
    .replace(/`|\*\*|\[([^\]]+)\]\([^)]+\)/g, "$1")
    .split(/(?<=[.:]) /)[0];
}

export function DocsTopic({
  heading,
  id = headingId(heading),
  icon: Icon = TOPIC_ICONS.find(([pattern]) => pattern.test(heading))?.[1] ??
    NoteIcon,
  blocks,
  open,
}: {
  heading: string;
  id?: string;
  icon?: KickIcon;
  blocks: Block[];
  open: boolean;
}) {
  return (
    <details open={open} className="docs-topic group">
      <summary className="hover:bg-muted/40 focus-visible:ring-ring flex cursor-pointer list-none items-center gap-3 px-4 py-3 transition-colors duration-150 ease-out outline-none focus-visible:ring-2 focus-visible:ring-inset [&::-webkit-details-marker]:hidden">
        <span className="kick-key text-muted-foreground group-open:text-foreground flex size-8 shrink-0 items-center justify-center rounded-[calc(var(--kick-radius)-2px)] transition-colors duration-150 ease-out [--icon-accent:var(--primary)]">
          <Icon className="size-4.5" />
        </span>
        <span className="grid min-w-0 flex-1 items-baseline gap-x-6 sm:grid-cols-[13rem_minmax(0,1fr)]">
          <h3 id={id} className="scroll-mt-24 font-medium tracking-tight">
            {heading}
          </h3>
          <span
            aria-hidden="true"
            className="text-muted-foreground truncate text-sm transition-opacity duration-150 ease-out group-open:hidden sm:group-open:block sm:group-open:opacity-0"
          >
            {preview(blocks)}
          </span>
        </span>
        <ChevronDown
          className="text-muted-foreground size-4 shrink-0 transition-transform duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] group-open:rotate-180 motion-reduce:transition-none"
          aria-hidden="true"
        />
      </summary>
      <div className="space-y-4 px-4 pt-1 pb-5 sm:pl-15">
        {blocks.map((block, index) => (
          <DocsBlock key={index} block={block} />
        ))}
      </div>
    </details>
  );
}

/**
 * The doc's MDX body, which the `.md` pages for AI agents also serve: what it
 * is, a few key facts, then one expandable row per `##` topic.
 */
export function ComponentNotes({
  title = "How it works",
  body,
}: {
  title?: string;
  body: string;
}) {
  const intro: Block[] = [];
  const topics: { heading: string; blocks: Block[] }[] = [];
  for (const block of parseBlocks(body)) {
    if (block.kind === "heading") {
      topics.push({ heading: block.text, blocks: [] });
    } else {
      (topics.at(-1)?.blocks ?? intro).push(block);
    }
  }
  if (intro.length === 0 && topics.length === 0) return null;

  return (
    <section className="space-y-5" data-toc>
      <DocsHeading>{title}</DocsHeading>
      {intro.map((block, index) => {
        if (index === 0 && block.kind === "paragraph") {
          return (
            <p
              key={index}
              className="text-foreground/90 max-w-3xl text-lg leading-8 text-pretty"
            >
              {parseGuideInline(block.text)}
            </p>
          );
        }
        const facts =
          block.kind === "list" ? block.items.map(labelOf) : [undefined];
        if (facts.length !== 3 || facts.some((fact) => !fact)) {
          return <DocsBlock key={index} block={block} />;
        }
        return (
          <dl key={index} className="grid gap-3 md:grid-cols-3">
            {facts.map((fact) => (
              <div
                key={fact!.label}
                className="bg-muted/40 space-y-1.5 rounded-xl border p-4"
              >
                <dt className="font-medium">{fact!.label}</dt>
                <dd className="text-muted-foreground text-sm leading-6 text-pretty wrap-anywhere">
                  {parseGuideInline(fact!.text)}
                </dd>
              </div>
            ))}
          </dl>
        );
      })}
      {topics.length > 0 && (
        <div className="divide-y overflow-hidden rounded-xl border">
          {topics.map((topic, index) => (
            <DocsTopic
              key={topic.heading}
              {...topic}
              // Short docs stay open; long ones start as an overview.
              open={index === 0 || topics.length <= 3}
            />
          ))}
        </div>
      )}
    </section>
  );
}
