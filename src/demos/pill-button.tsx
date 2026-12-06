"use client";

import { PillButton } from "@registry/new-york/components/pill-button/pill-button";
import Image from "next/image";
import { DemoHint } from "@/components/docs/DemoHint";

export default function PillButtonDemo() {
  return (
    <div className="flex flex-col items-center gap-4">
      <PillButton>
        <Image
          src="https://cdn.prod.website-files.com/6840859dc0e82803d10f5190/685503b55e9cc865a796e3e6_Russia.svg"
          alt="Russian"
          width={40}
          height={40}
          loading="eager"
          className="h-10 w-10 object-contain"
        />
        <span>Russian</span>
      </PillButton>
      <DemoHint action="hover" />
    </div>
  );
}
