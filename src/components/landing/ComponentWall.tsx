import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { componentIndex } from "@/generated/component-index";
import { KickButton } from "../custom/KickButton";
import ComponentWallStage from "./ComponentWallStage";

const TITLES = Object.fromEntries(
  componentIndex.map(({ slug, title }) => [slug, title]),
);

export default function ComponentWall() {
  return (
    <section className="overflow-x-clip pt-6 pb-16 sm:pt-8">
      <h2 className="from-foreground/25 via-foreground to-foreground/25 mx-auto w-fit bg-linear-to-r bg-clip-text px-5 pb-[0.15em] text-center text-[min(8.6vw,9svh)] leading-none font-medium tracking-tighter text-transparent lg:text-[min(5.375rem,9svh)]">
        Featured components
      </h2>
      {/* As wide as the footer below it. */}
      <div className="lg:mx-auto lg:w-full lg:max-w-[1720px] lg:px-6">
        <ComponentWallStage titles={TITLES} />
      </div>
      <div className="flex justify-center px-5">
        <KickButton asChild size="lg">
          <Link href="/components">
            View all components
            <ArrowUpRight />
          </Link>
        </KickButton>
      </div>
    </section>
  );
}
