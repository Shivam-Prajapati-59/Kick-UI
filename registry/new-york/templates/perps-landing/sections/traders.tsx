import { traderQuote, traderResults } from "../data";
import { Reveal, Section, SectionTab } from "../primitives";

export function Traders() {
  const initials = traderQuote.name
    .split(" ")
    .map((part) => part[0])
    .join("");

  return (
    <Section id="traders" tag="07 Traders">
      <div className="grid gap-8 lg:grid-cols-[12rem_1fr] lg:gap-16">
        <SectionTab index="07" label="Traders" />
        <Reveal>
          <figure>
            <blockquote
              style={{ fontFamily: "var(--font-display, inherit)" }}
              className="max-w-3xl text-3xl leading-[1.15] font-light tracking-[-0.03em] text-balance sm:text-4xl"
            >
              <span aria-hidden="true" className="text-[var(--halyard-accent)]">
                “
              </span>
              {traderQuote.quote}
              <span aria-hidden="true" className="text-[var(--halyard-accent)]">
                ”
              </span>
            </blockquote>
            <figcaption className="mt-8 flex items-center gap-3">
              <span
                aria-hidden="true"
                className="bg-foreground text-background grid size-10 place-items-center rounded-full text-sm font-medium"
              >
                {initials}
              </span>
              <span className="text-sm">
                <span className="block font-medium">{traderQuote.name}</span>
                <span className="text-muted-foreground block">
                  {traderQuote.role}, {traderQuote.firm}
                </span>
              </span>
            </figcaption>
          </figure>
        </Reveal>
      </div>

      <dl className="border-border bg-border mt-14 grid gap-px overflow-hidden border sm:grid-cols-3">
        {traderResults.map((result, index) => (
          <Reveal
            key={result.label}
            delay={index * 0.05}
            className="bg-background p-6 sm:p-7"
          >
            <dt className="text-muted-foreground font-mono text-[10px] tracking-[0.16em] uppercase">
              {result.label}
            </dt>
            <dd
              style={{ fontFamily: "var(--font-display, inherit)" }}
              className="mt-3 text-5xl font-light tracking-[-0.03em] tabular-nums"
            >
              {result.value}
            </dd>
            <dd className="text-muted-foreground mt-1 text-sm">
              {result.detail}
            </dd>
          </Reveal>
        ))}
      </dl>
    </Section>
  );
}
