"use client";

import { useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Plus } from "lucide-react";
import { cn } from "@/lib/utils";
import { faq } from "../data";
import { Display, Reveal, Section, SectionTab } from "../primitives";

export function Faq() {
  const [open, setOpen] = useState<number | null>(0);

  return (
    <Section id="faq" tag="09 FAQ">
      <div className="grid gap-10 lg:grid-cols-[0.8fr_1.2fr] lg:gap-16">
        <Reveal>
          <SectionTab index="09" label="FAQ" />
          <Display
            lead="Questions"
            rest="asked before the first trade."
            className="mt-8"
          />
        </Reveal>

        <div className="border-border border-t">
          {faq.map((item, index) => {
            const isOpen = open === index;
            return (
              <div key={item.question} className="border-border border-b">
                <h3>
                  <button
                    type="button"
                    id={`faq-q-${index}`}
                    aria-expanded={isOpen}
                    aria-controls={isOpen ? `faq-a-${index}` : undefined}
                    onClick={() => setOpen(isOpen ? null : index)}
                    className="flex w-full items-center justify-between gap-6 py-6 text-left text-lg font-medium outline-none focus-visible:ring-2 focus-visible:ring-[var(--halyard-accent)]"
                  >
                    {item.question}
                    <Plus
                      aria-hidden="true"
                      className={cn(
                        "text-muted-foreground size-4 shrink-0 transition-transform duration-300 motion-reduce:transition-none",
                        isOpen && "rotate-45 text-[var(--halyard-accent)]",
                      )}
                    />
                  </button>
                </h3>
                <AnimatePresence initial={false}>
                  {isOpen ? (
                    <motion.div
                      id={`faq-a-${index}`}
                      role="region"
                      aria-labelledby={`faq-q-${index}`}
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: "auto", opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
                      className="overflow-hidden"
                    >
                      <p className="text-muted-foreground max-w-xl pb-5 leading-relaxed">
                        {item.answer}
                      </p>
                    </motion.div>
                  ) : null}
                </AnimatePresence>
              </div>
            );
          })}
        </div>
      </div>
    </Section>
  );
}
