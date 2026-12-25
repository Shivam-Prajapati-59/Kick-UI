"use client";

import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import type { PackageManager } from "@/hooks/useCodeOptions";
import { PKG_MANAGERS } from "@/lib/cli-commands";
import NpmIcon from "@/components/svgs/tools/npm";
import PnpmIcon from "@/components/svgs/tools/pnpm";
import YarnIcon from "@/components/svgs/tools/yarn";
import BunIcon from "@/components/svgs/tools/Bun";

const PKG_ICONS: Record<
  PackageManager,
  React.ComponentType<{ className?: string }>
> = {
  npm: NpmIcon,
  pnpm: PnpmIcon,
  yarn: YarnIcon,
  bun: BunIcon,
};

interface PkgManagerTabsProps {
  value: PackageManager;
  onValueChange: (manager: PackageManager) => void;
  /** Show brand icons next to each manager name. */
  showIcons?: boolean;
  className?: string;
}

/**
 * Shared package-manager selector. Every command block on the site uses
 * this, so the control looks and behaves identically everywhere.
 */
export function PkgManagerTabs({
  value,
  onValueChange,
  showIcons = false,
  className,
}: PkgManagerTabsProps) {
  return (
    <Tabs
      value={value}
      onValueChange={(next) => onValueChange(next as PackageManager)}
      className={className}
    >
      <TabsList className="group-data-[orientation=horizontal]/tabs:h-8">
        {PKG_MANAGERS.map((manager) => {
          const Icon = PKG_ICONS[manager];
          return (
            <TabsTrigger
              key={manager}
              value={manager}
              className="h-full gap-1.5 rounded-[calc(var(--radius-lg)-3px)] px-3 py-1 text-xs"
            >
              {showIcons && <Icon className="h-4 w-4 shrink-0" />}
              {manager}
            </TabsTrigger>
          );
        })}
      </TabsList>
    </Tabs>
  );
}
