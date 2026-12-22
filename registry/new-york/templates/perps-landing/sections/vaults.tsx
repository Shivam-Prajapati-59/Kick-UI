import { cn } from "@/lib/utils";
import { vaults, type Vault } from "../data";
import { IsoScene, type IsoBoxSpec } from "../iso";
import { Button, Display, Reveal, Section, SectionTab } from "../primitives";

const riskDots: Record<Vault["risk"], number> = { Low: 1, Medium: 2, High: 3 };

// A 3x3 slab per vault; taller towers for riskier strategies.
const heights: number[][] = [
  [1, 2, 1, 2, 3, 2, 1, 2, 1],
  [1, 1, 1, 1, 1, 1, 1, 1, 1],
  [2, 1, 2, 1, 1, 1, 2, 1, 2],
  [1, 2, 3, 2, 3, 4, 3, 4, 5],
];

function slab(index: number): IsoBoxSpec[] {
  // Vaults added in data.ts beyond these height maps reuse them in turn.
  return heights[index % heights.length].map((h, i) => ({
    x: i % 3,
    y: Math.floor(i / 3),
    z: 0,
    w: 1,
    d: 1,
    h: h * 0.5,
    tone: i === 4 ? "accent" : "paper",
  }));
}

export function Vaults() {
  return (
    <Section id="vaults" tag="06 Vaults">
      <Reveal>
        <SectionTab index="06" label="Vaults" />
        <Display
          lead="Be the other side"
          rest="of every trade."
          className="mt-8"
        />
        <p className="text-muted-foreground mt-4 max-w-xl leading-relaxed">
          Each vault runs one published strategy against the book. Pick the risk
          you want and earn what traders pay in fees and funding.
        </p>
      </Reveal>

      <div className="mt-12 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {vaults.map((vault, index) => (
          <Reveal
            key={vault.name}
            delay={index * 0.05}
            className="border-border bg-background hover:border-foreground group/card flex flex-col border p-6 transition-colors"
          >
            <div className="flex items-start justify-between gap-3">
              <h3 className="text-base font-medium tracking-tight">
                {vault.name}
              </h3>
              <span
                role="img"
                className="flex items-center gap-1"
                aria-label={`${vault.risk} risk`}
                title={`${vault.risk} risk`}
              >
                {[1, 2, 3].map((n) => (
                  <span
                    key={n}
                    aria-hidden="true"
                    className={cn(
                      "size-1.5 rounded-full",
                      n <= riskDots[vault.risk]
                        ? "bg-[var(--halyard-accent)]"
                        : "bg-muted",
                    )}
                  />
                ))}
              </span>
            </div>

            <div className="mt-6 flex h-24 items-center justify-center">
              <IsoScene
                boxes={slab(index)}
                scale={20}
                lift
                className="h-full w-auto"
              />
            </div>
            <p
              style={{ fontFamily: "var(--font-display, inherit)" }}
              className="mt-6 text-5xl font-light tracking-[-0.04em] tabular-nums"
            >
              {vault.apy}
            </p>
            <p className="text-muted-foreground font-mono text-[10px] tracking-[0.16em] uppercase">
              Trailing 30d APY
            </p>

            <p className="text-muted-foreground mt-6 flex-1 text-sm leading-relaxed">
              {vault.strategy}
            </p>

            <dl className="border-border mt-6 grid grid-cols-2 gap-3 border-t pt-4">
              <div>
                <dt className="text-muted-foreground font-mono text-[10px] tracking-[0.16em] uppercase">
                  TVL
                </dt>
                <dd className="mt-0.5 text-sm tabular-nums">{vault.tvl}</dd>
              </div>
              <div>
                <dt className="text-muted-foreground font-mono text-[10px] tracking-[0.16em] uppercase">
                  Lockup
                </dt>
                <dd className="mt-0.5 text-sm">{vault.lockup}</dd>
              </div>
            </dl>

            <Button
              href="#top"
              variant="secondary"
              size="sm"
              arrow
              className="mt-6 w-[calc(100%-6px)]"
            >
              Deposit
            </Button>
          </Reveal>
        ))}
      </div>
      <p className="text-muted-foreground mt-6 text-xs">
        Yields are variable and shown for illustration. Past returns do not
        predict future ones.
      </p>
    </Section>
  );
}
