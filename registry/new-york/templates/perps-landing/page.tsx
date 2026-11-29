import type { Metadata } from "next";
import { Fraunces } from "next/font/google";
import PerpsLanding from "@/components/perps-landing/perps-landing";

// The one font the template loads: a serif for display headings, exposed as
// --font-display. Remove it and headings fall back to your site font.
const display = Fraunces({
  subsets: ["latin"],
  variable: "--font-display",
  axes: ["opsz"],
});

export const metadata: Metadata = {
  title: "Halyard — Trade perps. Earn the other side.",
  description:
    "A perpetual futures exchange with hourly funding and a yield layer on the other side of every trade.",
};

export default function Page() {
  return (
    <div className={`${display.variable} w-full`}>
      <PerpsLanding />
    </div>
  );
}
