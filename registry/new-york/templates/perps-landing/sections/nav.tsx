"use client";

import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { Menu, X, ChevronDown } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { brand, hero, navMenus, type NavMenu } from "../data";
import { IsoScene, type IsoBoxSpec } from "../iso";
import { BrandMark, Button } from "../primitives";

function Wordmark() {
  return (
    <a
      href="#top"
      className="focus-visible:ring-ring flex items-center gap-2.5 rounded-full outline-none focus-visible:ring-2"
    >
      <span className="border-border bg-card grid size-8 place-items-center rounded-md border">
        <BrandMark className="text-foreground h-4 w-4" />
      </span>
      <span className="text-[15px] font-semibold tracking-tight">
        {brand.name}
      </span>
    </a>
  );
}

function IsoCubeGlyph() {
  return (
    <svg
      viewBox="0 0 12 12"
      aria-hidden="true"
      className="size-3 shrink-0"
      fill="none"
    >
      <polygon
        points="6,1 11,3.5 6,6 1,3.5"
        fill="var(--halyard-accent)"
        stroke="var(--foreground)"
        strokeWidth="0.8"
        strokeLinejoin="round"
      />
      <polygon
        points="1,3.5 6,6 6,11 1,8.5"
        fill="transparent"
        stroke="var(--foreground)"
        strokeWidth="0.8"
        strokeLinejoin="round"
      />
      <polygon
        points="6,6 11,3.5 11,8.5 6,11"
        fill="transparent"
        stroke="var(--foreground)"
        strokeWidth="0.8"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function NavIcon({ name, className }: { name: string; className?: string }) {
  const c = className ?? "size-4";
  return (
    <svg
      viewBox="0 0 16 16"
      aria-hidden="true"
      className={c}
      fill="none"
      stroke="currentColor"
      strokeWidth="1.2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {name === "chart" ? (
        <polyline points="2,12 6,7 9,9 14,4" />
      ) : name === "list" ? (
        <>
          <line x1="3" y1="4" x2="13" y2="4" />
          <line x1="3" y1="8" x2="13" y2="8" />
          <line x1="3" y1="12" x2="13" y2="12" />
        </>
      ) : name === "tag" ? (
        <path d="M3 8.5 2 7.5V3h4.5l7 7-5 5-5.5-6.5Z M5 5.5h.01" />
      ) : name === "flow" ? (
        <path d="M2 8h12 M9 4l5 4-5 4" />
      ) : name === "droplet" ? (
        <path d="M8 2c-3 4-5 6-5 8a5 5 0 0 0 10 0c0-2-2-4-5-8Z" />
      ) : name === "scale" ? (
        <>
          <line x1="8" y1="3" x2="8" y2="13" />
          <line x1="3" y1="6" x2="13" y2="6" />
          <path d="M4 6 2 10h4Z M12 6 10 10h4Z" />
        </>
      ) : name === "shield" ? (
        <path d="M8 2l5 2v4c0 3-2 5-5 6-3-1-5-3-5-6V4l5-2Z" />
      ) : name === "bar" ? (
        <>
          <line x1="3" y1="13" x2="3" y2="8" />
          <line x1="7" y1="13" x2="7" y2="5" />
          <line x1="11" y1="13" x2="11" y2="9" />
          <line x1="15" y1="13" x2="15" y2="3" />
        </>
      ) : name === "users" ? (
        <>
          <circle cx="8" cy="5.5" r="2.5" />
          <path d="M3 14c0-3 2.2-5 5-5s5 2 5 5" />
        </>
      ) : name === "book" ? (
        <>
          <path d="M3 3h5v10H3Z" />
          <path d="M8 3h5v10H8" />
          <line x1="8" y1="3" x2="8" y2="13" />
        </>
      ) : name === "pen" ? (
        <path d="M12 2l2 2-8 8-3 1 1-3 8-8Z" />
      ) : name === "question" ? (
        <>
          <circle cx="8" cy="8" r="6" />
          <text
            x="8"
            y="11"
            textAnchor="middle"
            fontSize="8"
            fill="currentColor"
            stroke="none"
          >
            ?
          </text>
        </>
      ) : name === "pulse" ? (
        <polyline points="2,8 5,8 7,4 9,12 11,8 14,8" />
      ) : null}
    </svg>
  );
}

