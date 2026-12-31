import { ArrowRight, Download } from "lucide-react";
import Link from "next/link";
import Container from "@/components/common/Container";
import { KickButton } from "@/components/custom/KickButton";
import { hologramHeroConfig } from "@/config/landing/HologramHero";
import HologramStage from "./HologramStage";
import { Comets } from "./Comets";
import sky from "./comets.module.css";

export default function HologramHero() {
  const { title, description, cta, techStack, stats } = hologramHeroConfig;

  return (
    <section className="bg-background relative isolate -mt-(--navbar-height) overflow-x-clip">
      {/* Video posters load at low priority, and this one is the largest paint. */}
      <link
        rel="preload"
        as="image"
        href="/hero/film-poster.db15cd4b.webp"
        fetchPriority="high"
      />
      <Comets />
      {/* Without the !, Container's own entrance animation stays on. */}
      <Container className="relative animate-none! pt-[calc(var(--navbar-height)+1.25rem)] pb-12 md:pt-[calc(var(--navbar-height)+2rem)] md:pb-16 lg:pb-10 lg:[@media(max-height:760px)]:pt-[calc(var(--navbar-height)+1rem)]">
        {/* @container makes the tablet text scale with the stage in cqi. */}
        <div className="@container grid grid-cols-1 gap-8 lg:grid-cols-[minmax(0,19fr)_minmax(0,31fr)] lg:grid-rows-[1fr_auto] lg:gap-x-12 lg:gap-y-6">
          <div className="relative flex flex-col items-start gap-5 md:self-start md:max-lg:pointer-events-none md:max-lg:z-10 md:max-lg:col-start-1 md:max-lg:row-start-1 md:max-lg:gap-[2cqi] md:max-lg:pt-[1.5cqi] lg:gap-4 lg:pt-[min(13cqi,calc((100svh-6rem)*0.26))]">
            {/* Both lines end at the same edge at every size: one font size in cqi,
                the second line as a fraction of it. On desktop they are wider
                than this column, so they start below the board's lime wire. */}
            <h1
              className={`${sky.clear} font-heading text-[min(10.8cqi,3.75rem)] leading-[1.05] tracking-[-0.03em] whitespace-nowrap md:text-[8.6cqi] lg:text-[4.7cqi]`}
            >
              <span className="block font-medium">{title.line1}</span>{" "}
              <span className="text-muted-foreground mt-[0.12em] block text-[0.692em] leading-[1.2]">
                {title.line2}
              </span>
            </h1>

            <p
              className={`${sky.clear} text-muted-foreground max-w-[26.5em] text-base leading-relaxed max-md:text-[15px] max-md:text-balance md:max-lg:text-[max(1rem,2.4cqi)] md:max-lg:leading-[1.45] lg:w-[26.5em] lg:text-[clamp(1rem,1.12cqi,1.125rem)]`}
            >
              {description}
            </p>

            {/* pointer-events-auto: on tablet the text lies over the scene and
                lets clicks through, but the buttons must still take them. */}
            <div className="pointer-events-auto mt-2 grid w-full gap-3 min-[360px]:grid-cols-2 md:flex md:w-auto md:max-lg:mt-[1.6cqi] lg:mt-3">
              <KickButton
                size="lg"
                asChild
                className="group/cta max-lg:h-11 max-md:px-3 md:px-5"
              >
                <Link href={cta.primary.href}>
                  {cta.primary.label}
                  {/* No room for it beside the label on phones. */}
                  <ArrowRight
                    aria-hidden="true"
                    className="transition-transform duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] motion-safe:group-hover/cta:translate-x-0.5 max-md:hidden"
                  />
                </Link>
              </KickButton>
              <KickButton
                variant="soft"
                size="lg"
                asChild
                className="max-lg:h-11 max-md:px-3 md:px-5"
              >
                <Link href={cta.secondary.href}>
                  <Download aria-hidden="true" />
                  {cta.secondary.label}
                </Link>
              </KickButton>
            </div>

            {/* Always one line: the smallest phones drop the versions. On tablet it
                must end before the screen. */}
            <ul
              className={`${sky.clear} text-muted-foreground flex items-center gap-x-1.5 text-[13px] whitespace-nowrap md:max-lg:mt-[0.6cqi] md:max-lg:text-[max(13px,1.75cqi)] lg:mt-3 xl:gap-x-3 xl:text-sm`}
            >
              {techStack.map(({ name, version, icon: Icon }) => (
                <li
                  key={name}
                  className="before:bg-muted-foreground/50 flex items-center gap-1 before:mr-0.5 before:size-1 before:rounded-full first:before:hidden xl:gap-2 xl:before:mr-1"
                >
                  <Icon className="size-4! shrink-0 xl:size-5!" />
                  <span className="font-medium">{name}</span>
                  <span className="max-[379px]:hidden">{version}</span>
                </li>
              ))}
            </ul>
          </div>

          {/* Phone: break out of the Container padding to full width.
              The padding is px-4, then sm:px-6, so cancel both. */}
          <div className="-mx-4 sm:-mx-6 md:mx-0 md:max-lg:col-start-1 md:max-lg:row-start-1 lg:col-start-2 lg:row-span-2 lg:row-start-1">
            <div className="mx-auto w-full max-w-[440px] md:max-w-none lg:max-w-[min(100%,calc((100svh_-_6rem)*960/790))]">
              <HologramStage className="w-full" />
            </div>
          </div>

          <dl
            className={`${sky.clear} divide-border mt-3 grid grid-cols-3 divide-x md:mt-0 lg:col-start-1 lg:row-start-2 lg:mb-4 lg:flex xl:mb-[min(5vw,6rem)]`}
          >
            {stats.map((stat) => (
              <div
                key={stat.label}
                className="flex flex-col-reverse justify-end gap-2 px-3 first:pl-0 last:pr-0 min-[360px]:px-4 md:px-8 lg:px-[3cqi]"
              >
                <dt className="text-muted-foreground text-sm leading-tight whitespace-nowrap max-[359px]:text-[13px] md:text-base lg:text-sm xl:text-base">
                  {stat.label}
                </dt>
                <dd className="font-heading text-[clamp(1.75rem,8.6vw,2.25rem)] leading-none font-medium tracking-[-0.03em] whitespace-nowrap tabular-nums md:text-5xl lg:text-[clamp(1.75rem,2.6vw,2.75rem)]">
                  {stat.value}
                </dd>
              </div>
            ))}
          </dl>
        </div>
      </Container>
    </section>
  );
}
