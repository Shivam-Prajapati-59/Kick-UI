import { themeStyle } from "@registry/new-york/components/connect-wallet/connect-wallet-theme";
import { KIT_DEFAULTS, kitTheme } from "@/lib/wallet-kit";
import { applyLook, KIT_LOOKS, type KitLookName } from "@/lib/wallet-kit-looks";
import { cn } from "@/lib/utils";

// Orange, violet, blue: the wallets everyone knows, without their logos.
const LOGOS = [
  "#f6851b",
  "#ab9ff2",
  "#2f6bff",
  "#facc15",
  "#34d399",
  "#fb7185",
];

/** A small drawing of the button and pop-up, in the look's own theme. */
export function LookCard({
  name,
  selected,
  onSelect,
}: {
  name: KitLookName;
  selected: boolean;
  onSelect: () => void;
}) {
  const look = applyLook(KIT_DEFAULTS, name);
  const grid = look.layout === "grid";
  const center = look.titleAlign === "center";
  const corner = look.radius * 0.36;
  const logo = (color: string) => (
    <i
      key={color}
      style={{ backgroundColor: color, borderRadius: `${look.logoRadius}%` }}
      className={grid ? "size-2.5" : "size-2 shrink-0"}
    />
  );
  return (
    <label className="group block min-w-0 cursor-pointer">
      <input
        type="radio"
        name="kit-look"
        checked={selected}
        onChange={onSelect}
        className="peer sr-only"
      />
      <span
        aria-hidden="true"
        style={themeStyle(kitTheme(look), look.mode === "dark")}
        className="border-border bg-background peer-checked:ring-primary peer-checked:ring-offset-card peer-focus-visible:ring-ring relative block h-20 overflow-hidden rounded-lg border transition-transform duration-150 ease-out peer-checked:ring-2 peer-checked:ring-offset-2 peer-focus-visible:ring-2 active:scale-[0.98] motion-reduce:transition-none motion-reduce:active:scale-100 xl:[@media(max-height:800px)]:h-[52px] xl:[@media(min-height:801px)_and_(max-height:860px)]:h-[62px]"
      >
        {look.glass ? (
          <i className="absolute inset-0 bg-[repeating-linear-gradient(135deg,var(--cw-glow-1)_0_7px,var(--cw-glow-3)_7px_14px)]" />
        ) : null}
        <i
          style={{
            borderRadius:
              look.buttonShape === "pill"
                ? 99
                : look.buttonShape === "square"
                  ? 0
                  : corner * 0.4,
          }}
          className={cn(
            "absolute top-3 right-2.5 h-3 w-9",
            look.buttonStyle === "outline"
              ? "border-foreground/50 border"
              : look.buttonStyle === "glow"
                ? "bg-[linear-gradient(100deg,var(--cw-glow-1),var(--cw-glow-2),var(--cw-glow-3))]"
                : look.colors.primary === KIT_DEFAULTS.colors.primary
                  ? "bg-foreground"
                  : "bg-(--cw-primary)",
          )}
        />
        <span
          style={{ borderRadius: `${corner}px ${corner}px 0 0` }}
          className={cn(
            "absolute top-3 right-[54px] -bottom-1 left-3 isolate overflow-hidden text-(--cw-ink) shadow-[0_4px_14px_rgb(0_0_0/0.16)]",
            look.border && "inset-ring-foreground/25 inset-ring",
          )}
        >
          <i
            className={cn(
              "absolute inset-0 -z-10 bg-(--cw-surface)",
              look.glass && "opacity-75",
            )}
          />
          <i
            style={{ opacity: look.glass ? 0.4 : look.strength / 100 }}
            className="absolute inset-0 -z-10 bg-[radial-gradient(80%_60%_at_100%_0%,var(--cw-glow-1),transparent),radial-gradient(80%_60%_at_0%_40%,var(--cw-glow-2),transparent),var(--cw-base)]"
          />
          <span
            style={{
              fontSize: look.titleSize * 0.27,
              fontWeight: Number(look.weight),
            }}
            className={cn(
              "block px-2 pt-1.5 pb-1 leading-none tracking-tight",
              center && "text-center",
            )}
          >
            Connect
          </span>
          <span
            style={{ borderRadius: corner * 0.7 }}
            className={cn(
              "mx-1 bg-(--cw-paper)/75 p-1.5",
              grid
                ? "grid grid-cols-3 place-items-center gap-1.5"
                : "grid gap-[5px]",
            )}
          >
            {grid
              ? LOGOS.map(logo)
              : LOGOS.slice(0, 4).map((color) => (
                  <span key={color} className="flex items-center gap-1.5">
                    {logo(color)}
                    <i className="h-[3px] w-1/2 rounded-full bg-(--cw-ink)/35" />
                  </span>
                ))}
          </span>
        </span>
      </span>
      <span className="text-muted-foreground peer-checked:text-foreground mt-1.5 block truncate text-center text-xs">
        {KIT_LOOKS[name].label}
      </span>
    </label>
  );
}
