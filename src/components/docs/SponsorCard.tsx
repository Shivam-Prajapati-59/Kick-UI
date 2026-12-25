import { Plus } from "lucide-react";
import { SITE_CONFIG } from "@/lib/site-config";

/** Sponsor slot in the guide rail. Tailwind's hover variant only applies on hover-capable pointers. */
export function SponsorCard() {
  return (
    <section className="border-border bg-card rounded-[calc(var(--kick-radius)+6px)] border p-1.5">
      <h2 className="px-2.5 py-2 text-[13px] font-semibold">Sponsors</h2>
      <a
        href={SITE_CONFIG.sponsor}
        target="_blank"
        rel="noreferrer"
        className="group border-border hover:border-foreground/25 hover:bg-muted/50 focus-visible:ring-ring flex flex-col items-center justify-center gap-2 rounded-(--kick-radius) border border-dashed px-4 py-5 text-center transition-[border-color,background-color,scale] duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] outline-none focus-visible:ring-2 active:scale-[0.98] motion-reduce:transition-colors motion-reduce:active:scale-100"
      >
        <span className="border-foreground/25 text-muted-foreground flex size-8 shrink-0 items-center justify-center rounded-full border border-dashed">
          <Plus
            aria-hidden="true"
            className="size-4 transition-transform duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] group-hover:rotate-90 motion-reduce:transition-none"
          />
        </span>
        <span className="text-foreground text-[15px] font-medium">
          Become a sponsor
        </span>
        <span className="text-muted-foreground text-[13px]">
          Your logo could be here
        </span>
      </a>
    </section>
  );
}
