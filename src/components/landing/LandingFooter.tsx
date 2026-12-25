import { Heart } from "lucide-react";
import Link from "next/link";
import { SITE_CONFIG } from "@/lib/site-config";
import FooterWordmark from "@/components/svgs/brand/FooterWordmark";
import { KickMark } from "@/components/svgs/brand/KickMark";

const footerLinks = [
  {
    title: "Resources",
    links: [
      { label: "Components", href: "/components" },
      { label: "Wallet Kit", href: "/wallet-kit" },
      { label: "Templates", href: "/templates" },
      { label: "Introduction", href: "/docs/introduction" },
      { label: "Installation", href: "/docs/cli" },
      { label: "AI agents", href: "/docs/mcp" },
      { label: "Changelog", href: "/changelog" },
    ],
  },
  {
    title: "Community",
    links: [
      { label: "GitHub", href: SITE_CONFIG.github },
      {
        label: "Contribute",
        href: `${SITE_CONFIG.github}/blob/main/CONTRIBUTING.md`,
      },
      { label: "X / Twitter", href: SITE_CONFIG.twitter },
      { label: "LinkedIn", href: SITE_CONFIG.linkedin },
    ],
  },
];

const linkClass =
  "hover:text-foreground focus-visible:outline-ring rounded-sm transition-colors duration-150 ease-out focus-visible:outline-2 focus-visible:outline-offset-2";

const LandingFooter = () => {
  return (
    <footer className="border-border/60 border-t pt-16 pb-6">
      <div className="flex flex-col gap-12 lg:flex-row lg:justify-between">
        <div className="max-w-sm">
          <Link
            href="/"
            aria-label="Kick UI home"
            className={`${linkClass} group/logo flex w-fit items-baseline text-2xl font-bold tracking-tight`}
          >
            <KickMark className="mr-px h-[1.15em] w-auto translate-y-[0.1em] self-baseline" />
            <span className="font-heading">ick UI</span>
          </Link>
          <p className="text-muted-foreground mt-4 text-[15px] leading-6 text-balance">
            Animated React components for Web3 apps. MIT licensed and installed
            as source through the shadcn CLI.
          </p>
        </div>

        <div className="grid grid-cols-2 gap-8 sm:gap-20">
          {footerLinks.map(({ title, links }) => (
            <div key={title}>
              <h2 className="mb-2.5 font-semibold tracking-tight">{title}</h2>
              <ul>
                {links.map(({ label, href }) => (
                  <li key={label}>
                    <Link
                      href={href}
                      {...(href.startsWith("http") && {
                        target: "_blank",
                        rel: "noreferrer",
                      })}
                      className={`${linkClass} text-muted-foreground inline-block py-1.5 text-[15px] leading-5 pointer-coarse:py-3`}
                    >
                      {label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </div>

      <div className="border-border/60 text-muted-foreground mt-12 mb-10 flex flex-col items-center justify-between gap-2 border-t pt-6 text-sm md:flex-row">
        <p className="flex items-center gap-1">
          Created with
          <Heart size={16} className="fill-red-500 text-red-500" />
          <span className="sr-only">love</span>
          by Shivam Prajapati
        </p>
        <p>
          © {new Date().getFullYear()} {SITE_CONFIG.name}.{" "}
          <a
            href={`${SITE_CONFIG.github}/blob/main/LICENSE`}
            target="_blank"
            rel="noreferrer"
            className={`${linkClass} underline underline-offset-4 pointer-coarse:inline-block pointer-coarse:py-3`}
          >
            MIT License
          </a>
        </p>
      </div>
      <FooterWordmark />
    </footer>
  );
};

export default LandingFooter;
