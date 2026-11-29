"use client";

import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useReducer,
  type Dispatch,
  type ReactNode,
  type SetStateAction,
} from "react";
import dynamic from "next/dynamic";

// The dialog (Radix, icons, the component index) is a separate chunk; nothing
// is downloaded or built until the menu is first opened.
const CommandMenuDialog = dynamic(
  () => import("./CommandMenuDialog").then((mod) => mod.CommandMenuDialog),
  { ssr: false },
);

/* ------------------------------------------------------------------ */
/*  Open state                                                          */
/* ------------------------------------------------------------------ */

interface CommandMenuContextValue {
  open: boolean;
  /** True once the menu has been opened at least once. */
  hasOpened: boolean;
  setOpen: Dispatch<SetStateAction<boolean>>;
}

const CommandMenuContext = createContext<CommandMenuContextValue | null>(null);

type MenuState = { open: boolean; hasOpened: boolean };

// One reducer, so every value or updater is applied to the state before it
// (two quick toggles never read a stale `open`) and the first open latches.
function menuReducer(
  state: MenuState,
  action: SetStateAction<boolean>,
): MenuState {
  const open = typeof action === "function" ? action(state.open) : action;
  if (open === state.open) return state;
  return { open, hasOpened: state.hasOpened || open };
}

export function CommandMenuProvider({ children }: { children: ReactNode }) {
  const [{ open, hasOpened }, setOpen] = useReducer(menuReducer, {
    open: false,
    hasOpened: false,
  });

  const value = useMemo(
    () => ({ open, hasOpened, setOpen }),
    [hasOpened, open, setOpen],
  );
  return (
    <CommandMenuContext.Provider value={value}>
      {children}
    </CommandMenuContext.Provider>
  );
}

export function useCommandMenu(): CommandMenuContextValue {
  const context = useContext(CommandMenuContext);
  if (!context) {
    throw new Error(
      "useCommandMenu must be used within <CommandMenuProvider>.",
    );
  }
  return context;
}

/* ------------------------------------------------------------------ */
/*  Menu                                                                */
/* ------------------------------------------------------------------ */

export function CommandMenu() {
  const { open, hasOpened, setOpen } = useCommandMenu();

  // The shortcut must work before the dialog chunk exists, so it lives in
  // this always-mounted shell. Ignore text entry when closed, but allow the
  // shortcut to close the menu while its search input is focused.
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (
        !(event.metaKey || event.ctrlKey) ||
        event.key.toLowerCase() !== "k"
      ) {
        return;
      }

      const target = event.target as HTMLElement | null;
      if (
        !open &&
        !!target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable)
      ) {
        return;
      }
      event.preventDefault();
      setOpen((previous) => !previous);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, setOpen]);

  // Nothing is rendered (and no chunk requested) until the first open, then
  // the dialog stays mounted so its entries are built only once.
  if (!hasOpened) return null;
  return <CommandMenuDialog open={open} setOpen={setOpen} />;
}
