import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { publicNavigationDestinations } from "@/lib/marketing-navigation";

const ROOT = join(__dirname, "../..");

function source(relativePath: string): string {
  return readFileSync(join(ROOT, relativePath), "utf8");
}

function stringArray(file: string, name: string): string[] {
  const body = source(file).match(new RegExp(`const ${name} = \\[([\\s\\S]*?)\\];`))?.[1] ?? "";
  return [...body.matchAll(/["']([^"']+)["']/g)].map((match) => match[1]);
}

describe("canonical public URL graph", () => {
  it("keeps authored lesson links inside the school namespace", () => {
    const lessonDir = join(ROOT, "src/content/lessons");
    const lessons = readdirSync(lessonDir)
      .filter((name) => name.endsWith(".mdx"))
      .map((name) => readFileSync(join(lessonDir, name), "utf8"));

    expect(lessons.some((lesson) => lesson.includes("/school/lessons/"))).toBe(true);
    expect(lessons.filter((lesson) => /(?<!\/school)\/lessons\//.test(lesson))).toEqual([]);
    expect(lessons.filter((lesson) => lesson.includes("/school/school/lessons/"))).toEqual([]);
  });

  it("redirects retired acquisition pages directly to surviving canonicals", () => {
    const redirects = source("src/lib/legacy-redirects.ts");

    expect(redirects).toContain('"/launch-checklist": "/blog/7-day-fivem-server-launch-playbook"');
    expect(redirects).toContain('"/learn/qbcore-vs-qbox-vs-esx": "/blog/qbcore-vs-qbox-vs-esx-framework-fit"');
    expect(redirects).toContain('"/company-information": "/about"');
    expect(redirects).not.toContain('"/about":');
    expect(redirects).not.toContain('"/partners":');
    expect(redirects).not.toContain('"/careers":');
    expect(redirects).not.toContain('"/socials":');
    expect(redirects).not.toContain('"/benefits": "/pricing"');
    expect(redirects).not.toContain('"/affiliates":');
    expect(redirects).not.toContain('"/contact":');
  });

  it("keeps public acquisition pages open while affiliate metrics stay private", () => {
    const registry = source("src/lib/public-routes.ts");
    const dashboard = source("src/app/[locale]/affiliates/dashboard/page.tsx");

    expect(registry).toContain('"/affiliates"');
    expect(registry).toContain('"/contact"');
    expect(registry).toContain('"/affiliates/dashboard*"');
    expect(dashboard).toContain('redirect(`${localePathPrefix(locale)}/affiliates`)');
    expect(dashboard).not.toContain("/auth/signin?callbackUrl=");
  });

  it("keeps the canonical public header destinations and mobile recovery behavior", () => {
    const header = source("src/components/header.tsx");

    expect(publicNavigationDestinations()).toEqual(expect.arrayContaining([
      "/product",
      "/school",
      "/solutions",
      "/services",
      "/for/tebex-sellers",
      "/for/existing-servers",
      "/plans",
      "/plans/membership",
      "/plans/vip",
      "/plans/enterprise",
      "/about",
      "/authors",
      "/partners",
      "/careers",
      "/socials",
      "/blog",
      "/customer-stories",
    ]));
    expect(header).toContain("PUBLIC_NAVIGATION");
    expect(header).toContain('aria-label="Primary navigation"');

    expect(header).toContain("document.body.style.overflow = 'hidden'");
    expect(header).toContain("event.key === 'Escape'");
    expect(header).toContain("event.key !== 'Tab'");
    expect(header).toContain("mobileMenuButtonRef.current?.focus()");
    expect(header).toContain('aria-controls="public-mobile-navigation"');
  });

  it("does not interpolate the retired default-locale prefix in public templates", () => {
    const templates = [
      "src/app/[locale]/(marketing)/blog/[slug]/page.tsx",
      "src/app/[locale]/(marketing)/blog/authors/[slug]/page.tsx",
      "src/app/[locale]/(marketing)/blog/category/[slug]/page.tsx",
    ];

    for (const file of templates) {
      expect(source(file)).not.toMatch(/`\/\$\{rawLocale\}/);
    }
  });

  it("keeps the school toolbox link and historical lesson redirect canonical", () => {
    expect(source("src/app/[locale]/school/page.tsx")).toContain('href: "/school/toolbox"');
    const redirects = source("src/lib/legacy-redirects.ts");
    expect(redirects).toContain('sourcePrefix: "/lessons/"');
    expect(redirects).toContain('targetPrefix: "/school/lessons/"');
  });

  it("seeds SEO audits and performance checks with bare English routes", () => {
    for (const name of [
      "wwwRedirectPaths",
      "corePaths",
      "utilityPaths",
      "legacyPaths",
      "gonePaths",
      "requiredNavPaths",
    ]) {
      expect(stringArray("scripts/seo-audit.mjs", name).filter((route) => /^\/en(?:\/|$)/.test(route))).toEqual([]);
    }
    expect(stringArray("scripts/seo-audit.mjs", "gonePaths")).toEqual([
      "/blog/qbcore-server-setup-guide",
      "/blog/how-to-install-txadmin-fivem",
    ]);
    expect(stringArray("scripts/seo-performance.mjs", "routes").filter((route) => /^\/en(?:\/|$)/.test(route))).toEqual([]);
    expect(source("scripts/seo-crawl.mjs")).toContain('const root = `${productionOrigin}/`;');
  });
});
