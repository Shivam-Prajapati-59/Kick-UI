import type { Metadata } from "next";
import TaskCard from "./TaskCard";
import PixelButton from "./PixelButton";

export const metadata: Metadata = {
  title: "Playground",
  robots: {
    index: false,
    follow: false,
  },
};

export default function PlaygroundPage() {
  return (
    <div className="bg-background flex min-h-screen flex-wrap items-center justify-center gap-[30px] p-6">
      <TaskCard />
      <PixelButton>Swap</PixelButton>
    </div>
  );
}
