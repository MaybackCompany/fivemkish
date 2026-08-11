import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { pageMeta } from "@/lib/page-meta-i18n";

const ROOT = join(__dirname, "..");
const read = (relativePath: string): string =>
  readFileSync(join(ROOT, relativePath), "utf8");

const LOCALES = ["en", "es", "fr"] as const;

const RETENTION_OR_UNSCOPED_DELIVERY = [
  /players? (?:stay|stays|quit|quits|come back)/i,
  /keeping players/i,
  /jugadores? (?:se qued|no abandon|vuelv)/i,
  /reteniendo jugadores/i,
  /joueurs? (?:rest|ne quitt|revien)/i,
  /retenir les joueurs/i,
  /(?:about|around|unos|environ) 14 (?:days|d[ií]as|jours)/i,
];

function messages(locale: (typeof LOCALES)[number]) {
  return JSON.parse(read(`messages/${locale}.json`));
}

function forbiddenCopy(text: string): RegExp | null {
  return RETENTION_OR_UNSCOPED_DELIVERY.find((pattern) => pattern.test(text)) ?? null;
}

describe("Track A homepage lock fixes", () => {
  it("removes both sticky CTAs from the live LandingV2 composition", () => {
    const source = read("components/landing-v2/LandingV2.tsx");
    expect(source).not.toMatch(/<StickyBuyBar\b/);
    expect(source).not.toMatch(/<MobileStickyCTA\b/);
  });

  it("uses the approved onboarding handoff and keeps its translations outcome-neutral", () => {
    expect(messages("en").onboarding.steps.step4.body).toBe(
      "Stable, tested, and ready before you go public. What happens after launch is yours.",
    );

    for (const locale of LOCALES) {
      const body = messages(locale).onboarding.steps.step4.body as string;
      expect(forbiddenCopy(body), `${locale}: ${body}`).toBeNull();
    }
  });

  it("keeps home metadata aligned with the live pre-X-Ray homepage", () => {
    for (const locale of LOCALES) {
      const meta = pageMeta("/", locale);
      expect(forbiddenCopy(`${meta.title} ${meta.description} ${meta.ogDescription}`)).toBeNull();
      expect(meta.title).not.toMatch(/Server X-Ray/i);
    }

    expect(pageMeta("/", "en").title).toContain("FiveM Server Live and Stable");
    expect(pageMeta("/", "en").description).toContain("free Server Checkup");
  });

  it("keeps the server-owner hero and metadata free of retention and unscoped timing", () => {
    for (const locale of LOCALES) {
      const catalog = messages(locale);
      const meta = pageMeta("/for/server-owners", locale);
      const copy = [
        catalog.forServerOwners.heroTitle,
        catalog.forServerOwners.heroSubtitle,
        meta.title,
        meta.description,
        meta.ogDescription,
      ].join(" ");
      expect(forbiddenCopy(copy), `${locale}: ${copy}`).toBeNull();
    }
  });

  it("locks the homepage-facing pricing axis to who does the fixing", () => {
    const en = messages("en");
    expect(en.pricingPaths.heading).toBe("After the X-Ray: who does the fixing?");
    expect(en.pricingPaths.plans.learn.outcome).toBe("You do it, with the system.");
  });
});

