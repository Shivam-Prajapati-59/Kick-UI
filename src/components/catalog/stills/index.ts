import type { ComponentType } from "react";
import type { DemoName } from "@/generated/demo-map";
import { TextFocusStill } from "./TextFocusStill";
import { TransactionToastStill } from "./TransactionToastStill";
import { VenueSelectorStill } from "./VenueSelectorStill";

export const stillPreviewComponents: Partial<Record<DemoName, ComponentType>> =
  {
    "transaction-toast": TransactionToastStill,
    "venue-selector": VenueSelectorStill,
    "text-focus": TextFocusStill,
  };
