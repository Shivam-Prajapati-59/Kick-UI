import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Playground",
  robots: {
    index: false,
    follow: false,
  },
};

export default function PlaygroundPage() {
  return <div className="bg-background min-h-screen" />;
}
