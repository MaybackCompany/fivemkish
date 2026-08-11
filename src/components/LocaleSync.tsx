"use client";

import { useEffect } from "react";
import { useLocale } from "next-intl";
import { isRtl, type Locale } from "@/i18n/config";

/**
 * Syncs <html lang> and <html dir> with the active next-intl locale.
 * Root layout cannot read params (Next 16 requires <html>/<body> at the
 * app root for error/not-found rendering), so this client effect mirrors
 * the locale onto document.documentElement after hydration.
 */
export function LocaleSync() {
  const locale = useLocale() as Locale;

  useEffect(() => {
    const root = document.documentElement;
    root.lang = locale;
    root.dir = isRtl(locale) ? "rtl" : "ltr";
  }, [locale]);

  return null;
}

