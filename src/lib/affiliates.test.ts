import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  AFFILIATE_COMMISSION_RATE,
  PAYOUT_THRESHOLD_MINOR,
  buildShareTemplates,
  formatEarnings,
  payoutEligibleBucket,
} from "./affiliates";
import { formatMinorUnits } from "./pricing-matrix";

describe("public affiliate acquisition contract", () => {
  it("keeps the approved recurring commission and payout threshold", () => {
    expect(AFFILIATE_COMMISSION_RATE).toBe(0.2);
    expect(PAYOUT_THRESHOLD_MINOR).toBe(5_000);
    expect(payoutEligibleBucket([
      { currency: "EUR", pendingMinor: 5_000, paidMinor: 0 },
    ])).toMatchObject({ currency: "EUR", pendingMinor: 5_000 });
  });

  it("uses current FiveMCoach share copy without changing the referral link", () => {
    const link = "https://fivemcoach.com/?ref=member-code";
    const templates = buildShareTemplates(link);

    expect(templates).toHaveLength(3);
    for (const template of templates) {
      expect(template.text).toContain("FiveMCoach");
      expect(template.text).toContain(link);
      expect(template.text).not.toMatch(/Quasar|7-day system|free VPS/i);
    }
  });

  it("sends affiliate join traffic to the canonical sign-in route", () => {
    const page = readFileSync(
      join(process.cwd(), "src/app/[locale]/(marketing)/affiliates/page.tsx"),
      "utf8",
    );

    expect(page).toContain('localizedPath(locale, "/sign-in")');
    expect(page).toContain("Join or sign in");
    expect(page).toContain("Open dashboard");
    expect(page).toContain('<main id="main-content"');
    expect(page).toContain("session?.user?.id ? dashboardHref : signInHref");
    expect(page).not.toContain("/auth/signin");
  });

  it("uses an explicit zero-value currency without changing the default", () => {
    expect(formatEarnings([], "pendingMinor")).toBe(formatMinorUnits(0, "USD"));
    expect(
      formatEarnings(
        [{ currency: "EUR", pendingMinor: 0, paidMinor: 0 }],
        "pendingMinor",
      ),
    ).toBe(formatMinorUnits(0, "EUR"));
  });

  it("keeps the private dashboard in the member shell with localized recovery", () => {
    const page = readFileSync(
      join(process.cwd(), "src/app/[locale]/affiliates/dashboard/page.tsx"),
      "utf8",
    );
    const client = readFileSync(
      join(
        process.cwd(),
        "src/app/[locale]/affiliates/dashboard/AffiliateDashboardClient.tsx",
      ),
      "utf8",
    );

    expect(page).toContain("callbackUrl=${encodeURIComponent(dashboardPath)}");
    expect(page).not.toContain("checkout-theme.css");
    expect(client).toContain("<MemberShell>");
    expect(client).toContain('id="main-content"');
    expect(client).not.toContain("<Navbar");
    expect(client).not.toContain("co-bg-grid");
  });
});
