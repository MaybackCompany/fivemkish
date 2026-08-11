"use client";

import { useCallback, useEffect, useState } from "react";

/**
 * Shared admin-authoring toggle, persisted under the `fcq-admin` localStorage
 * key (same key the design prototype uses). Drives the amber authoring chrome
 * on both the classroom catalog and the lesson viewer.
 *
 * This is a UI-only convenience: every mutation still flows through the admin
 * APIs which enforce `requireAdmin` server-side. Non-admins never see the
 * toggle, and flipping it on a non-admin client cannot bypass that gate.
 */
const ADMIN_MODE_KEY = "fcq-admin";

function readStored(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return window.localStorage.getItem(ADMIN_MODE_KEY) === "1";
  } catch {
    return false;
  }
}

interface UseAdminModeResult {
  /** True only when the user is an admin AND the toggle is on. */
  adminMode: boolean;
  /** True once localStorage has been read on the client (avoids SSR flash). */
  hydrated: boolean;
  setAdminMode: (next: boolean) => void;
  toggleAdminMode: () => void;
}

export function useAdminMode(isAdmin: boolean): UseAdminModeResult {
  // Start `false` on the server and the first client render so the markup
  // matches; the real stored value is read in the effect below.
  const [stored, setStored] = useState(false);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    setStored(readStored());
    setHydrated(true);
  }, []);

  // Keep multiple surfaces (catalog tab + viewer tab) in sync.
  useEffect(() => {
    function onStorage(event: StorageEvent) {
      if (event.key === ADMIN_MODE_KEY) setStored(event.newValue === "1");
    }
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  const setAdminMode = useCallback((next: boolean) => {
    setStored(next);
    try {
      window.localStorage.setItem(ADMIN_MODE_KEY, next ? "1" : "0");
    } catch {
      /* ignore — toggle stays in-memory for this session */
    }
  }, []);

  const toggleAdminMode = useCallback(() => {
    setStored((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem(ADMIN_MODE_KEY, next ? "1" : "0");
      } catch {
        /* ignore */
      }
      return next;
    });
  }, []);

  return {
    adminMode: isAdmin && stored,
    hydrated,
    setAdminMode,
    toggleAdminMode,
  };
}

