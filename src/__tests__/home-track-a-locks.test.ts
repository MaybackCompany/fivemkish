import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { pageMeta } from "@/lib/page-meta-i18n";

const ROOT = join(__dirname, "..");
const read = (relativePath: string): string =>
  readFileSync(join(ROOT, relativePath), "utf8");

const CONTENT_LOCALES = ["en", "es", "fr"] as const;
const META_LOCALES = ["en", "es", "fr", "de", "pt-BR"] as const;

const RETENTION_OR_UNSCOPED_DELIVERY = [
  /players? (?:stay|stays|quit|quits|come back)/i,
  /keeping players/i,
  /jugadores? (?:se qued|no abandon|vuelv)/i,
  /reteniendo jugadores/i,
  /joueurs? (?:rest|ne quitt|revien)/i,
  /retenir les joueurs/i,
  /(?:about|around|unos|environ) 14 (?:days|d[ií]as|jours)/i,
];

function messages(locale: (typeof CONTENT_LOCALES)[number]) {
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
      "When the first three layers are not enough, bring the context to the expert support included in your plan.",
    );

    for (const locale of CONTENT_LOCALES) {
      const body = messages(locale).onboarding.steps.step4.body as string;
      expect(forbiddenCopy(body), `${locale}: ${body}`).toBeNull();
    }
  });

  it("keeps home metadata aligned with the live membership homepage", () => {
    for (const locale of META_LOCALES) {
      const meta = pageMeta("/", locale);
      expect(forbiddenCopy(`${meta.title} ${meta.description} ${meta.ogDescription}`)).toBeNull();
      expect(meta.title).not.toMatch(/Server X-Ray/i);
    }

    expect(pageMeta("/", "en").title).toBe(
      "FiveMCoach | Learn FiveM, Build Servers & Get Expert Help",
    );
    expect(pageMeta("/", "en").description).toBe(
      "Learn FiveM development, build or improve your server, get AI answers to routine questions, and use private advisory or scoped implementation when needed.",
    );
    expect(new Set(META_LOCALES.map((locale) => pageMeta("/", locale).title)).size).toBe(
      META_LOCALES.length,
    );
  });

  it("keeps the server-owner hero and metadata free of retention and unscoped timing", () => {
    for (const locale of CONTENT_LOCALES) {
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
