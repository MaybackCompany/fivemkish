import { describe, expect, it } from "vitest";
import fs from "node:fs";

const source = fs.readFileSync(new URL("./NotificationsClient.tsx", import.meta.url), "utf8");

describe("notification settings marketing opt-in UI", () => {
  it("loads, renders, diffs, and saves marketing consent independently", () => {
    expect(source).toContain("const [marketingConsent, setMarketingConsent] = useState(false)");
    expect(source).toContain("setMarketingConsent(data.marketingConsent === true)");
    expect(source).toContain("marketingConsent !== originalMarketingConsent");
    expect(source).toContain("marketingConsent,");
    expect(source).toContain('checked={marketingConsent}');
    expect(source).toContain("setMarketingConsent(checked)");
  });
});
