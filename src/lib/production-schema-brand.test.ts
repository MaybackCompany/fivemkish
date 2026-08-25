import { describe, expect, it } from "vitest";

import {
  ORGANIZATION_SCHEMA,
  WEBSITE_SCHEMA,
} from "@/components/seo/SiteSchema";
import {
  BRAND_NAME,
  ORG_ALTERNATE_NAMES,
  WEBSITE_ALTERNATE_NAMES,
} from "@/lib/brand";

describe("active production schema identity", () => {
  it("uses FiveMCoach as the active Organization and WebSite name", () => {
    expect(BRAND_NAME).toBe("FiveMCoach");
    expect(ORGANIZATION_SCHEMA.name).toBe("FiveMCoach");
    expect(WEBSITE_SCHEMA.name).toBe("FiveMCoach");
  });

  it("keeps the spaced spelling as a co-reference without active Quasar aliases", () => {
    expect(ORG_ALTERNATE_NAMES).toContain("FiveM Coach");
    expect(WEBSITE_ALTERNATE_NAMES).toContain("FiveM Coach");

    const activeIdentity = JSON.stringify({
      organization: ORGANIZATION_SCHEMA,
      website: WEBSITE_SCHEMA,
    });
    expect(activeIdentity).not.toContain("FiveM Coach by Quasar");
    expect(activeIdentity).not.toContain("Quasar University");
    expect(activeIdentity).not.toContain("Quasar Academy");
    expect(activeIdentity).not.toContain("quasaruniversity.com");
    expect(activeIdentity).not.toContain("quasaracademy.dev");
  });
});
