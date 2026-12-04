import type { Metadata } from "next";
import { Figtree } from "next/font/google";
import PerpsTerminal from "@/components/perps-terminal/perps-terminal";

// The one font the template loads: Figtree as a free lookalike of Aeonik,
// exposed as --font-terminal. Remove it and the terminal inherits the site font.
const terminalFont = Figtree({
  subsets: ["latin"],
  variable: "--font-terminal",
});

export const metadata: Metadata = {
  title: "Kick Perps — A perpetual futures terminal for fast markets",
  description:
    "A full-screen perpetual futures terminal with live public Hyperliquid market data, a candlestick chart, an order book and a simulated account.",
};

export default function Page() {
  return (
    <div className={`${terminalFont.variable} w-full`}>
      <PerpsTerminal />
    </div>
  );
}
