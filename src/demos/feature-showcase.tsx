"use client";

import { FileText, MousePointer, ShieldCheck, Wallet } from "lucide-react";
import FeatureShowcase, {
  type FeatureShowcaseItem,
} from "@registry/new-york/components/feature-showcase/feature-showcase";

// Preview-only data.
const IMAGES: Record<number, string> = {
  1: "/assets/images/feature-showcase/iphone_authentication.webp",
  2: "/assets/images/feature-showcase/iphone_wallets.webp",
  3: "/assets/images/feature-showcase/iphone_policy.webp",
  4: "/assets/images/feature-showcase/iphone_sessions.webp",
};

const ITEMS: FeatureShowcaseItem[] = [
  {
    id: 1,
    title: "Authentication",
    description:
      "Onboard users faster with familiar login and authentication methods, like OAuth, passkeys (biometrics, PINs, etc), email, and more.",
    icon: <ShieldCheck strokeWidth={1.5} size={24} />,
    href: "#",
    cta: "Learn more",
    image: IMAGES[1],
    overlayImage: "/assets/images/feature-showcase/smile.webp",
  },
  {
    id: 2,
    title: "Wallets & Signing",
    description:
      "Manage crypto wallets, transactions, signatures, and wallet connections.",
    icon: <Wallet strokeWidth={1.5} size={24} />,
    href: "#",
    cta: "Learn more",
    image: IMAGES[2],
  },
  {
    id: 3,
    title: "Policy Engine",
    description:
      "Create and manage security policies, permissions, and access controls.",
    icon: <FileText strokeWidth={1.5} size={24} />,
    href: "#",
    cta: "Learn more",
    image: IMAGES[3],
  },
  {
    id: 4,
    title: "Sessions",
    description: "Monitor user sessions, devices, and authentication activity.",
    icon: <MousePointer strokeWidth={1.5} size={24} />,
    href: "#",
    cta: "Learn more",
    image: IMAGES[4],
  },
];

export default function FeatureShowcaseDemo() {
  return (
    <FeatureShowcase
      items={ITEMS}
      title={"Easily deploy, maintain,\nand connect wallets"}
      subtitle="Launch embedded wallets in under 7 minutes."
      activeColor="text-blue-600 dark:text-blue-400"
    />
  );
}
