import { Check } from "lucide-react";
import { cn } from "@/lib/utils";
import { feeTiers } from "../data";
import { Button, Display, Reveal, Section, SectionTab } from "../primitives";

const featured = 1;

// The same press as the block buttons: on hover the face slides half the
// depth into its base and each side shrinks by as much, so the base stays put.
const DEPTH = 6;
const EASE =
  "duration-[420ms] ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none";
const side = cn(
  "pointer-events-none absolute origin-top-left border transition-[transform,background-color,border-color]",
  EASE,
);

export function Fees() {
  return (
    <Section id="fees" tag="08 Fees">
      <Reveal>
        <SectionTab index="08" label="Fees" />
        <Display
          lead="Fees fall"
          rest="as your volume grows."
          className="mt-8"
        />
        <p className="text-muted-foreground mt-4 max-w-xl leading-relaxed">
          Tiers update daily from your trailing 30-day volume. No sign-up, no
          negotiation below the market-maker tier.
        </p>
      </Reveal>

      <div className="mt-12 grid gap-4 lg:grid-cols-3">
        {feeTiers.map((tier, index) => (
          <Reveal
            key={tier.name}
            delay={index * 0.05}
            className="group/tier mr-[6px] mb-[6px] flex"
          >
            <div
              className={cn(
                "relative flex w-full flex-col border p-6 transition-[translate,border-color] group-focus-within/tier:translate-x-[3px] group-focus-within/tier:translate-y-[3px] group-hover/tier:translate-x-[3px] group-hover/tier:translate-y-[3px] sm:p-7",
                EASE,
                index === featured
                  ? "border-foreground bg-foreground text-background"
                  : "border-border bg-background group-hover/tier:border-foreground",
              )}
            >
              <span
                aria-hidden="true"
                style={{ width: DEPTH }}
                className={cn(
                  side,
                  "top-[-1px] left-[calc(100%+1px)] h-[calc(100%+2px)] [transform:skewY(45deg)_scaleX(1)] border-l-0 group-focus-within/tier:[transform:skewY(45deg)_scaleX(0.5)] group-hover/tier:[transform:skewY(45deg)_scaleX(0.5)]",
                  index === featured
                    ? "border-foreground bg-[color-mix(in_oklch,var(--halyard-accent)_72%,black)]"
                    : "border-border group-hover/tier:border-foreground bg-[color-mix(in_oklch,var(--foreground)_16%,var(--background))] group-hover/tier:bg-[color-mix(in_oklch,var(--halyard-accent)_72%,black)]",
                )}
              />
              <span
                aria-hidden="true"
                style={{ height: DEPTH }}
                className={cn(
                  side,
                  "top-[calc(100%+1px)] left-[-1px] w-[calc(100%+2px)] [transform:skewX(45deg)_scaleY(1)] border-t-0 group-focus-within/tier:[transform:skewX(45deg)_scaleY(0.5)] group-hover/tier:[transform:skewX(45deg)_scaleY(0.5)]",
                  index === featured
                    ? "border-foreground bg-[var(--halyard-accent)]"
                    : "border-border group-hover/tier:border-foreground bg-[color-mix(in_oklch,var(--foreground)_8%,var(--background))] group-hover/tier:bg-[var(--halyard-accent)]",
                )}
              />
              <div className="flex items-center justify-between gap-3">
                <h3 className="text-lg font-medium tracking-tight">
                  {tier.name}
                </h3>
                {index === featured ? (
                  <span className="bg-[var(--halyard-accent)] px-2.5 py-1 font-mono text-[10px] tracking-[0.14em] text-white uppercase">
                    Most traders
                  </span>
                ) : null}
              </div>
              <p
                className={cn(
                  "mt-1 font-mono text-[10px] tracking-[0.16em] uppercase",
                  index === featured ? "opacity-70" : "text-muted-foreground",
                )}
              >
                {tier.threshold}
              </p>

              <dl className="mt-8 grid grid-cols-2 gap-4">
                {(
                  [
                    ["Maker", tier.maker],
                    ["Taker", tier.taker],
                  ] as const
                ).map(([label, value]) => (
                  <div key={label}>
                    <dt
                      className={cn(
                        "font-mono text-[10px] tracking-[0.16em] uppercase",
                        index === featured
                          ? "opacity-70"
                          : "text-muted-foreground",
                      )}
                    >
                      {label}
                    </dt>
                    <dd
                      style={{ fontFamily: "var(--font-display, inherit)" }}
                      className="mt-1 text-4xl font-light tracking-[-0.03em] tabular-nums"
                    >
                      {value}
                    </dd>
                  </div>
                ))}
              </dl>

              <ul className="mt-8 flex-1 space-y-2.5 text-sm">
                {tier.perks.map((perk) => (
                  <li key={perk} className="flex items-center gap-2">
                    <Check
                      aria-hidden="true"
                      className="size-4 text-[var(--halyard-accent)]"
                    />
                    {perk}
                  </li>
                ))}
              </ul>

              <Button
                href="#top"
                variant={index === featured ? "secondary" : "primary"}
                arrow
                className="mt-8 w-[calc(100%-6px)]"
              >
                {index === 2 ? "Talk to the desk" : "Start trading"}
              </Button>
            </div>
          </Reveal>
        ))}
      </div>
    </Section>
  );
}
