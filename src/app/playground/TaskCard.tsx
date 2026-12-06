"use client";

import { useEffect, useId, useRef, useState } from "react";
import { LayoutGroup, MotionConfig, motion } from "motion/react";
import {
  Check,
  CheckCircle2,
  ChevronDown,
  Flag,
  Hexagon,
  Hourglass,
  MoreHorizontal,
} from "lucide-react";
import { cn } from "@/lib/utils";

const people = [
  { name: "Chloe", initial: "C", color: "from-sky-300 to-blue-500" },
  { name: "Anna", initial: "A", color: "from-fuchsia-300 to-purple-500" },
  { name: "Ramesh", initial: "R", color: "from-rose-300 to-orange-400" },
];
const subtasks = [
  { label: "Design Tokens", done: true },
  { label: "Color System", done: true },
  { label: "Type System", done: true },
  { label: "Documentation", done: false },
];
const properties = [
  {
    id: "priority",
    label: "Priority",
    value: "Urgent",
    Icon: Flag,
    tint: "bg-red-500/15 text-red-600 dark:text-red-400",
  },
  {
    id: "status",
    label: "Status",
    value: "In Progress",
    Icon: Hourglass,
    tint: "bg-amber-500/15 text-amber-700 dark:text-amber-400",
  },
];
const done = subtasks.filter((task) => task.done).length;
const percent = Math.round((done / subtasks.length) * 100);

const spring = { type: "spring" as const, duration: 0.45, bounce: 0.15 };
// Content that only exists in the expanded card blurs in after the morph starts.
const reveal = (delay: number) => ({
  initial: { opacity: 0, filter: "blur(4px)", y: 4 },
  animate: { opacity: 1, filter: "blur(0px)", y: 0 },
  transition: { ...spring, delay },
});

function Avatar({ person }: { person: (typeof people)[number] }) {
  return (
    <motion.span
      layoutId={`avatar-${person.name}`}
      className={`border-card grid size-7 shrink-0 place-items-center rounded-full border-2 bg-gradient-to-br ${person.color} text-[10px] font-semibold text-white`}
    >
      {person.initial}
    </motion.span>
  );
}

function Progress({ className }: { className: string }) {
  return (
    <motion.span
      layoutId="progress"
      style={{ borderRadius: 999 }}
      className={cn("bg-muted block h-2 overflow-hidden", className)}
    >
      <span
        className="block h-full rounded-full bg-green-500"
        style={{ width: `${percent}%` }}
      />
    </motion.span>
  );
}

