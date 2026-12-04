"use client";

import { useState, useSyncExternalStore } from "react";
import { ArrowUp } from "lucide-react";
import { brand, chains, footerColumns, socials } from "../data";
import { BrandMark, Button } from "../primitives";

const subscribeNothing = () => () => {};
const getServerYear = () => null;
function getMountedYear() {
  return new Date().getFullYear();
}
// The year is a client-only value; the server snapshot keeps prerender and
// hydration on the year-less copy, then it fills in after mount.
function useCurrentYear() {
  return useSyncExternalStore(subscribeNothing, getMountedYear, getServerYear);
}

export function Footer() {
  const [subscribed, setSubscribed] = useState(false);
  const year = useCurrentYear();

  return (
    <footer className="border-border border-t">
      <div className="border-border bg-border grid gap-px border-b lg:grid-cols-[1.1fr_1.9fr]">
        <div className="bg-background p-6 sm:p-10">
          <p className="flex items-center gap-2 text-lg font-semibold tracking-tight">
            <BrandMark className="size-5" />
            {brand.name}
          </p>
          <p className="text-muted-foreground mt-3 max-w-xs text-sm">
            One email a month: new markets, vault results and fee changes.
          </p>
          <form
            onSubmit={(event) => {
              event.preventDefault();
              setSubscribed(true);
            }}
            className="mt-6 flex max-w-sm gap-2"
          >
            <label htmlFor="halyard-email" className="sr-only">
              Email address
            </label>
            <input
              id="halyard-email"
              type="email"
              required
              placeholder="you@desk.xyz"
              className="border-border bg-background focus-visible:border-foreground/40 h-10 min-w-0 flex-1 border px-4 text-sm outline-none"
            />
            <Button type="submit" size="sm">
              Subscribe
            </Button>
          </form>
          <p aria-live="polite" className="text-muted-foreground mt-2 text-xs">
            {subscribed ? "Thanks. This demo form sends nothing." : ""}
          </p>
        </div>

        <nav
          aria-label="Footer"
          className="bg-border grid grid-cols-2 gap-px sm:grid-cols-3"
        >
          {footerColumns.map((column) => (
            <div key={column.title} className="bg-background p-6 sm:p-10">
              <p className="text-muted-foreground font-mono text-[10px] tracking-[0.16em] uppercase">
                {column.title}
              </p>
              <ul className="mt-4 space-y-2.5 text-sm">
                {column.links.map((link) => (
                  <li key={link.label}>
                    <a
                      href={link.href}
                      className="hover:text-[var(--halyard-accent)]"
                    >
                      {link.label}
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </nav>
      </div>

      <div className="border-border flex flex-col gap-4 border-b px-6 py-5 sm:flex-row sm:items-center sm:justify-between sm:px-10">
        <p className="flex items-center gap-2 text-sm">
          <span
            aria-hidden="true"
            className="size-2 rounded-full bg-[var(--halyard-long)]"
          />
          All systems operational
        </p>
        <ul className="flex flex-wrap gap-2" aria-label="Supported chains">
          {chains.map((chain) => (
            <li
              key={chain}
              className="border-border text-muted-foreground border px-2.5 py-1 font-mono text-[10px] tracking-[0.14em] uppercase"
            >
              {chain}
            </li>
          ))}
        </ul>
        <ul className="flex gap-4 text-sm">
          {socials.map((social) => (
            <li key={social.label}>
              <a
                href={social.href}
                className="text-muted-foreground hover:text-foreground"
              >
                {social.label}
              </a>
            </li>
          ))}
        </ul>
      </div>

      <p
        aria-hidden="true"
        style={{ fontFamily: "var(--font-display, inherit)" }}
        className="text-foreground/[0.07] overflow-hidden px-4 pt-6 text-center text-[24vw] leading-[0.8] font-light tracking-[-0.06em] select-none lg:text-[19rem]"
      >
        {brand.name.toLowerCase()}
      </p>

      <div className="text-muted-foreground flex items-center justify-between gap-4 px-6 py-5 text-xs sm:px-10">
        <span>
          {year === null ? "© " : `© ${year} `}
          {brand.name} Labs. Demo content.
        </span>
        <a
          href="#top"
          className="hover:text-foreground inline-flex items-center gap-1"
        >
          Back to top
          <ArrowUp aria-hidden="true" className="size-3" />
        </a>
      </div>
    </footer>
  );
}
