import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

describe("analytics privacy disclosure", () => {
  it("names every active analytics provider, attribution storage, and revocation control", () => {
    const privacy = readFileSync(
      "src/app/[locale]/(marketing)/privacy/page.tsx",
      "utf8",
    );

    for (const disclosure of [
      "Google Analytics",
      "Google Tag Manager",
      "PostHog",
      "Opinly",
      "qu_ft",
      "qu_ref",
      "PrivacyConsentControls",
    ]) {
      expect(privacy).toContain(disclosure);
    }
  });

  it("discloses providers in every consent-banner locale", () => {
    for (const locale of ["en", "es", "fr", "de", "pt-BR"]) {
      const messages = readFileSync(`src/messages/${locale}.json`, "utf8");
      for (const provider of ["Google Analytics", "Google Tag Manager", "PostHog", "Opinly"]) {
        expect(messages).toContain(provider);
      }
    }
  });
});
