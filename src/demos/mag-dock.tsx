"use client";

import {
  HomeIcon,
  MailIcon,
  XCircleIcon,
  Trash2Icon,
  ActivityIcon,
} from "lucide-react";
import MagDock from "@registry/new-york/components/mag-dock/mag-dock";

const items = [
  { id: 1, icon: HomeIcon, name: "Home" },
  { id: 2, icon: MailIcon, name: "Mail" },
  { id: 3, icon: XCircleIcon, name: "Close" },
  { id: 4, icon: Trash2Icon, name: "Trash" },
  { id: 5, icon: ActivityIcon, name: "Activity" },
];

export default function MagDockDemo() {
  return <MagDock items={items} />;
}
