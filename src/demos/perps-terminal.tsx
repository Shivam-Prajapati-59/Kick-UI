import { Figtree } from "next/font/google";
import PerpsTerminal from "@registry/new-york/templates/perps-terminal/perps-terminal";

// Mirrors the template's page.tsx so the preview shows the terminal font.
const terminalFont = Figtree({
  subsets: ["latin"],
  variable: "--font-terminal",
  preload: false,
});

export default function PerpsTerminalDemo() {
  return (
    <div className={`${terminalFont.variable} w-full`}>
      <PerpsTerminal />
    </div>
  );
}
