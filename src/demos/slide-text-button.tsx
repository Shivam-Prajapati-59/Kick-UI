"use client";

import SlideTextBtn from "@registry/new-york/components/slide-text-button/slide-text-button";
import { DemoHint } from "@/components/docs/DemoHint";

export default function SlideTextButtonDemo() {
  return (
    <div className="flex flex-col items-center gap-4">
      <SlideTextBtn />
      <DemoHint action="hover" />
    </div>
  );
}
