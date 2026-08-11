"use client";

import { useEffect, useRef, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { ChevronDown, Globe } from "lucide-react";
import { usePathname, getPathname } from "@/i18n/navigation";
import {
  LOCALES,
  LOCALE_META,
  COOKIE_LOCALE,
  COOKIE_MAX_AGE,
  DEFAULT_LOCALE,
  type Locale,
} from "@/i18n/config";
import { liveLocalesForPath } from "@/lib/public-routes";

/**
 * Locales offered for the CURRENT page, derived from LOCALIZED_PATHS.
 *
 * This used to be a hardcoded `["en","es","fr"]`. That list was right about the
 * principle (never send a visitor to a stub locale — English under /de reads as
 * broken) but wrong as a mechanism: it was a second, manually-maintained copy
 * of a decision the registry already owns, and it was per-SITE rather than
 * per-PAGE. It offered Spanish on every page, including the ~40 that have no
 * Spanish, and it could never offer de/pt-BR even on the two pages where those
 * translations are real and already indexed.
 *
 * Deriving it means the owner review gate that controls LOCALIZED_PATHS now
 * also controls what visitors are offered, automatically and in one place.
 */
function shownLocalesFor(pathname: string): Locale[] {
  const live = liveLocalesForPath(pathname === "" ? "/" : pathname);
  return LOCALES.filter((l) => l === DEFAULT_LOCALE || live.includes(l));
}

function writeCookie(name: string, value: string, maxAge: number): void {
  if (typeof document === "undefined") return;
  document.cookie = `${name}=${encodeURIComponent(value)}; max-age=${maxAge}; path=/; samesite=lax`;
}

/**
 * Compact language dropdown for the navbar control cluster.
 * Closes on outside click or Escape. Writes the chosen locale
 * to a cookie so the selection survives across tabs and persists to the
 * next server-rendered request. Navigation uses window.location.assign so
 * the server re-renders with the new locale immediately.
 */
export function LocaleSwitcher() {
  const locale = useLocale() as Locale;
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function onClick(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    if (open) {
      document.addEventListener("mousedown", onClick);
      return () => document.removeEventListener("mousedown", onClick);
    }
  }, [open]);

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") setOpen(false);
    }
    if (open) {
      document.addEventListener("keydown", onKey);
      return () => document.removeEventListener("keydown", onKey);
    }
  }, [open]);

  const current = LOCALE_META[locale];
  const t = useTranslations("landingNav");
  const shownLocales = shownLocalesFor(pathname);

  // Nothing to offer: this page exists only in English. Rendering a
  // single-option dropdown is worse than rendering nothing — it implies a
  // choice that does not exist.
  if (shownLocales.length < 2) return null;

  function handleSelect(next: Locale) {
    writeCookie(COOKIE_LOCALE, next, COOKIE_MAX_AGE);
    setOpen(false);
    if (next !== locale) {
      const target = getPathname({ href: pathname, locale: next });
      window.location.assign(target);
    }
  }

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen(!open)}
        className="flex cursor-pointer items-center gap-1.5 rounded-lg px-2 py-1.5 text-[12px] font-medium text-muted-foreground hover:text-foreground hover:bg-secondary/60 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
        aria-expanded={open}
        aria-haspopup="listbox"
        aria-label={t("language", { name: current.nativeLabel })}
      >
        <Globe className="h-3.5 w-3.5" aria-hidden="true" />
        <span className="uppercase">{locale}</span>
        <ChevronDown
          className={`h-3 w-3 transition-transform duration-200 ${open ? "rotate-180" : ""}`}
        />
      </button>

      <div
        className={`absolute end-0 top-full mt-2 w-52 rounded-xl border border-border/60 bg-card/95 p-1.5 transition-[opacity,transform] duration-200 z-50 ${
          open
            ? "opacity-100 translate-y-0 pointer-events-auto"
            : "opacity-0 -translate-y-1 pointer-events-none"
        }`}
        role="listbox"
        aria-label={t("selectLanguage")}
      >
        <div className="max-h-[280px] overflow-y-auto">
          {shownLocales.map((l) => {
            const meta = LOCALE_META[l];
            const active = l === locale;
            return (
              <button
                key={l}
                type="button"
                role="option"
                aria-selected={active}
                onClick={() => handleSelect(l)}
                className={`flex w-full cursor-pointer items-center gap-2.5 rounded-lg px-2.5 py-2 text-start transition-colors ${
                  active
                    ? "bg-accent/10 text-foreground"
                    : "text-muted-foreground hover:text-foreground hover:bg-secondary/60"
                }`}
              >
                <span aria-hidden className="text-base leading-none">
                  {meta.flag}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-[12px] font-medium">{meta.nativeLabel}</p>
                  <p className="text-[10px] text-muted-foreground truncate">
                    {meta.label}
                  </p>
                </div>
                {active && (
                  <span
                    aria-hidden
                    className="h-1.5 w-1.5 shrink-0 rounded-full bg-accent"
                  />
                )}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}

