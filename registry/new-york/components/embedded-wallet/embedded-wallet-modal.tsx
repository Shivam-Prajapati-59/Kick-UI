"use client";

import { useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Dialog } from "radix-ui";
import { EmbeddedWallet, type EmbeddedWalletProps } from "./embedded-wallet";

export type EmbeddedWalletModalProps = Omit<EmbeddedWalletProps, "onClose"> & {
  /** Element that opens the wallet, like a connected-account button. */
  trigger?: ReactNode;
  open?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
};

function useMedia(query: string) {
  return useSyncExternalStore(
    (onChange) => {
      const list = window.matchMedia(query);
      list.addEventListener("change", onChange);
      return () => list.removeEventListener("change", onChange);
    },
    () => window.matchMedia(query).matches,
    () => false,
  );
}

export function EmbeddedWalletModal({
  trigger,
  open: openProp,
  defaultOpen = false,
  onOpenChange,
  className,
  ...walletProps
}: EmbeddedWalletModalProps) {
  const [openState, setOpenState] = useState(defaultOpen);
  const open = openProp ?? openState;
  const contentRef = useRef<HTMLDivElement>(null);
  const desktop = useMedia("(min-width: 640px)");
  const reducedMotion = useMedia("(prefers-reduced-motion: reduce)");

  function isSending() {
    return !!contentRef.current?.querySelector("[data-sending]");
  }

  function setOpen(next: boolean) {
    if (openProp === undefined) setOpenState(next);
    onOpenChange?.(next);
  }

  // Phones get a sheet that rises from the bottom edge, within thumb reach;
  // larger screens get a centred dialog that settles in from a slight scale.
  const hidden = reducedMotion
    ? { opacity: 0 }
    : desktop
      ? { opacity: 0, scale: 0.96, y: 8 }
      : { opacity: 1, y: "calc(100% + 16px)" };

  return (
    <Dialog.Root open={open} onOpenChange={setOpen}>
      {trigger ? <Dialog.Trigger asChild>{trigger}</Dialog.Trigger> : null}
      <AnimatePresence>
        {open ? (
          <Dialog.Portal forceMount>
            <Dialog.Overlay asChild forceMount>
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0, transition: { duration: 0.18 } }}
                transition={{ duration: 0.24, ease: [0.23, 1, 0.32, 1] }}
                className="fixed inset-0 z-50 bg-black/40 dark:bg-black/60"
              />
            </Dialog.Overlay>
            <Dialog.Content
              asChild
              forceMount
              ref={contentRef}
              aria-describedby={undefined}
              // Opened on load in a background tab or frame, it waits for
              // the page to have focus instead of pulling the caret over.
              onOpenAutoFocus={(event) => {
                if (!document.hasFocus()) event.preventDefault();
              }}
              onEscapeKeyDown={(event) => {
                // Inside the wallet, Escape steps back a page first; the
                // wallet closes the modal itself once it is on home.
                if (
                  contentRef.current?.contains(document.activeElement) ||
                  isSending()
                )
                  event.preventDefault();
              }}
              // A send in flight keeps the wallet open so its result shows.
              onInteractOutside={(event) => {
                if (isSending()) event.preventDefault();
              }}
            >
              <motion.div
                initial={hidden}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{
                  ...hidden,
                  transition: reducedMotion
                    ? { duration: 0.12 }
                    : { type: "spring", bounce: 0, duration: 0.24 },
                }}
                transition={
                  reducedMotion
                    ? { duration: 0.18 }
                    : {
                        type: "spring",
                        bounce: 0,
                        duration: desktop ? 0.32 : 0.42,
                      }
                }
                className="fixed inset-x-2 bottom-2 z-50 mx-auto max-w-[400px] outline-none data-[state=closed]:pointer-events-none sm:inset-x-auto sm:top-[max(1rem,calc(50%-321px))] sm:bottom-auto sm:left-1/2 sm:w-[400px] sm:-translate-x-1/2"
              >
                <Dialog.Title className="sr-only">Wallet</Dialog.Title>
                <EmbeddedWallet
                  {...walletProps}
                  onClose={() => setOpen(false)}
                  className={className}
                />
              </motion.div>
            </Dialog.Content>
          </Dialog.Portal>
        ) : null}
      </AnimatePresence>
    </Dialog.Root>
  );
}
