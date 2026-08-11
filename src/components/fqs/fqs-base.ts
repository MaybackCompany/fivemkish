"use client";

import { usePathname } from "next/navigation";
import { LOCALES, localePathPrefix } from "@/i18n/config";

/**
 * Locale-aware base path for the ported FiveM School ("/school") section.
 *
 * localePrefix "as-needed" (2026-08-10): default-locale URLs carry NO prefix,
 * so the first path segment is only a locale when it matches LOCALES —
 * on /school/lessons/x the first segment is "school" and naive parsing built
 * /school/school/* links. Validate the segment; unprefixed pages are en.
 */
export function useFqsBase(): string {
  const pathname = usePathname();
  const first = pathname.split("/").filter(Boolean)[0] ?? "";
  const isLocale = (LOCALES as readonly string[]).includes(first);
  return `${isLocale ? localePathPrefix(first) : ""}/school`;
}

/** Build a locale-aware `/school` base from a known locale (server components). */
export function fqsBase(locale: string): string {
  return `${localePathPrefix(locale)}/school`;
}

