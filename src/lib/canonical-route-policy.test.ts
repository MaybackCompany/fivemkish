import { describe, expect, it } from "vitest";

import {
  LEGACY_BLOG_SLUGS,
  LEGACY_GONE_PATHS,
  LEGACY_PAGE_PATHS,
  PRIVATE_OPERATIONAL_PREFIX_REDIRECTS,
  PRIVATE_OPERATIONAL_REDIRECTS,
} from "@/lib/legacy-redirects";
import { LAUNCH_READY_STATIC_SLUGS } from "@/lib/content-launch-policy";
import { PUBLIC_PAGE_REGISTRY } from "@/lib/public-page-registry";
import * as publicRoutes from "@/lib/public-routes";

type RouteResolution = {
  disposition: "index" | "noindex" | "private" | "redirect" | "gone" | "unknown";
  redirectTarget?: string;
  redirectKind?: "public-acquisition" | "private-operational";
};

type RouteContext = {
  indexEvidence?: "approved-dynamic-blog" | "qualified-category-archive";
};

type LegacyRequestResolution =
  | { disposition: "redirect"; location: string; status: 301 | 308 }
  | { disposition: "gone" };

const resolveRouteDisposition = (
  publicRoutes as typeof publicRoutes & {
    resolveRouteDisposition?: (
      pathname: string,
      context?: RouteContext,
    ) => RouteResolution;
  }
).resolveRouteDisposition;

const resolveLegacyRequest = (
  publicRoutes as typeof publicRoutes & {
    resolveLegacyRequest?: (
      pathname: string,
      search?: string,
    ) => LegacyRequestResolution | undefined;
  }
).resolveLegacyRequest;

