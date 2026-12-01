import { features } from "../data";
import { IsoScene, type IsoBoxSpec } from "../iso";
import { Display, Reveal, Section, SectionTab } from "../primitives";

const u = (
  x: number,
  y: number,
  z: number,
  w: number,
  d: number,
  h: number,
  tone: IsoBoxSpec["tone"] = "paper",
): IsoBoxSpec => ({ x, y, z, w, d, h, tone });

// One small scene per feature, in the order of `features`.
const scenes: IsoBoxSpec[][] = [
  // Leverage: a staircase that ends in an accent column
  [0.4, 0.8, 1.3, 1.9, 2.8].map((h, i) =>
    u(i * 1.1, 0, 0, 1, 1, h, i === 4 ? "accent" : "paper"),
  ),
  // Hourly funding: a ring of hour slabs, one lit
  Array.from({ length: 8 }, (_, i) =>
    u(
      i * 0.62,
      0,
      0,
      0.42,
      1.6,
      i % 4 === 0 ? 1.2 : 0.7,
      i === 5 ? "accent" : "paper",
    ),
  ),
  // Cross & isolated: a shared plate and one ring-fenced block
  [
    u(0, 0, 0, 3, 3, 0.25),
    u(0.4, 0.4, 0.25, 1, 1, 0.8),
    u(1.6, 0.4, 0.25, 1, 1, 0.5),
    u(3.6, 1, 0, 1.2, 1.2, 1.1, "accent"),
  ],
  // One-click: a pressed key and its ghost
  [u(0, 0, 0, 2.6, 2.6, 0.2), u(0.6, 0.6, 0.2, 1.4, 1.4, 0.5, "accent")],
  // Partial liquidations: a bar trimmed in slices
  [0, 1, 2, 3, 4].map((i) =>
    u(
      i * 0.95,
      0,
      0,
      0.8,
      1.2,
      0.9,
      i === 4 ? "ghost" : i === 3 ? "accent" : "paper",
    ),
  ),
  // Multi-collateral: three assets stacked
  [
    u(0, 0, 0, 2.6, 2.6, 0.45),
    u(0.4, 0.4, 0.45, 1.8, 1.8, 0.45),
    u(0.8, 0.8, 0.9, 1, 1, 0.45, "accent"),
  ],
];

export function Features() {
  return (
    <Section id="features" tag="03 Blocks">
      <div className="grid gap-10 lg:grid-cols-[0.75fr_1.25fr]">
        <SectionTab index="03" label="Features" />
        <Reveal>
          <Display lead="Built for the hour" rest="the market moves." />
          <p className="text-muted-foreground mt-6 max-w-xl leading-relaxed">
            Leverage is easy to offer and hard to make safe. These are the parts
            that keep a fast book fair when volatility arrives.
          </p>
        </Reveal>
      </div>

      <div className="border-border bg-border mt-16 grid gap-px border sm:grid-cols-2 lg:grid-cols-3">
        {features.map((feature, index) => (
          <Reveal
            key={feature.title}
            delay={(index % 3) * 0.05}
            className="group/card bg-background flex flex-col p-7"
          >
            <div className="flex h-32 items-center justify-center">
              <IsoScene
                boxes={scenes[index % scenes.length]}
                scale={22}
                lift
                className="h-full w-auto max-w-full"
              />
            </div>
            <h3
              style={{ fontFamily: "var(--font-display, inherit)" }}
              className="mt-6 text-2xl font-light tracking-[-0.02em]"
            >
              {feature.title}
            </h3>
            <p className="text-muted-foreground mt-2 flex-1 text-sm leading-relaxed">
              {feature.body}
            </p>
            <p className="text-muted-foreground border-border mt-6 border-t pt-4 font-mono text-[10px] tracking-[0.16em] uppercase">
              {feature.meta}
            </p>
          </Reveal>
        ))}
      </div>
    </Section>
  );
}
