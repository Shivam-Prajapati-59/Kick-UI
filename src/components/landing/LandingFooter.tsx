import { Heart } from "lucide-react";
import Link from "next/link";
import { SITE_CONFIG } from "@/lib/site-config";
import FooterWordmark from "@/components/svgs/brand/FooterWordmark";
import { KickMark } from "@/components/svgs/brand/KickMark";

const footerLinks = [
  {
    title: "Resources",
    links: [
      { label: "Home", href: "/" },
      { label: "Components", href: "/components" },
      { label: "Playground", href: "/playground" },
    ],
  },
  {
    title: "Socials",
    links: [
      { label: "GitHub", href: SITE_CONFIG.github },
      { label: "X / Twitter", href: SITE_CONFIG.twitter },
      { label: "LinkedIn", href: SITE_CONFIG.linkedin },
      { label: "Contribute", href: SITE_CONFIG.github },
    ],
  },
];

const LandingFooter = () => {
  return (
    <footer className="border-border/60 bg-background border-t">
      <div className="mx-auto max-w-7xl px-6 pt-16 sm:px-8">
        <div className="flex flex-col gap-12 lg:flex-row lg:items-start lg:justify-between">
          {/* Brand Section */}
          <div className="max-w-sm">
            <Link
              href="/"
              aria-label="Kick UI home"
              className="group/logo flex w-fit items-baseline text-2xl font-bold tracking-tight"
            >
              <KickMark className="mr-px h-[1.15em] w-auto translate-y-[0.1em] self-baseline" />
              {/* Keeps the footer's heading order: column titles are h3. */}
              {/* The mark is the visible "K"; the heading still reads in full. */}
              <h2 aria-label="Kick UI">ick UI</h2>
            </Link>

            <p className="text-muted-foreground mt-4 max-w-sm text-sm leading-6">
              Animated React components for Web3 apps. MIT licensed and
              installed as source through the shadcn CLI.
            </p>
          </div>

          {/* Footer Links */}
          <div className="grid grid-cols-1 gap-12 sm:grid-cols-2 sm:gap-20">
            {footerLinks.map((section) => (
              <div key={section.title}>
                <h3 className="text-foreground/80 text-md mb-4 font-bold tracking-[0.18em]">
                  {section.title}
                </h3>

                <ul className="space-y-3">
                  {section.links.map((link) => (
                    <li key={link.label}>
                      <Link
                        href={link.href}
                        target={
                          link.href.startsWith("http") ? "_blank" : undefined
                        }
                        rel={
                          link.href.startsWith("http")
                            ? "noreferrer"
                            : undefined
                        }
                        className="text-muted-foreground hover:text-foreground text-sm transition"
                      >
                        {link.label}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>

        {/* Bottom Section */}
        <div className="border-border/60 text-muted-foreground mt-12 flex flex-col items-center justify-between gap-4 border-t pt-6 text-center text-sm md:flex-row md:text-left">
          <div className="flex items-center gap-1">
            <span>Created with</span>
            <Heart size={16} className="fill-red-500 text-red-500" />
            <span>by Shivam Prajapati</span>
          </div>
          <p>
            © {new Date().getFullYear()} {SITE_CONFIG.name}. All rights
            reserved.
          </p>
        </div>
      </div>
      {/* Giant wordmark — full viewport bleed, outside the container */}
      <div
        aria-hidden="true"
        className="mt-8 overflow-hidden select-none lg:px-15"
      >
        <FooterWordmark className="text-foreground h-auto w-full" />
      </div>
    </footer>
  );
};

export default LandingFooter;
