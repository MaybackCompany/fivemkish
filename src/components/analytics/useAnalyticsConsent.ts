"use client";

import { useSyncExternalStore } from "react";
import { hasAnalyticsConsent, onConsentChange } from "@/lib/consent";

const subscribe = (notify: () => void) => onConsentChange(notify);

/** Fail closed during SSR/hydration, then follow the visitor's explicit choice. */
export function useAnalyticsConsent(): boolean {
  return useSyncExternalStore(subscribe, hasAnalyticsConsent, () => false);
}
