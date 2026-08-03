"use client";

import * as React from "react";
import { ThemeProvider as NextThemesProvider } from "next-themes";

/**
 * Theme provider.
 *
 * This previously also mounted a global `keydown` listener that toggled the theme on a bare
 * **`d`** keypress. That was a WCAG 2.2 SC 2.1.4 (Character Key Shortcuts) failure: a
 * single-character shortcut bound to `window`, with no visible control, no way to remap it and
 * no way to turn it off. Because it only skipped INPUT, TEXTAREA, SELECT and contenteditable,
 * it still fired while a dialog or a Radix listbox had focus — so typing "d" to jump to an
 * option in a select flipped the entire application's theme.
 *
 * Theme is now changed through `components/layout/theme-toggle.tsx`, a real control in the
 * header with an accessible name and a visible current state.
 */
function ThemeProvider({
  children,
  ...props
}: React.ComponentProps<typeof NextThemesProvider>) {
  return (
    <NextThemesProvider
      attribute="class"
      defaultTheme="system"
      enableSystem
      disableTransitionOnChange
      {...props}
    >
      {children}
    </NextThemesProvider>
  );
}

export { ThemeProvider };
