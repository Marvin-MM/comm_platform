"use client";

import { useSyncExternalStore } from "react";
import { useTheme } from "next-themes";
import { Monitor, Moon, Sun } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

/**
 * A real theme control (§14, §31).
 *
 * This replaces a global `keydown` listener that toggled the theme on a bare **`d`**
 * keypress — a single-character shortcut on `window`, with no visible control, no way to
 * remap it and no way to turn it off. That is a WCAG 2.2 SC 2.1.4 (Character Key Shortcuts)
 * failure, and because it only skipped INPUT/TEXTAREA/SELECT it also fired while a dialog or
 * a Radix listbox had focus — so typing "d" to jump to an option in a select flipped the
 * whole application's theme.
 *
 * `next-themes` renders nothing meaningful until mounted, since the resolved theme is only
 * known in the browser. Rendering a placeholder of the same size avoids both a hydration
 * mismatch and a layout shift in the header.
 */
export function ThemeToggle() {
  const { theme, setTheme } = useTheme();

  // `useSyncExternalStore` with a constant server snapshot is the sanctioned way to ask "are
  // we hydrated yet". A `useEffect` that calls `setState` does the same job but schedules an
  // extra render pass and trips `react-hooks/set-state-in-effect`.
  const mounted = useSyncExternalStore(
    () => () => {},
    () => true,
    () => false,
  );

  if (!mounted) {
    return (
      <Button variant="ghost" size="icon" aria-hidden="true" tabIndex={-1} disabled>
        <Sun className="size-4" />
      </Button>
    );
  }

  const options = [
    { value: "light", label: "Light", Icon: Sun },
    { value: "dark", label: "Dark", Icon: Moon },
    { value: "system", label: "System", Icon: Monitor },
  ] as const;

  const current = options.find((option) => option.value === theme) ?? options[2];
  const CurrentIcon = current.Icon;

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon" aria-label={`Theme: ${current.label}`}>
          <CurrentIcon className="size-4" aria-hidden="true" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        {options.map(({ value, label, Icon }) => (
          <DropdownMenuItem
            key={value}
            onSelect={() => setTheme(value)}
            className="gap-2"
          >
            <Icon className="size-4" aria-hidden="true" />
            {label}
            {theme === value && <span className="sr-only"> (current)</span>}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
