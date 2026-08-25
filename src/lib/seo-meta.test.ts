import { describe, expect, it } from "vitest";
import {
  localeUrl,
  localizedWebPageJsonLd,
  pageAlternates,
  pageRobots,
  publicPageRobots,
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
    expect(localeUrl("en", "/plans/membership")).toBe(`${SITE_URL}/plans/membership`);
  });

  it("keeps the prefix for non-default locales, without trailing slash on roots", () => {
    expect(localeUrl("es", "/")).toBe(`${SITE_URL}/es`);
    expect(localeUrl("es", "/plans/membership")).toBe(`${SITE_URL}/es/plans/membership`);
  });

  it("falls back to the default locale for unknown locales", () => {
    expect(localeUrl("zz", "/plans/membership")).toBe(`${SITE_URL}/plans/membership`);
  });
});

describe("pageAlternates on the homepage", () => {
  it("canonicalizes to the bare origin and emits no /en or trailing-slash-root URLs", () => {
    const alternates = pageAlternates("en", "/");
    expect(alternates.canonical).toBe(`${SITE_URL}/`);
    expect(alternates.types).toEqual({
      "application/rss+xml": `${SITE_URL}/rss.xml`,
    });
    for (const url of Object.values(alternates.languages)) {
      expect(url.startsWith(`${SITE_URL}/en`)).toBe(false);
      if (url !== `${SITE_URL}/`) {
        expect(url.endsWith("/")).toBe(false);
      }
    }
  });
});

describe("pageRobots", () => {
  it("makes non-live locale fallbacks explicitly noindex", () => {
    expect(pageRobots("de", "/plans/membership")).toEqual({ index: false, follow: true });
    expect(pageRobots("es", "/blog/example")).toEqual({ index: false, follow: true });
  });

  it("keeps English inherited and explicitly indexes live translations", () => {
    expect(pageRobots("en", "/plans/membership")).toBeUndefined();
    expect(pageRobots("es", "/plans/membership")).toEqual({ index: false, follow: true });
  });
});

describe("publicPageRobots", () => {
  it("keeps approved English acquisition pages indexable", () => {
    expect(publicPageRobots("en", "/plans/membership")).toBeUndefined();
    expect(
      publicPageRobots("en", "/blog/best-fivem-anticheat-2026"),
    ).toBeUndefined();
    expect(publicPageRobots("en", "/services")).toBeUndefined();
    expect(publicPageRobots("en", "/school")).toBeUndefined();
  });

  it("noindexes arbitrary and withheld article-shaped paths", () => {
    expect(publicPageRobots("en", "/blog/example")).toMatchObject({
      index: false,
      follow: true,
    });
    expect(publicPageRobots("en", "/blog/fivem-server-statistics")).toMatchObject({
      index: false,
      follow: true,
    });
  });

  it("explicitly noindexes public operational and transactional pages", () => {
    for (const path of ["/store/example", "/apply", "/terms", "/checkup", "/booked"]) {
      expect(publicPageRobots("en", path)).toMatchObject({ index: false, follow: true });
    }
  });
});

describe("localizedWebPageJsonLd", () => {
  it("uses the unprefixed English identity while the launch is English-first", () => {
    expect(localizedWebPageJsonLd("en", "/", "FiveMCoach", ["h1"])).toMatchObject({
      "@id": `${SITE_URL}/#webpage`,
      url: `${SITE_URL}/`,
      inLanguage: "en",
    });
    expect(localizedWebPageJsonLd("es", "/", "FiveMCoach", ["h1"])).toMatchObject({
      "@id": `${SITE_URL}/#webpage`,
      url: `${SITE_URL}/`,
      inLanguage: "en",
    });
  });

  it("uses English for locales without reviewed homepage translations", () => {
    expect(localizedWebPageJsonLd("de", "/", "FiveMCoach", ["h1"])).toMatchObject({
      url: `${SITE_URL}/`,
      inLanguage: "en",
    });
  });
});
