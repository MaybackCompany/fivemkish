import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const onboardingRoot = join(process.cwd(), "src/app/[locale]/onboarding");
const page = readFileSync(join(onboardingRoot, "page.tsx"), "utf8");
const client = readFileSync(join(onboardingRoot, "OnboardingClient.tsx"), "utf8");

describe("VIP onboarding call enforcement", () => {
  it("loads the recurring VIP quota on the server and passes it to the wizard", () => {
    expect(page).toContain("getVipCallQuota");
    expect(page).toContain("vipCallQuota={vipCallQuota}");
  });

  it("uses the quota-enforced booking action for VIP while retaining the Enterprise strategy call", () => {
    expect(client).toContain("VipCallBookButton");
    expect(client).toContain("Request your private mentorship call");
    expect(client).toContain("CalBookButton");
    expect(client).toContain("Book your strategy call");
  });
});