export default function TaskCard() {
  const [expanded, setExpanded] = useState(false);
  const card = useRef<HTMLDivElement>(null);
  const headerButton = useRef<HTMLButtonElement>(null);
  const restoreFocus = useRef(false);
  const groupId = useId();

  useEffect(() => {
    if (!expanded) return;
    const onPointer = (event: PointerEvent) => {
      if (!card.current?.contains(event.target as Node)) setExpanded(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      // Escape from inside the card hands focus back to its header.
      restoreFocus.current = Boolean(
        card.current?.contains(document.activeElement),
      );
      setExpanded(false);
    };
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [expanded]);

  useEffect(() => {
    if (expanded || !restoreFocus.current) return;
    restoreFocus.current = false;
    headerButton.current?.focus();
  }, [expanded]);

  // Shared across both states: the button keeps focus while the card morphs.
  const header = (
    <motion.button
      ref={headerButton}
      layout
      type="button"
      aria-expanded={expanded}
      onClick={() => setExpanded((value) => !value)}
      style={{ borderRadius: expanded ? 12 : 6 }}
      className={cn(
        "focus-visible:ring-ring flex min-w-0 cursor-pointer items-center text-left focus-visible:ring-2 focus-visible:outline-none focus-visible:ring-inset",
        expanded
          ? "gap-3"
          : "bg-muted gap-1.5 px-2 py-1 after:absolute after:inset-0",
      )}
    >
      <motion.span
        layoutId="icon"
        style={{ borderRadius: expanded ? 12 : 4 }}
        className={cn(
          "text-muted-foreground grid shrink-0 place-items-center",
          expanded ? "border-border bg-background size-11 border" : "size-4",
        )}
      >
        <Hexagon className={expanded ? "size-6" : "size-3.5"} />
      </motion.span>
      <motion.span
        layoutId="title"
        className={cn(
          "whitespace-nowrap",
          expanded
            ? "text-2xl font-semibold tracking-tight"
            : "text-sm font-medium",
        )}
      >
        Design System
      </motion.span>
    </motion.button>
  );

  return (
    <MotionConfig transition={spring} reducedMotion="user">
      <LayoutGroup id={groupId}>
        <motion.div
          ref={card}
          layout
          style={{ borderRadius: 20 }}
          className={cn(
            "border-border bg-card text-foreground relative w-[min(460px,calc(100vw-32px))] overflow-hidden border shadow-sm shadow-black/5",
            expanded ? "p-5" : "p-3",
          )}
        >
          {expanded ? (
            <>
              <motion.div
                layout="position"
                className="flex items-center justify-between gap-3"
              >
                {header}
                <motion.button
                  {...reveal(0.12)}
                  type="button"
                  aria-label="More options"
                  className="border-border text-muted-foreground hover:text-foreground focus-visible:ring-ring grid size-9 place-items-center rounded-lg border focus-visible:ring-2 focus-visible:outline-none"
                >
                  <MoreHorizontal className="size-5" />
                </motion.button>
              </motion.div>

              <motion.div
                layout="position"
                className="border-border text-muted-foreground mt-3 flex w-fit items-center gap-2 rounded-full border px-2.5 py-1.5 text-sm"
              >
                <motion.span
                  {...reveal(0.05)}
                  className="flex items-center gap-2"
                >
                  <CheckCircle2 className="size-4" />
                  {done} of {subtasks.length}
                </motion.span>
                <Progress className="w-32" />
                <motion.span layoutId="percent">{percent}%</motion.span>
              </motion.div>

              <motion.ul
                layout="position"
                className="border-border mt-1 ml-[19px] space-y-1 border-l pt-2 pl-5"
              >
                {subtasks.map((task, index) => (
                  <motion.li
                    key={task.label}
                    {...reveal(0.06 + index * 0.035)}
                    className="text-muted-foreground before:border-border relative flex items-center gap-2 py-1 text-sm before:absolute before:top-1/2 before:-left-5 before:w-3.5 before:border-t"
                  >
                    <span
                      aria-hidden
                      className={cn(
                        "grid size-[18px] place-items-center rounded-full",
                        task.done
                          ? "bg-foreground/80 text-background"
                          : "border-muted-foreground/50 border",
                      )}
                    >
                      {task.done ? (
                        <Check className="size-3" strokeWidth={3} />
                      ) : null}
                    </span>
                    {task.label}
                    <span className="sr-only">
                      {task.done ? " Complete" : " Incomplete"}
                    </span>
                  </motion.li>
                ))}
              </motion.ul>

              <motion.div layout="position" className="mt-4 space-y-2.5">
                {properties.map(({ id, label, value, Icon, tint }) => (
                  <div
                    key={id}
                    className="text-muted-foreground flex items-center gap-2 text-sm"
                  >
                    <motion.span layoutId={`${id}-icon`} className="flex">
                      <Icon className="size-4" />
                    </motion.span>
                    <motion.span {...reveal(0.08)} className="w-20">
                      {label}
                    </motion.span>
                    <motion.span
                      layoutId={id}
                      style={{ borderRadius: 8 }}
                      className={cn(
                        "flex items-center gap-1 px-2.5 py-1 font-medium",
                        tint,
                      )}
                    >
                      <motion.span layout="position">{value}</motion.span>
                      <ChevronDown className="size-3.5" />
                    </motion.span>
                  </div>
                ))}
              </motion.div>

              <motion.div
                layout="position"
                className="mt-4 flex flex-wrap gap-2"
              >
                {people.map((person) => (
                  <span
                    key={person.name}
                    className="border-border relative flex items-center gap-1.5 rounded-full border py-0.5 pr-2.5 pl-0.5 text-sm"
                  >
                    <Avatar person={person} />
                    <motion.span {...reveal(0.14)}>{person.name}</motion.span>
                  </span>
                ))}
              </motion.div>
            </>
          ) : (
            <>
              <motion.div
                layout="position"
                className="flex items-center justify-between gap-3"
              >
                {header}
                <span className="text-muted-foreground flex items-center gap-2 text-sm">
                  <Progress className="w-16" />
                  <motion.span layoutId="percent">{percent}%</motion.span>
                </span>
              </motion.div>
              <motion.div
                layout="position"
                className="text-muted-foreground mt-2.5 flex items-center gap-1.5 text-sm"
              >
                {properties.map(({ id, value, Icon }) => (
                  <span key={id} className="mr-1.5 flex items-center gap-1.5">
                    <motion.span layoutId={`${id}-icon`} className="flex">
                      <Icon className="size-4" />
                    </motion.span>
                    <motion.span layoutId={id} style={{ borderRadius: 8 }}>
                      <motion.span layout="position">{value}</motion.span>
                    </motion.span>
                  </span>
                ))}
                <span className="ml-auto flex -space-x-2">
                  {people.map((person) => (
                    <Avatar key={person.name} person={person} />
                  ))}
                </span>
              </motion.div>
            </>
          )}
        </motion.div>
      </LayoutGroup>
    </MotionConfig>
  );
}
