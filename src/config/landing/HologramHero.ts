import Motion from "@/components/svgs/libraries/Motion";
import ReactIcon from "@/components/svgs/frameworks/React";
import TailwindCss from "@/components/svgs/libraries/TailwindCss";
import { componentIndex } from "@/generated/component-index";
import { getTemplateDocs } from "@/lib/component-docs";

// Counts come from the generated index and the template docs, never typed by hand.
const componentCount = componentIndex.length - 1;

export const hologramHeroConfig = {
  title: {
    line1: "Animated Web3 UI",
    line2: "you can copy, own, and ship.",
  },
  description:
    "React components for wallets, trading, vaults and swaps. One command, and the code is yours.",
  cta: {
    primary: {
      label: "Browse components",
      href: "/components",
    },
    secondary: {
      label: "Install with CLI",
      href: "/docs/cli",
    },
  },
  // Versions follow package.json.
  techStack: [
    { name: "React", icon: ReactIcon, version: "v19.2" },
    { name: "Tailwind CSS", icon: TailwindCss, version: "v4" },
    { name: "Motion", icon: Motion, version: "v12.43" },
  ],
  stats: [
    { value: `${componentCount}+`, label: "Components" },
    { value: `${getTemplateDocs().length}`, label: "Templates" },
    { value: "Free &", label: "Open source" },
  ],
} as const;
