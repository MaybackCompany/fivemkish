import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({ usePathname: () => "/school" }));
vi.mock("@/components/header", () => ({ default: () => null }));
vi.mock("@/components/account/MemberShell", () => ({
  MemberShell: ({ children }: { children: unknown }) => children,
}));
vi.mock("@/components/SiteBannerBar", () => ({ SiteBannerBar: () => null }));

import { isSchoolIndexPath } from "@/components/school/SchoolRouteShell";

describe("School public/member shell boundary", () => {
  it.each(["/school", "/school/", "/en/school", "/pt-BR/school/"])(
    "treats %s as the public School entry",
    (pathname) => {
      expect(isSchoolIndexPath(pathname)).toBe(true);
    },
  );

  it.each([
    null,
    "/services",
    "/school/lessons/first-line-of-lua",
    "/en/school/track/server",
    "/pt-BR/school/courses/lua-basics",
  ])("keeps %s outside the public School entry shell", (pathname) => {
    expect(isSchoolIndexPath(pathname)).toBe(false);
  });

  it("keeps the public School footer owned by the route shell", () => {
    const layout = readFileSync(join(process.cwd(), "src/app/[locale]/school/layout.tsx"), "utf8");
    const page = readFileSync(join(process.cwd(), "src/app/[locale]/school/page.tsx"), "utf8");
    const trackPage = readFileSync(
      join(process.cwd(), "src/app/[locale]/school/track/[id]/page.tsx"),
      "utf8",
    );

    expect(layout).toContain("publicFooter={<LandingV3Footer />}");
    expect(layout).not.toContain("landing-v2/landing-v2.css");
    expect(layout).not.toContain('from "@/components/SiteFooter"');
    expect(page).not.toContain('from "@/components/fqs/site-footer"');
    expect(trackPage).not.toContain('from "@/components/fqs/site-footer"');
  });

  it("uses the same canonical public footer for Services", () => {
    const servicesShell = readFileSync(
      join(process.cwd(), "src/app/[locale]/services/PublicServicesShell.tsx"),
      "utf8",
    );

    expect(servicesShell).toContain("<LandingV3Footer />");
    expect(servicesShell).toContain("fcm-marketing-scope");
    expect(servicesShell).not.toContain('from "@/components/SiteFooter"');
  });
});
