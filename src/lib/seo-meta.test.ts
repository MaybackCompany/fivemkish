import { describe, expect, it } from "vitest";
import {
  localeUrl,
  localizedWebPageJsonLd,
  pageAlternates,
  SITE_URL,
} from "@/lib/seo-meta";

// Regression 1 (2026-08-09): localeUrl(locale, "/") produced a trailing-slash
// locale root ("https://fivemcoach.com/en/"). With trailingSlash: false that
// URL is a 308 back to the bare root, so the homepage canonical + every
// hreflang pointed at a redirect. GSC classified /en as "Alternate page with
// proper canonical tag" — the homepage was not indexed as itself, which killed
// the brand SERP. A canonical must never point at a redirect.
//
// Regression 2 (2026-08-10, localePrefix "as-needed"): the default locale is
// UNPREFIXED. An "/en"-prefixed URL is itself a 308 now, so en canonicals and
// hreflang must emit bare-origin URLs.
describe("localeUrl", () => {
  it("emits the bare origin (with slash) for the en root", () => {
    expect(localeUrl("en", "/")).toBe(`${SITE_URL}/`);
    expect(localeUrl("en", "")).toBe(`${SITE_URL}/`);
  });

  it("emits unprefixed URLs for en paths", () => {
    expect(localeUrl("en", "/pricing")).toBe(`${SITE_URL}/pricing`);
  });

  it("keeps the prefix for non-default locales, without trailing slash on roots", () => {
    expect(localeUrl("es", "/")).toBe(`${SITE_URL}/es`);
    expect(localeUrl("es", "/pricing")).toBe(`${SITE_URL}/es/pricing`);
  });

  it("falls back to the default locale for unknown locales", () => {
    expect(localeUrl("zz", "/pricing")).toBe(`${SITE_URL}/pricing`);
  });
});

describe("pageAlternates on the homepage", () => {
  it("canonicalizes to the bare origin and emits no /en or trailing-slash-root URLs", () => {
    const alternates = pageAlternates("en", "/");
    expect(alternates.canonical).toBe(`${SITE_URL}/`);
    for (const url of Object.values(alternates.languages)) {
      expect(url.startsWith(`${SITE_URL}/en`)).toBe(false);
      if (url !== `${SITE_URL}/`) {
        expect(url.endsWith("/")).toBe(false);
      }
    }
  });
});

describe("localizedWebPageJsonLd", () => {
  it("uses unprefixed English and locale-prefixed translated page identities", () => {
    expect(localizedWebPageJsonLd("en", "/pricing", "Pricing", ["h1"])).toMatchObject({
      "@id": `${SITE_URL}/pricing#webpage`,
      url: `${SITE_URL}/pricing`,
      inLanguage: "en",
    });
    expect(localizedWebPageJsonLd("es", "/pricing", "Precios", ["h1"])).toMatchObject({
      "@id": `${SITE_URL}/es/pricing#webpage`,
      url: `${SITE_URL}/es/pricing`,
      inLanguage: "es-ES",
    });
  });

  it("uses English for fallback locales but preserves locales registered for the page", () => {
    expect(localizedWebPageJsonLd("de", "/pricing", "Pricing", ["h1"])).toMatchObject({
      url: `${SITE_URL}/pricing`,
      inLanguage: "en",
    });
    expect(
      localizedWebPageJsonLd("de", "/custom-fivem-scripts", "FiveM Scripts", ["h1"]),
    ).toMatchObject({
      url: `${SITE_URL}/de/custom-fivem-scripts`,
      inLanguage: "de-DE",
    });
  });
});

