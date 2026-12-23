import { KickButton } from "../custom/KickButton";
import { ShaderBackground } from "../ui/shader-background";
import Web3Hero from "./Web3HeroIllustration";
import Container from "../common/Container";
import IntroduceText from "../custom/IntroduceText";
import { heroConfig } from "@/config/landing/Hero";
import { Download } from "lucide-react";
import Link from "next/link";
import HeroTechStack from "./HeroTechStack";
import PauseWhenOffscreen from "./PauseWhenOffscreen";

const Hero = () => {
  const { badgeLabel, badgeText, badgeHref, title, description, cta } =
    heroConfig;

  return (
    <section className="relative isolate -mt-(--navbar-height) overflow-hidden">
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 mask-[linear-gradient(to_bottom,black_0%,black_74%,transparent_100%)] opacity-90 dark:opacity-80"
      >
        <ShaderBackground className="absolute inset-0 h-full w-full" />
        {/* Bottom fade only. The old left/right fade (10% each side) is what
            made the shader look like a box. */}
        <div
          className="absolute inset-0"
          style={{
            background:
              "linear-gradient(to bottom, transparent 0%, transparent 74%, var(--background) 100%)",
          }}
        />
      </div>

      <Container className="relative z-10 flex min-h-[min(calc(112svh-var(--navbar-height)),56rem)] flex-col justify-center pt-[calc(var(--navbar-height)+5rem)] pb-20 text-center lg:text-left">
        <div className="grid w-full items-center gap-12 lg:grid-cols-[1.4fr_1fr]">
          <div className="flex flex-col items-center gap-8 lg:items-start">
            {/* Intro Badge — centered on mobile, left on lg */}
            <div className="flex w-full justify-center lg:justify-start">
              <IntroduceText
                text={badgeText}
                badge={badgeLabel}
                href={badgeHref}
              />
            </div>

            {/* Hero Text */}
            <div className="max-w-3xl space-y-4">
              <h1 className="text-3xl leading-tight font-light md:text-5xl lg:text-4xl xl:text-5xl">
                <span className="block">{title.line1}</span>{" "}
                <span className="block font-medium md:whitespace-nowrap 2xl:text-[3.5rem]">
                  {title.line2}
                </span>
              </h1>
              <p className="text-muted-foreground text-base md:text-lg">
                {description}
              </p>
            </div>

            {/* CTAs */}
            <div className="flex flex-col gap-4 sm:flex-row">
              <KickButton asChild>
                <Link href={cta.primary.href}>{cta.primary.label}</Link>
              </KickButton>
              <KickButton variant="soft" bezel asChild>
                <Link href={cta.secondary.href}>
                  <Download className="size-4" />
                  {cta.secondary.label}
                </Link>
              </KickButton>
            </div>

            {/* Tech Stack & Animations */}
            <HeroTechStack />
          </div>
          {/* Isometric web3 illustration */}
          <PauseWhenOffscreen className="relative mx-auto w-full max-w-[680px]">
            <Web3Hero background={false} className="h-auto w-full" />
          </PauseWhenOffscreen>
        </div>
      </Container>
    </section>
  );
};

export default Hero;
