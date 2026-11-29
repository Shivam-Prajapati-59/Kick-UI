// Static catalog thumbnail: a miniature of the Halyard hero, chart and stats.
const ACCENT = "oklch(0.62 0.19 252)";
const BARS = [18, 22, 20, 27, 25, 31, 29, 36, 34, 40, 38, 46];

export function PerpsLandingStill() {
  return (
    <div
      className="flex size-full items-center justify-center"
      aria-hidden="true"
    >
      <div className="border-border bg-background w-full max-w-[280px] overflow-hidden rounded-[14px] border shadow-sm">
        <div className="border-border flex items-center justify-between border-b px-2.5 py-1.5">
          <span className="flex items-center gap-1 text-[8px] font-semibold">
            <span
              className="size-2 rounded-[2px]"
              style={{ background: ACCENT }}
            />
            Halyard
          </span>
          <span className="text-muted-foreground flex gap-2 text-[6.5px]">
            <span>Trade</span>
            <span>Earn</span>
            <span>Fees</span>
          </span>
          <span className="bg-foreground text-background rounded-full px-1.5 py-0.5 text-[6.5px] font-medium">
            Launch app
          </span>
        </div>

        <div className="grid grid-cols-[1fr_1fr] gap-2 px-2.5 py-3">
          <div>
            <p className="text-muted-foreground font-mono text-[5.5px] tracking-[0.14em] uppercase">
              Perps + yield layer
            </p>
            <p className="mt-1 text-[13px] leading-[1.05] font-semibold tracking-[-0.04em]">
              Trade perps.
              <br />
              Earn the other side.
            </p>
            <div className="mt-2 flex gap-1">
              <span className="bg-foreground text-background rounded-full px-1.5 py-0.5 text-[6px]">
                Launch app
              </span>
              <span className="border-border rounded-full border px-1.5 py-0.5 text-[6px]">
                Vaults
              </span>
            </div>
          </div>
          <div className="border-border bg-card flex flex-col rounded-md border p-1.5">
            <p className="text-[6.5px] font-semibold tabular-nums">
              BTC 97,412.5{" "}
              <span style={{ color: "oklch(0.56 0.16 152)" }}>+2.14%</span>
            </p>
            <div className="mt-1 flex flex-1 items-end gap-[2px]">
              {BARS.map((h, i) => (
                <span
                  key={i}
                  className="bg-foreground/20 flex-1 rounded-[1px]"
                  style={{
                    height: h,
                    background: i === BARS.length - 1 ? ACCENT : undefined,
                  }}
                />
              ))}
            </div>
          </div>
        </div>

        <div className="border-border bg-border grid grid-cols-4 gap-px border-t">
          {[
            ["24h vol", "$1.42B"],
            ["Open int.", "$684M"],
            ["Markets", "12"],
            ["Fill", "38ms"],
          ].map(([label, value]) => (
            <div key={label} className="bg-background px-1.5 py-1">
              <p className="text-muted-foreground font-mono text-[5px] tracking-[0.12em] uppercase">
                {label}
              </p>
              <p className="text-[8px] font-medium tabular-nums">{value}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
