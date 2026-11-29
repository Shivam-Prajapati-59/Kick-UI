import { Fraunces } from "next/font/google";
import PerpsLanding from "@registry/new-york/templates/perps-landing/perps-landing";

// Mirrors the template's page.tsx so the preview shows the serif headings.
const display = Fraunces({
  subsets: ["latin"],
  variable: "--font-display",
  axes: ["opsz"],
  // Only the preview uses it; without this Next preloads it on every page.
  preload: false,
});

export default function PerpsLandingDemo() {
  return (
    <div className={`${display.variable} w-full`}>
      <PerpsLanding />
    </div>
  );
}
