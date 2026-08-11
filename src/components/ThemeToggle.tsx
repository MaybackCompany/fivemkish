"use client";

import { useEffect, useState } from "react";
import { Sun, Moon } from "lucide-react";
import { useTheme } from "@/providers/ThemeProvider";

/**
 * Two-state toggle: light ↔ dark.
 * Renders the light icon until mounted to keep SSR/CSR markup consistent;
 * the inline theme-script has already applied the visual class.
 */
export function ThemeToggle({ size = 36 }: { size?: number }) {
  const { resolved, toggle } = useTheme();
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  const isDark = mounted && resolved === "dark";
  const Icon = isDark ? Moon : Sun;
  const label = !mounted
    ? "Toggle theme"
    : isDark
      ? "Theme: dark (click for light)"
      : "Theme: light (click for dark)";

  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={label}
      title={label}
      style={{ height: size, width: size }}
      className="inline-flex items-center justify-center rounded-full text-muted-foreground hover:text-foreground hover:bg-secondary/60 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
    >
      <Icon className="h-4 w-4" />
    </button>
  );
}

