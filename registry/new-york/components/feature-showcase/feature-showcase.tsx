"use client";

import { ShieldCheck, Wallet, FileText, MousePointer } from "lucide-react";
import { useState, type ReactNode } from "react";
import Image from "next/image";
import {
  motion,
  AnimatePresence,
  MotionConfig,
  useReducedMotion,
} from "motion/react";
import { cn } from "@/lib/utils";

/* ------------------------------------------------------------------ */
/*  Types                                                              */
/* ------------------------------------------------------------------ */

export interface FeatureShowcaseItem {
  /** Unique numeric identifier for the item. */
  id: number;
  /** Title shown in the row and mockup alt text. */
  title: string;
  /** Description shown when the row is expanded. */
  description: string;
  /** A React node rendered as the row icon, e.g. `<ShieldCheck size={24} />`. */
  icon: ReactNode;
  /** Optional link for the CTA. Renders as an anchor when set. */
  href?: string;
  /** CTA text shown when the row is expanded. The CTA is hidden when omitted. */
  cta?: string;
  /** Path or URL to the main mockup image for this item. */
  image: string;
  /** Optional overlay image (e.g. a face-id badge) displayed on top of the mockup. */
  overlayImage?: string;
}

export interface FeatureShowcaseProps {
  /** Items to display. @default defaultFeatureItems (Authentication, Wallets, Policy, Sessions) */
  items?: FeatureShowcaseItem[];
  /** Main headline, supports "\n" for line breaks. @default "Easily deploy, maintain,\nand connect wallets\nacross your product stack" */
  title?: string;
  /** Sub-headline under the title. @default "Launch embedded wallets in under 7 minutes." */
  subtitle?: string;
  /** The initially active item id. @default items[0].id */
  defaultActiveId?: number;
  /** Tailwind color class for the active accent. @default "text-blue-600" */
  activeColor?: string;
  /** Extra classes merged onto the root element. */
  className?: string;
}

/* ------------------------------------------------------------------ */
/*  Default data                                                       */
/* ------------------------------------------------------------------ */

// Relative paths resolve against the deployed domain automatically and need
// no remotePatterns entry, so they survive a domain change untouched.
const defaultImages: Record<number, string> = {
  1: "/assets/images/feature-showcase/iphone_authentication.webp",
  2: "/assets/images/feature-showcase/iphone_wallets.webp",
  3: "/assets/images/feature-showcase/iphone_policy.webp",
  4: "/assets/images/feature-showcase/iphone_sessions.webp",
};

export const defaultFeatureItems: FeatureShowcaseItem[] = [
  {
    id: 1,
    title: "Authentication",
    description:
      "Onboard users faster with familiar login and authentication methods, like OAuth, passkeys (biometrics, PINs, etc), email, and more.",
    icon: <ShieldCheck strokeWidth={1.5} size={24} />,
    href: "/authentication",
    cta: "Learn more",
    image: defaultImages[1],
    overlayImage: "/assets/images/feature-showcase/smile.webp",
  },
  {
    id: 2,
    title: "Wallets & Signing",
    description:
      "Manage crypto wallets, transactions, signatures, and wallet connections.",
    icon: <Wallet strokeWidth={1.5} size={24} />,
    href: "/wallets",
    cta: "Learn more",
    image: defaultImages[2],
  },
  {
    id: 3,
    title: "Policy Engine",
    description:
      "Create and manage security policies, permissions, and access controls.",
    icon: <FileText strokeWidth={1.5} size={24} />,
    href: "/policy-engine",
    cta: "Learn more",
    image: defaultImages[3],
  },
  {
    id: 4,
    title: "Sessions",
    description: "Monitor user sessions, devices, and authentication activity.",
    icon: <MousePointer strokeWidth={1.5} size={24} />,
    href: "/sessions",
    cta: "Learn more",
    image: defaultImages[4],
  },
];

/* ------------------------------------------------------------------ */
/*  Component                                                          */
/* ------------------------------------------------------------------ */

