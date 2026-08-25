import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const source = (path: string) => readFileSync(join(process.cwd(), path), "utf8");

describe("route recovery and editorial UX contracts", () => {
  it("routes public, reusable and private errors through the shared recovery screen", () => {
    for (const path of [
      "src/app/error.tsx",
      "src/app/global-error.tsx",
      "src/components/ui/ErrorBoundary.tsx",
      "src/app/[locale]/admin/error.tsx",
      "src/app/[locale]/classroom/error.tsx",
    ]) {
      expect(source(path), path).toContain("RouteRecoveryScreen");
    }
  });

  it("keeps Solutions routes clickable and Services qualification-first", () => {
    const solutions = source("src/components/offers/PublicHubPage.tsx");
    const services = source("src/app/[locale]/services/ServicesClient.tsx");
    const packages = source("src/app/[locale]/services/BuildPackagesBuy.tsx");

    expect(solutions).toContain("infoCardLink");
    expect(services).toContain("packages={BUILD_PACKAGES}");
    expect(services).toContain("QualificationCatalog");
    expect(services).toContain("services=${encodeURIComponent(selectedSlugs.join");
    expect(packages).toContain("onToggle(serviceSlug)");
    expect(packages).not.toContain("/checkout");
  });

  it("keeps School branded, education-specific and wired to the canonical promotion", () => {
    const locked = source("src/components/access/LockedModule.tsx");
    const upsell = source("src/components/access/UpsellBanner.tsx");

    expect(locked).toContain("FiveMCoachLogo");
    expect(locked).toContain("GraduationCap");
    expect(upsell).toContain("GraduationCap");
    expect(upsell).toContain("promo=SCHOOL15");
    expect(upsell).toContain("Read free guides");
    expect(upsell).not.toContain("Sparkles");
  });

  it("caps Checkup at the Landing V3 display scale and keeps a white light canvas", () => {
    const css = source("src/app/[locale]/(marketing)/Diagnostics.module.css");

    expect(css).toContain("--bg: var(--fcm-canvas, #fff)");
    expect(css).toContain("font-size: clamp(40px, 4.5vw, 52px)");
    expect(css).toContain("prefers-reduced-motion: reduce");
  });
});
