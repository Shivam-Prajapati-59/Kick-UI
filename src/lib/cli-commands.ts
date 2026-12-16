import type { PackageManager } from "@/hooks/useCodeOptions";
import { SITE_CONFIG } from "./site-config";

/* ------------------------------------------------------------------ */
/*  Types                                                              */
/* ------------------------------------------------------------------ */

export interface CliCommands {
  /** Command per package manager, keyed by manager name */
  [manager: string]: string;
}

export interface GeneratedCommands {
  shadcn: CliCommands;
  /** null when no dependencies exist (nothing to install manually) */
  manual: CliCommands | null;
}

export interface InstallableComponent {
  /** Registry item name, e.g. "pill-button". */
  name: string;
  dependencies: string[];
}

/* ------------------------------------------------------------------ */
/*  Package manager mapping                                            */
/* ------------------------------------------------------------------ */

export const CLI_PREFIXES: Record<PackageManager, string> = {
  npm: "npx",
  pnpm: "pnpm dlx",
  yarn: "yarn dlx",
  bun: "bunx",
};

const INSTALL_CMDS: Record<PackageManager, string> = {
  npm: "npm install",
  pnpm: "pnpm add",
  yarn: "yarn add",
  bun: "bun add",
};

export const PKG_MANAGERS: PackageManager[] = ["npm", "pnpm", "yarn", "bun"];

/* ------------------------------------------------------------------ */
/*  Canonical registry address + docs example                          */
/* ------------------------------------------------------------------ */

/**
 * Derived from SITE_CONFIG so the docs example can never drift from the
 * canonical site address. scripts/registry-check.mjs enforces that
 * SITE_CONFIG.url matches registry.json `homepage`.
 */
export const REGISTRY_HOMEPAGE = SITE_CONFIG.url;

/** Public namespace, listed in the shadcn registry directory. */
export const REGISTRY_NAMESPACE = "@kick-ui";

export const EXAMPLE_COMPONENT_NAME = "pill-button";

export const EXAMPLE_INSTALL_COMMAND = `npx shadcn@latest add ${REGISTRY_NAMESPACE}/${EXAMPLE_COMPONENT_NAME}`;

export const EXAMPLE_URL_INSTALL_COMMAND = `npx shadcn@latest add ${REGISTRY_HOMEPAGE}/r/${EXAMPLE_COMPONENT_NAME}.json`;

export const REGISTRY_INSTALL_COMMAND = `npx shadcn@latest add ${REGISTRY_HOMEPAGE}/r/registry.json`;

/* ------------------------------------------------------------------ */
/*  Helpers                                                            */
/* ------------------------------------------------------------------ */

/**
 * Generates CLI install commands for every combination of
 * package manager × CLI tool, plus manual dependency install.
 *
 * This is the single source of truth for install commands.
 * Adding a new component to the registry automatically makes
 * all commands available.
 */
export function generateInstallCommands(
  component: InstallableComponent,
): GeneratedCommands {
  const { name } = component;

  const shadcn: CliCommands = {};

  for (const pm of PKG_MANAGERS) {
    shadcn[pm] =
      `${CLI_PREFIXES[pm]} shadcn@latest add ${REGISTRY_NAMESPACE}/${name}`;
  }

  // Manual: install dependencies only (component code is copy-pasted)
  const deps = component.dependencies;
  let manual: CliCommands | null = null;

  if (deps.length > 0) {
    manual = {};
    const depString = deps.join(" ");
    for (const pm of PKG_MANAGERS) {
      manual[pm] = `${INSTALL_CMDS[pm]} ${depString}`;
    }
  }

  return { shadcn, manual };
}

/* ------------------------------------------------------------------ */
/*  Convenience: get the current command for given selections          */
/* ------------------------------------------------------------------ */

export function getCurrentCommand(
  commands: GeneratedCommands,
  mode: "cli" | "manual",
  packageManager: PackageManager,
): string {
  if (mode === "manual") {
    return commands.manual?.[packageManager] ?? "";
  }
  return commands.shadcn?.[packageManager] ?? "";
}