const FeatureShowcase = ({
  items = defaultFeatureItems,
  title = "Easily deploy, maintain,\nand connect wallets\nacross your product stack",
  subtitle = "Launch embedded wallets in under 7 minutes.",
  defaultActiveId,
  activeColor = "text-blue-600",
  className,
}: FeatureShowcaseProps) => {
  const [activeId, setActiveId] = useState(
    defaultActiveId ?? (items.length > 0 ? items[0].id : 1),
  );
  const prefersReducedMotion = useReducedMotion();

  // Falls back to the first item when activeId is missing from items.
  const activeItem = items.find((item) => item.id === activeId) ?? items[0];
  const activeKey = activeItem?.id;

  return (
    <MotionConfig reducedMotion="user">
      <div
        className={cn(
          "relative flex w-full flex-col gap-6 lg:flex-row lg:gap-8",
          className,
        )}
      >
        {/* â”€â”€â”€ Left: Content â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€ */}
        <div className="z-10 flex w-full flex-col justify-start py-2 lg:w-1/2 lg:py-4">
          <div className="mb-8 max-w-xl lg:mb-10">
            <h2 className="text-[28px] leading-[1.1] font-medium tracking-tight whitespace-pre-line sm:text-[36px] lg:text-[42px] xl:text-[48px]">
              {title}
            </h2>
            {subtitle && (
              <p className="text-muted-foreground mt-3 text-[15px] sm:text-[16px] lg:mt-4 lg:text-[18px]">
                {subtitle}
              </p>
            )}
          </div>
          <div className="flex flex-col gap-2">
            {items.map((item) => {
              const isActive = item.id === activeKey;
              return (
                <div
                  key={item.id}
                  className={cn(
                    "flex flex-col rounded-lg transition-colors",
                    isActive && "bg-card shadow-sm",
                  )}
                >
                  <button
                    type="button"
                    onClick={() => setActiveId(item.id)}
                    aria-expanded={isActive}
                    className={cn(
                      "group focus-visible:ring-ring focus-visible:ring-offset-background flex items-start gap-4 rounded-lg p-5 text-left transition-colors outline-none focus-visible:ring-2 focus-visible:ring-offset-2 lg:gap-5 lg:p-6 xl:p-8",
                      isActive
                        ? "text-foreground"
                        : "text-muted-foreground hover:text-foreground bg-transparent",
                    )}
                  >
                    <div
                      className={cn(
                        "mt-0.5 shrink-0 transition-colors",
                        isActive
                          ? activeColor
                          : "text-muted-foreground group-hover:text-foreground",
                      )}
                    >
                      {item.icon}
                    </div>
                    <div className="flex min-w-0 flex-col items-start justify-start">
                      <h3 className="text-[17px] leading-snug font-medium lg:text-[20px] xl:text-[22px]">
                        {item.title}
                      </h3>
                      <AnimatePresence initial={false}>
                        {isActive && (
                          <motion.div
                            initial={{ height: 0, opacity: 0, marginTop: 0 }}
                            animate={{
                              height: "auto",
                              opacity: 1,
                              marginTop: 6,
                            }}
                            exit={{ height: 0, opacity: 0, marginTop: 0 }}
                            transition={
                              prefersReducedMotion
                                ? {
                                    height: { duration: 0 },
                                    marginTop: { duration: 0 },
                                    opacity: { duration: 0.2 },
                                  }
                                : { duration: 0.3, ease: "easeInOut" }
                            }
                            className="overflow-hidden"
                          >
                            <p className="text-muted-foreground mt-1 text-[14px] leading-relaxed lg:text-[15px] xl:text-[16px]">
                              {item.description}
                            </p>
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </div>
                  </button>

                  {/* Keep the CTA inside the card but outside the row button so
                    an href can render as a valid, independently clickable link. */}
                  <AnimatePresence initial={false}>
                    {isActive && item.cta && (
                      <motion.div
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: "auto", opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        transition={
                          prefersReducedMotion
                            ? {
                                height: { duration: 0 },
                                opacity: { duration: 0.2 },
                              }
                            : { duration: 0.25, ease: "easeInOut" }
                        }
                        className="overflow-hidden"
                      >
                        {item.href ? (
                          <a
                            href={item.href}
                            className={cn(
                              "-mt-0 ml-[60px] block w-fit pb-3 text-[14px] font-medium underline-offset-4 hover:underline lg:ml-[68px] lg:text-[15px] xl:ml-[76px]",
                              activeColor,
                            )}
                          >
                            {item.cta}
                          </a>
                        ) : (
                          <span
                            className={cn(
                              "-mt-1 ml-[60px] block w-fit pb-3 text-[14px] font-medium lg:ml-[68px] lg:text-[15px] xl:ml-[76px]",
                              activeColor,
                            )}
                          >
                            {item.cta}
                          </span>
                        )}
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              );
            })}
          </div>
        </div>

        {/* â”€â”€â”€ Right: Phone mockup â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€ */}
        <div className="relative hidden h-[400px] w-full overflow-hidden sm:block sm:h-[500px] md:h-[600px] lg:h-[700px] lg:w-1/2 xl:h-[800px]">
          <AnimatePresence mode="wait">
            <motion.div
              key={activeKey}
              initial={{ opacity: 0, y: 30 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -30 }}
              transition={{ duration: 0.35, ease: [0.25, 0.46, 0.45, 0.94] }}
              className="absolute top-8 flex h-full w-full justify-end sm:top-10 lg:top-16 xl:top-20"
            >
              <div className="relative h-full w-auto max-w-[85%] md:max-w-[80%] lg:max-w-[85%]">
                {activeItem && (
                  <Image
                    src={activeItem.image}
                    alt={activeItem.title}
                    priority
                    width={450}
                    height={900}
                    // Unoptimized: defaults may point at a hosted URL, and
                    // unoptimized rendering spares consumers from having to
                    // configure images.remotePatterns for it.
                    unoptimized
                    className="h-full w-full object-contain object-top drop-shadow-2xl"
                  />
                )}
                {activeItem?.overlayImage && (
                  <motion.div
                    initial={{ scale: 0.8, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    transition={{
                      delay: 0.2,
                      type: "spring",
                      stiffness: 200,
                      damping: 28,
                    }}
                    className="absolute top-[10%] left-1/2 z-20 w-[22%] -translate-x-1/2 md:w-[25%]"
                  >
                    <Image
                      src={activeItem.overlayImage}
                      alt=""
                      width={100}
                      height={100}
                      className="h-auto w-full rounded-3xl drop-shadow-2xl md:rounded-4xl"
                      unoptimized
                    />
                  </motion.div>
                )}
              </div>
            </motion.div>
          </AnimatePresence>

          {/* Bottom gradient â€” feathered shadow */}
          <div className="from-background via-background/80 pointer-events-none absolute right-0 bottom-0 left-0 z-10 h-32 bg-linear-to-t to-transparent md:h-40 lg:h-48" />
        </div>
      </div>
    </MotionConfig>
  );
};

export { FeatureShowcase };
export default FeatureShowcase;
