"use client";

import * as React from "react";
import { ThemeProvider as NextThemesProvider } from "next-themes";

export function ThemeProvider({
  children,
  ...props
}: React.ComponentProps<typeof NextThemesProvider>) {
  // Keep the client script inert to avoid React 19's executable-script warning.
  const scriptProps = {
    ...props.scriptProps,
    ...(typeof window === "undefined"
      ? {}
      : { type: "application/json", suppressHydrationWarning: true }),
  };

  return (
    <NextThemesProvider {...props} scriptProps={scriptProps}>
      {children}
    </NextThemesProvider>
  );
}
