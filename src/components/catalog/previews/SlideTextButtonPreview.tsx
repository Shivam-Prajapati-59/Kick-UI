"use client";

import SlideTextButton from "@registry/new-york/components/slide-text-button/slide-text-button";
import { DemoHint } from "@/components/docs/DemoHint";

export default function SlideTextButtonPreview() {
  return (
    <div className="flex flex-col items-center gap-8">
      <div className="scale-150">
        <SlideTextButton />
      </div>
      <DemoHint action="hover" />
    </div>
  );
}
