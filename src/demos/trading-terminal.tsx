import { Figtree } from "next/font/google";
import TradingTerminal from "@registry/new-york/templates/trading-terminal/trading-terminal";

// Mirrors the template's page.tsx so the preview shows the terminal font.
const terminalFont = Figtree({
  subsets: ["latin"],
  variable: "--font-terminal",
  preload: false,
});

export default function TradingTerminalDemo() {
  return (
    <div className={`${terminalFont.variable} w-full`}>
      <TradingTerminal />
    </div>
  );
}
