"use client";

// Search affordance in the member navbar. It owns the *anchored dropdown*: a
// `relative` wrapper holds the trigger button, and the unified search panel
// (CommandPalette) expands directly beneath it as part of the layout — not a
// full-screen overlay. The page behind stays interactive.
//
// Closing is handled here (the parent only needs to know open/closed):
//   - click / pointer outside the wrapper
//   - focus leaving the wrapper (focusout)
//   - ESC is handled inside the panel (it calls onOpenChange(false))
// On close, focus returns to the trigger button so keyboard users land back on
// the search affordance. Cmd/Ctrl+K toggling is driven by the Navbar.

import { useEffect, useRef } from "react";
import { Search } from "lucide-react";
import { CommandPalette } from "@/components/search/CommandPalette";

interface SearchDropdownProps {
  /** Whether the anchored search panel is open (controlled by the Navbar). */
  open: boolean;
  /** Request an open-state change (open on click/focus, close on dismiss). */
  onOpenChange: (open: boolean) => void;
  /** The viewer's selectedPath; gates the panel's "For you" curated section. */
  selectedPath: string | null;
  /** Visual variant: the slim navbar pill, or a full-width drawer row. */
  variant?: "bar" | "drawer";
}

const isMac =
  typeof navigator !== "undefined" && /Mac|iPhone|iPad/.test(navigator.platform);

export function SearchDropdown({
  open,
  onOpenChange,
  selectedPath,
  variant = "bar",
}: SearchDropdownProps) {
  const wrapperRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  // Whether the trigger should reclaim focus on the next close. Set when the
  // user explicitly closes (ESC / click-outside) so focus does not jump on a
  // navigation-driven close where the page is changing anyway.
  const returnFocusRef = useRef(false);

  const close = (returnFocus: boolean) => {
    returnFocusRef.current = returnFocus;
    onOpenChange(false);
  };

  // Dismiss on a pointer press outside the wrapper. Pointerdown (not click) so
  // the panel closes before the outside target handles its own interaction.
  useEffect(() => {
    if (!open) return;
    function onPointerDown(e: PointerEvent) {
      const target = e.target as Node;
      if (wrapperRef.current && !wrapperRef.current.contains(target)) {
        close(false);
      }
    }
    document.addEventListener("pointerdown", onPointerDown);
    return () => document.removeEventListener("pointerdown", onPointerDown);
    // close is stable enough for this lifecycle; re-bind only on open change.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  // Dismiss when focus leaves the wrapper entirely (e.g. Tab out of the panel).
  // relatedTarget is the element receiving focus; null on a window blur, which
  // we ignore so switching tabs/apps does not close the panel.
  function onBlur(e: React.FocusEvent<HTMLDivElement>) {
    const next = e.relatedTarget as Node | null;
    if (!next) return;
    if (wrapperRef.current && !wrapperRef.current.contains(next)) {
      close(false);
    }
  }

  // Return focus to the trigger after an explicit (keyboard) close, once the
  // panel has unmounted.
  useEffect(() => {
    if (open) return;
    if (!returnFocusRef.current) return;
    returnFocusRef.current = false;
    triggerRef.current?.focus();
  }, [open]);

  return (
    <div ref={wrapperRef} className="relative" onBlur={onBlur}>
      <button
        ref={triggerRef}
        type="button"
        onClick={() => onOpenChange(!open)}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label="Open search"
        className={`group flex w-full items-center gap-2 rounded-lg border border-border bg-background text-sm text-muted-foreground transition-[color,background-color,border-color] duration-200 hover:border-ring hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/30 ${
          variant === "drawer" ? "h-11 px-3" : "h-10 px-3"
        }`}
      >
        <Search className="h-4 w-4 shrink-0" aria-hidden="true" />
        <span className="flex-1 text-left">Search</span>
        <kbd className="hidden items-center gap-0.5 rounded border border-border bg-muted px-1.5 py-0.5 font-sans text-[11px] font-medium text-muted-foreground sm:inline-flex">
          {isMac ? "⌘" : "Ctrl"} K
        </kbd>
      </button>

      <CommandPalette
        open={open}
        onClose={() => close(true)}
        selectedPath={selectedPath}
      />
    </div>
  );
}

