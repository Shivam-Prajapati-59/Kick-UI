"use client";
import { ArrowDown } from "lucide-react";
import { motion, MotionConfig } from "motion/react";
import { useRef, useState } from "react";
import ScrollCard, {
  type ScrollCardFeature,
} from "@registry/new-york/components/scroll-card/scroll-card";

// Preview-only data.
const FEATURES: ScrollCardFeature[] = [
  {
    title: "Secure Wallet Infrastructure",
    description: "Embedded wallets with MPC-based key management and recovery.",
    image: "/assets/dummy/Card1.webp",
  },
  {
    title: "Passwordless Authentication",
    description: "Sign in with email or social accounts in just one click.",
    image: "/assets/dummy/Card2.webp",
  },
  {
    title: "Developer-Friendly APIs",
    description:
      "Simple SDKs for wallet creation, signing, and user onboarding.",
    image: "/assets/dummy/Card3.webp",
  },
  {
    title: "Enterprise-Grade Security",
    description:
      "Policy-based access controls with secure distributed custody.",
    image: "/assets/dummy/Card4.webp",
  },
];

export default function ScrollCardDemo() {
  const scrollContainer = useRef<HTMLDivElement>(null);

  const [atTop, setAtTop] = useState(true);

  return (
    <MotionConfig reducedMotion="user">
      <div className="flex w-full flex-col items-center">
        <div
          ref={scrollContainer}
          onScroll={(event) => setAtTop(event.currentTarget.scrollTop < 24)}
          className="scrollbar-hide relative h-[30rem] w-full overflow-y-auto"
        >
          <ScrollCard
            features={FEATURES}
            scrollContainer={scrollContainer}
            scrollHeight="500%"
            className="[--scroll-card-viewport-height:30rem]"
          />
        </div>
        {/* Preview only: this box scrolls on its own, which is easy to miss. */}
        <motion.p
          initial={false}
          animate={{ opacity: atTop ? 1 : 0, y: atTop ? 0 : 6 }}
          transition={{ duration: 0.2, ease: [0.23, 1, 0.32, 1] }}
          className="bg-muted text-muted-foreground pointer-events-none flex h-8 items-center gap-1.5 rounded-full px-3.5 text-[13px] font-medium"
        >
          Scroll or pick a title
          <ArrowDown aria-hidden className="size-3.5" />
        </motion.p>
      </div>
    </MotionConfig>
  );
}