describe("canonical route disposition", () => {
  it("preserves the disposition of every canonical public-page record", () => {
    expect(resolveRouteDisposition).toBeTypeOf("function");
    if (!resolveRouteDisposition) return;

    for (const page of PUBLIC_PAGE_REGISTRY) {
      expect(resolveRouteDisposition(page.path), page.path).toMatchObject({
        disposition: page.disposition,
      });
    }
  });

  it.each([
    ["/plans", "index", undefined, undefined],
    ["/school/lessons/install-fivem-client", "index", undefined, undefined],
    ["/apply", "noindex", undefined, undefined],
    ["/account", "private", undefined, undefined],
    ["/pricing", "redirect", "/plans", "public-acquisition"],
    ["/register", "redirect", "/sign-up", "private-operational"],
    ["/resources", "gone", undefined, undefined],
    ["/blog/fivem-coach-pricing", "redirect", "/plans", "public-acquisition"],
  ] as const)(
    "gives %s one %s disposition",
    (path, disposition, redirectTarget, redirectKind) => {
      expect(resolveRouteDisposition).toBeTypeOf("function");
      if (!resolveRouteDisposition) return;

      expect(resolveRouteDisposition(path)).toMatchObject({
        disposition,
        ...(redirectTarget ? { redirectTarget } : {}),
        ...(redirectKind ? { redirectKind } : {}),
      });
    },
  );

  it("sends every public acquisition redirect to an indexable final owner", () => {
    expect(resolveRouteDisposition).toBeTypeOf("function");
    if (!resolveRouteDisposition) return;

    const redirects = [
      ...Object.entries(LEGACY_PAGE_PATHS),
      ...Object.entries(LEGACY_BLOG_SLUGS).map(([source, target]) => [
        `/blog/${source}`,
        `/blog/${target}`,
      ] as const),
    ];

    for (const [source, target] of redirects) {
      const sourcePolicy = resolveRouteDisposition(source);
      expect(sourcePolicy, source).toMatchObject({
        disposition: "redirect",
        redirectKind: "public-acquisition",
        redirectTarget: target,
      });
      expect(resolveRouteDisposition(target), `${source} -> ${target}`).toMatchObject({
        disposition: "index",
      });
      if (target.startsWith("/blog/")) {
        expect(
          LAUNCH_READY_STATIC_SLUGS.has(target.slice("/blog/".length)),
          `${source} -> ${target} must have a launch-approved owner`,
        ).toBe(true);
      }
    }
  });

  it("keeps redirect and gone sources mutually exclusive", () => {
    for (const path of LEGACY_GONE_PATHS) {
      expect(LEGACY_PAGE_PATHS[path], path).toBeUndefined();
      if (path.startsWith("/blog/")) {
        expect(LEGACY_BLOG_SLUGS[path.slice("/blog/".length)], path).toBeUndefined();
      }
      expect(resolveRouteDisposition?.(path), path).toMatchObject({
        disposition: "gone",
      });
    }
  });

  it("classifies private compatibility redirects explicitly", () => {
    expect(resolveRouteDisposition).toBeTypeOf("function");
    if (!resolveRouteDisposition) return;

    for (const [source, target] of Object.entries(PRIVATE_OPERATIONAL_REDIRECTS)) {
      expect(LEGACY_PAGE_PATHS[source], source).toBeUndefined();
      expect(resolveRouteDisposition(source), source).toMatchObject({
        disposition: "redirect",
        redirectKind: "private-operational",
        redirectTarget: target,
      });
      expect(["index", "noindex", "private"]).toContain(
        resolveRouteDisposition(target).disposition,
      );
    }
  });

  it("owns cohort, games, and member-profile migrations in the canonical registry", () => {
    expect(LEGACY_PAGE_PATHS["/cohort"]).toBe("/#pricing");
    expect(PRIVATE_OPERATIONAL_REDIRECTS["/games"]).toBe("/dashboard");
    expect(PRIVATE_OPERATIONAL_REDIRECTS["/members"]).toBe("/dashboard");
    expect(PRIVATE_OPERATIONAL_PREFIX_REDIRECTS).toContainEqual({
      sourcePrefix: "/members/",
      targetPrefix: "/dashboard",
      preserveSuffix: false,
    });

    expect(resolveRouteDisposition?.("/cohort")).toMatchObject({
      disposition: "redirect",
      redirectKind: "public-acquisition",
      redirectTarget: "/#pricing",
    });
    for (const path of ["/games", "/members", "/members/legacy-profile"]) {
      expect(resolveRouteDisposition?.(path), path).toMatchObject({
        disposition: "redirect",
        redirectKind: "private-operational",
        redirectTarget: "/dashboard",
      });
    }
  });

  it.each(["__proto__", "constructor", "toString"])(
    "does not resolve inherited legacy-map key %s as a redirect",
    (slug) => {
      expect(resolveRouteDisposition?.(`/blog/${slug}`)).toMatchObject({
        disposition: "noindex",
      });
    },
  );

  it("promotes only the route shape proven by explicit index evidence", () => {
    expect(
      resolveRouteDisposition?.("/blog/database-approved", {
        indexEvidence: "approved-dynamic-blog",
      }),
    ).toMatchObject({ disposition: "index" });
    expect(
      resolveRouteDisposition?.("/blog/category/server-owners", {
        indexEvidence: "qualified-category-archive",
      }),
    ).toMatchObject({ disposition: "index" });
    expect(
      resolveRouteDisposition?.("/blog/category/server-owners", {
        indexEvidence: "approved-dynamic-blog",
      }),
    ).toMatchObject({ disposition: "noindex" });
    expect(
      resolveRouteDisposition?.("/blog/database-approved", {
        indexEvidence: "qualified-category-archive",
      }),
    ).toMatchObject({ disposition: "noindex" });
  });
});

describe("single-hop localized legacy migration", () => {
  it.each([
    ["/en/pricing", "?x=1", "/plans?x=1"],
    ["/es/pricing", "?x=1", "/plans?x=1"],
    ["/ru/pricing", "?x=1", "/plans?x=1"],
    ["/en/blog/fivem-coach-features", "?ref=old", "/product?ref=old"],
    ["/pt-BR/resources/server-launch-checklist", "?download=1", "/blog/7-day-fivem-server-launch-playbook?download=1"],
    ["/cohort", "?source=old", "/?source=old#pricing"],
    ["/es/games", "?source=old", "/es/dashboard?source=old"],
    ["/fr/members/legacy-profile", "?source=old", "/fr/dashboard?source=old"],
  ] as const)("resolves %s directly to bare English", (pathname, search, location) => {
    expect(resolveLegacyRequest).toBeTypeOf("function");
    if (!resolveLegacyRequest) return;

    expect(resolveLegacyRequest(pathname, search)).toEqual({
      disposition: "redirect",
      location,
      status: 301,
    });
  });

  it("does not treat a canonical internal next-intl destination as legacy", () => {
    expect(resolveLegacyRequest).toBeTypeOf("function");
    if (!resolveLegacyRequest) return;

    expect(resolveLegacyRequest("/en/plans", "?x=1")).toBeUndefined();
  });
});
