export interface NavItem {
  label: string;
  href: string;
}

import { SITE_CONFIG } from "@/lib/site-config";

export const navbarConfig = {
  navItems: [
    { label: "Components", href: "/components" },
    { label: "Wallet Kit", href: "/wallet-kit" },
    { label: "Templates", href: "/templates" },
  ] as NavItem[],
  mobileNavItems: [
    { label: "Components", href: "/components" },
    { label: "Wallet Kit", href: "/wallet-kit" },
    { label: "Templates", href: "/templates" },
  ] as NavItem[],
  links: {
    github: SITE_CONFIG.github,
    twitter: SITE_CONFIG.twitter,
  },
};
