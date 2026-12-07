"use client";

import { useEffect, useState } from "react";
import { Plus } from "lucide-react";
import {
  GelButton,
  type GelButtonStatus,
} from "@registry/new-york/components/gel-button/gel-button";
import { DemoHint } from "@/components/docs/DemoHint";

export default function GelButtonDemo() {
  const [status, setStatus] = useState<GelButtonStatus>("idle");

  // Fake request: spin, show the check, then settle back.
  useEffect(() => {
    if (status === "idle") return;
    const next = setTimeout(
      () => setStatus(status === "loading" ? "success" : "idle"),
      status === "loading" ? 1600 : 1400,
    );
    return () => clearTimeout(next);
  }, [status]);

  return (
    <div className="flex flex-col items-center gap-4">
      <GelButton
        status={status}
        onClick={() => setStatus("loading")}
        className="[--gel-button-color:#2b74ff]"
      >
        <Plus aria-hidden="true" />
        New vault
      </GelButton>
      <DemoHint action="hover" />
    </div>
  );
}
