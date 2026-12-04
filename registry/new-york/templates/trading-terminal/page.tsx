import type { Metadata } from "next";
import { Figtree } from "next/font/google";
import TradingTerminal from "@/components/trading-terminal/trading-terminal";

// The one font the template loads: Figtree as a free lookalike of Aeonik,
// exposed as --font-terminal. Remove it and the terminal inherits the site font.
const terminalFont = Figtree({
  subsets: ["latin"],
  variable: "--font-terminal",
});

export const metadata: Metadata = {
  title: "Tradeline — A trading terminal demo",
  description:
    "A dense trading terminal demo with live token prices, perpetual candles, simulated shorts, an interactive chart, market stats, holder flow and a working order ticket.",
};

export default function Page() {
  return (
    <div className={`${terminalFont.variable} w-full`}>
      <TradingTerminal />
    </div>
  );
}