const menuArt: Record<string, IsoBoxSpec[]> = {
  Trade: [
    { x: 0, y: 0, z: 0, w: 1, d: 1, h: 1, tone: "accent" },
    { x: 1, y: 0, z: 0, w: 1, d: 1, h: 2, tone: "paper" },
    { x: 0, y: 1, z: 0, w: 1, d: 1, h: 1, tone: "paper" },
    { x: 1, y: 1, z: 0, w: 1, d: 1, h: 3, tone: "paper" },
  ],
  Earn: [
    { x: 0, y: 0, z: 0, w: 2, d: 2, h: 1, tone: "accent" },
    { x: 0, y: 0, z: 1, w: 2, d: 2, h: 1, tone: "paper" },
    { x: 0.5, y: 0.5, z: 2, w: 1, d: 1, h: 2, tone: "paper" },
  ],
  Resources: [
    { x: 0, y: 0, z: 0, w: 1, d: 1, h: 1, tone: "paper" },
    { x: 1, y: 0, z: 0, w: 1, d: 1, h: 2, tone: "accent" },
    { x: 0, y: 1, z: 0, w: 2, d: 1, h: 1, tone: "paper" },
  ],
};

export function Nav() {
  const [open, setOpen] = useState(false);
  const [activeMenu, setActiveMenu] = useState<string | null>(null);
  const [panelLeft, setPanelLeft] = useState(0);
  // The panel slides between triggers, but opens in place.
  const [slide, setSlide] = useState(false);
  const [caretLeft, setCaretLeft] = useState(0);
  const [mobileOpen, setMobileOpen] = useState<string | null>(null);

  const headerRef = useRef<HTMLElement | null>(null);
  const mobileToggleRef = useRef<HTMLButtonElement | null>(null);
  const panelRef = useRef<HTMLDivElement | null>(null);
  const triggerRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const closeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  // Set while Escape hands focus back to a trigger, so that focus does not
  // reopen the panel it just closed.
  const skipFocusOpen = useRef(false);

  const cancelClose = () => {
    if (closeTimer.current) {
      clearTimeout(closeTimer.current);
      closeTimer.current = null;
    }
  };

  const scheduleClose = () => {
    cancelClose();
    closeTimer.current = setTimeout(() => {
      // Keyboard focus inside the header keeps its menu open.
      if (headerRef.current?.contains(document.activeElement)) return;
      setActiveMenu(null);
    }, 120);
  };

  const openMenu = (label: string) => {
    cancelClose();
    setSlide(activeMenu !== null);
    setActiveMenu(label);
  };

  const toggleMenu = (label: string) => {
    if (activeMenu === label) setActiveMenu(null);
    else openMenu(label);
  };

  const activeMenuObj: NavMenu | undefined = navMenus.find(
    (m) => m.label === activeMenu,
  );

  const recomputePanel = useCallback(() => {
    if (
      !activeMenu ||
      !triggerRefs.current[activeMenu] ||
      !headerRef.current ||
      !panelRef.current
    ) {
      return;
    }
    const headerRect = headerRef.current.getBoundingClientRect();
    const triggerRect =
      triggerRefs.current[activeMenu]!.getBoundingClientRect();
    const pw = panelRef.current.offsetWidth;
    const triggerCenter =
      triggerRect.left - headerRect.left + triggerRect.width / 2;
    let left = triggerCenter - pw / 2;
    const minLeft = 12;
    const maxLeft = headerRect.width - pw - 12 - 6;
    if (left < minLeft) left = minLeft;
    if (left > maxLeft) left = maxLeft;
    setPanelLeft(left);
    setCaretLeft(triggerCenter - left - 5);
  }, [activeMenu]);

  useLayoutEffect(() => {
    recomputePanel();
  }, [activeMenu, recomputePanel]);

  // Below the desktop breakpoint the panel has no trigger row, so close it;
  // above it, keep the panel centred on its trigger.
  useEffect(() => {
    if (!activeMenu) return;
    const desktop = window.matchMedia("(min-width: 810px)");
    const onResize = () => {
      if (desktop.matches) recomputePanel();
      else setActiveMenu(null);
    };
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, [activeMenu, recomputePanel]);

  // ArrowDown on a trigger moves focus into that trigger's own panel, so every
  // menu is reachable even though focusing the next trigger swaps menus.
  const focusPanel = (label: string) => {
    openMenu(label);
    requestAnimationFrame(() => {
      panelRef.current?.querySelector<HTMLElement>("a")?.focus();
    });
  };

  useEffect(() => {
    if (!activeMenu) return;
    const onClick = (e: MouseEvent) => {
      if (headerRef.current && !headerRef.current.contains(e.target as Node)) {
        setActiveMenu(null);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        const label = activeMenu;
        setActiveMenu(null);
        skipFocusOpen.current = true;
        if (label) triggerRefs.current[label]?.focus();
        skipFocusOpen.current = false;
      }
    };
    document.addEventListener("mousedown", onClick);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onClick);
      document.removeEventListener("keydown", onKey);
    };
  }, [activeMenu]);

  useEffect(() => {
    return () => {
      if (closeTimer.current) clearTimeout(closeTimer.current);
    };
  }, []);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      // Hand focus back to the toggle before the panel (and any focused link
      // inside it) unmounts.
      mobileToggleRef.current?.focus();
      setOpen(false);
    };
    // The toggle is hidden from this width up, so nothing could close it.
    const desktop = window.matchMedia("(min-width: 810px)");
    const onDesktop = () => setOpen(false);
    document.addEventListener("keydown", onKey);
    desktop.addEventListener("change", onDesktop);
    return () => {
      document.removeEventListener("keydown", onKey);
      desktop.removeEventListener("change", onDesktop);
    };
  }, [open]);

  return (
    <header
      ref={headerRef}
      onMouseEnter={cancelClose}
      onMouseLeave={scheduleClose}
      // Tabbing out of the header closes its menu; moving between triggers
      // and panel links (all inside the header) keeps it open.
      onBlur={(event) => {
        const next = event.relatedTarget as Node | null;
        if (!next || !headerRef.current?.contains(next)) setActiveMenu(null);
      }}
      // Following any link in the header closes its open menu (and the mobile
      // panel), even though focus stays on that link.
      onClick={(event) => {
        if ((event.target as Element).closest("a")) {
          setActiveMenu(null);
          setOpen(false);
        }
      }}
      className="border-border bg-background/85 sticky top-0 z-50 border-b backdrop-blur-md"
    >
      <div className="relative flex h-16 items-center justify-between gap-4 px-5 sm:px-8 lg:px-12">
        <Wordmark />

        <nav
          aria-label="Primary"
          className="hidden items-center gap-1 min-[810px]:flex"
        >
          {navMenus.map((menu) => (
            <button
              key={menu.label}
              ref={(el) => {
                triggerRefs.current[menu.label] = el;
              }}
              type="button"
              aria-expanded={activeMenu === menu.label}
              aria-controls={
                activeMenu === menu.label ? "halyard-nav-panel" : undefined
              }
              // Hover already opened it for a mouse, so a click keeps it open.
              onClick={(event) => {
                const { pointerType } = event.nativeEvent as PointerEvent;
                if (pointerType === "mouse") openMenu(menu.label);
                else toggleMenu(menu.label);
              }}
              // Hover opens only for a real mouse, and focus only for the
              // keyboard: a tap would otherwise open, then toggle shut.
              onPointerEnter={(event) => {
                if (event.pointerType === "mouse") openMenu(menu.label);
              }}
              onFocus={(event) => {
                if (skipFocusOpen.current) return;
                if (event.currentTarget.matches(":focus-visible"))
                  openMenu(menu.label);
              }}
              onKeyDown={(event) => {
                if (event.key !== "ArrowDown") return;
                event.preventDefault();
                focusPanel(menu.label);
              }}
              className={`focus-visible:ring-ring flex items-center gap-1 rounded-none px-3 py-1.5 text-sm transition-colors duration-150 outline-none focus-visible:ring-2 ${
                activeMenu === menu.label
                  ? "bg-[var(--halyard-accent)] text-white shadow-[0_2px_0_color-mix(in_oklch,var(--halyard-accent)_70%,black)]"
                  : "text-muted-foreground hover:bg-[var(--halyard-accent)] hover:text-white hover:shadow-[0_2px_0_color-mix(in_oklch,var(--halyard-accent)_70%,black)] focus-visible:bg-[var(--halyard-accent)] focus-visible:text-white focus-visible:shadow-[0_2px_0_color-mix(in_oklch,var(--halyard-accent)_70%,black)]"
              }`}
            >
              {menu.label}
              <ChevronDown
                aria-hidden="true"
                className={`size-3.5 transition-transform motion-reduce:transition-none ${activeMenu === menu.label ? "rotate-180" : ""}`}
              />
            </button>
          ))}
        </nav>

        <div className="flex items-center gap-2">
          <Button
            href={hero.primary.href}
            size="sm"
            className="hidden min-[810px]:inline-flex"
          >
            {hero.primary.label}
          </Button>
          <button
            ref={mobileToggleRef}
            type="button"
            aria-expanded={open}
            aria-controls={open ? "halyard-mobile-nav" : undefined}
            aria-label={open ? "Close menu" : "Open menu"}
            onClick={() => setOpen((value) => !value)}
            className="border-border text-foreground hover:bg-muted/60 focus-visible:ring-ring grid size-9 place-items-center rounded-full border transition-colors outline-none focus-visible:ring-2 min-[810px]:hidden"
          >
            {open ? (
              <X aria-hidden="true" className="size-4" />
            ) : (
              <Menu aria-hidden="true" className="size-4" />
            )}
          </button>
        </div>

        <AnimatePresence>
          {activeMenu && activeMenuObj ? (
            <motion.div
              ref={panelRef}
              id="halyard-nav-panel"
              role="region"
              aria-label={`${activeMenu} menu`}
              initial={{
                opacity: 0,
                y: 6,
                filter: "blur(4px)",
                left: panelLeft,
              }}
              animate={{
                opacity: 1,
                y: 0,
                filter: "blur(0px)",
                left: panelLeft,
              }}
              exit={{ opacity: 0, y: 6, filter: "blur(4px)" }}
              transition={{
                opacity: {
                  duration: 0.28,
                  ease: [0.2, 0.7, 0.1, 1],
                },
                y: { duration: 0.28, ease: [0.2, 0.7, 0.1, 1] },
                filter: {
                  duration: 0.28,
                  ease: [0.2, 0.7, 0.1, 1],
                },
                left: { duration: slide ? 0.25 : 0, ease: [0.2, 0.7, 0.1, 1] },
              }}
              style={{
                position: "absolute",
                top: "100%",
                width: "max-content",
                display: "grid",
                gridTemplateColumns: `repeat(${activeMenuObj.columns.length + 1}, auto)`,
                padding: "0.5rem",
              }}
              className="border-foreground bg-background z-50 border"
            >
              <span
                aria-hidden="true"
                className="border-foreground pointer-events-none absolute top-[-1px] left-[calc(100%+1px)] h-[calc(100%+2px)] w-[6px] origin-top-left [transform:skewY(45deg)] border border-l-0 bg-[var(--halyard-accent)]"
              />
              <span
                aria-hidden="true"
                className="border-foreground pointer-events-none absolute top-[calc(100%+1px)] left-[-1px] h-[6px] w-[calc(100%+2px)] origin-top-left [transform:skewX(45deg)] border border-t-0 bg-[var(--halyard-accent)]"
              />
              <div
                aria-hidden="true"
                style={{ left: caretLeft, top: -5 }}
                className="border-foreground bg-background absolute size-[10px] rotate-45 border-t border-l"
              />
              {activeMenuObj.columns.map((col) => (
                <div key={col.label} className="flex flex-col gap-1 p-1">
                  <div className="flex items-center gap-2 px-2 py-1.5">
                    <IsoCubeGlyph />
                    <span className="text-muted-foreground font-mono text-[10px] tracking-[0.16em] uppercase">
                      {col.label}
                    </span>
                  </div>
                  {col.links.map((link) => (
                    <a
                      key={link.title}
                      href={link.href}
                      className="group hover:bg-muted/50 flex items-center gap-3 px-2 py-2 transition-colors"
                    >
                      <span className="border-border bg-muted/40 group-hover:border-foreground grid size-8 shrink-0 place-items-center border transition-colors">
                        <NavIcon
                          name={link.icon}
                          className="text-foreground size-4 transition-colors group-hover:text-[var(--halyard-accent)]"
                        />
                      </span>
                      <span className="flex flex-col">
                        <span className="text-sm font-medium">
                          {link.title}
                        </span>
                        <span className="text-muted-foreground text-xs">
                          {link.description}
                        </span>
                      </span>
                    </a>
                  ))}
                </div>
              ))}
              <a
                href={activeMenuObj.feature.href}
                className="border-border bg-muted/20 hover:border-foreground group flex flex-col gap-2 border p-3 transition-colors"
              >
                {menuArt[activeMenu] ? (
                  <div className="flex h-20 items-center justify-center">
                    <IsoScene
                      boxes={menuArt[activeMenu]}
                      scale={14}
                      className="h-full w-auto"
                    />
                  </div>
                ) : null}
                <div className="flex items-center gap-1.5">
                  <span
                    aria-hidden="true"
                    className="size-1.5 bg-[var(--halyard-accent)]"
                  />
                  <span className="text-muted-foreground font-mono text-[10px] tracking-[0.16em] uppercase">
                    {activeMenuObj.feature.tag}
                  </span>
                </div>
                <p
                  style={{ fontFamily: "var(--font-display, inherit)" }}
                  className="text-lg leading-tight font-light tracking-tight"
                >
                  {activeMenuObj.feature.title}
                </p>
                <p className="text-muted-foreground text-xs">
                  {activeMenuObj.feature.line}
                </p>
              </a>
            </motion.div>
          ) : null}
        </AnimatePresence>
      </div>

      <AnimatePresence initial={false}>
        {open ? (
          <motion.div
            id="halyard-mobile-nav"
            key="panel"
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.25, ease: "easeOut" }}
            className="border-border overflow-hidden border-t min-[810px]:hidden"
          >
            {/* Below the 4rem sticky bar the menu scrolls on its own, so long
                menus stay reachable on short screens. */}
            <nav
              aria-label="Mobile"
              className="flex max-h-[calc(100dvh-4rem)] flex-col overflow-y-auto px-5 pt-2 pb-4 sm:px-8"
            >
              {navMenus.map((menu) => {
                const expanded = mobileOpen === menu.label;
                return (
                  <div
                    key={menu.label}
                    className="border-border/60 border-b last:border-b-0"
                  >
                    <button
                      type="button"
                      aria-expanded={expanded}
                      onClick={() =>
                        setMobileOpen((prev) =>
                          prev === menu.label ? null : menu.label,
                        )
                      }
                      className="text-foreground flex w-full items-center justify-between py-3 text-sm font-medium"
                    >
                      {menu.label}
                      <ChevronDown
                        aria-hidden="true"
                        className={`size-4 transition-transform motion-reduce:transition-none ${expanded ? "rotate-180" : ""}`}
                      />
                    </button>
                    {expanded ? (
                      <div className="flex flex-col pb-3 pl-1">
                        {menu.columns
                          .flatMap((col) => col.links)
                          .map((link) => (
                            <a
                              key={link.title}
                              href={link.href}
                              onClick={() => setOpen(false)}
                              className="text-muted-foreground hover:text-foreground border-border/40 border-b py-2 text-sm last:border-b-0"
                            >
                              {link.title}
                            </a>
                          ))}
                      </div>
                    ) : null}
                  </div>
                );
              })}
              <Button
                href={hero.primary.href}
                className="mt-4"
                onClick={() => setOpen(false)}
              >
                {hero.primary.label}
              </Button>
            </nav>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </header>
  );
}
