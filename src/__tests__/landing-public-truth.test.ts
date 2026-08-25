import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  CLIENT_MESSAGE_SELECTION,
  projectClientMessages,
} from "@/lib/client-messages";

const ROOT = process.cwd();
const read = (path: string) => readFileSync(join(ROOT, path), "utf8");
const locales = ["en", "es", "fr"] as const;
const allLocales = ["en", "es", "fr", "de", "pt-BR"] as const;

describe("active landing offer truth", () => {
  it("uses Membership, VIP and Enterprise in every active translated surface", () => {
    for (const locale of locales) {
      const messages = JSON.parse(read(`src/messages/${locale}.json`));
      const activeCopy = [
        ...Object.values(messages.faq.items).slice(0, 8),
        ...Object.values(messages.faq.answers).slice(0, 8),
        messages.onboarding.steps.step4.body,
        messages.vsl.chapters.fast.desc,
        messages.vsl.chapters.join.desc,
        messages.teamPartner.subheading,
        messages.teamPartner.media.sub,
        messages.finalCta.body,
      ].join("\n");

      expect(activeCopy).toContain("Membership");
      expect(activeCopy).toContain("VIP");
      expect(activeCopy).toContain("Enterprise");
      expect(activeCopy).not.toMatch(/\bBuilder\b|\bElite\b|FiveM AI/);
    }
  });

  it("keeps the public FAQ aligned with the current offer in every supported locale", () => {
    for (const locale of allLocales) {
      const messages = JSON.parse(read(`src/messages/${locale}.json`));
      const faqCopy = [
        ...Object.values(messages.faq.items).slice(0, 8),
        ...Object.values(messages.faq.answers).slice(0, 8),
      ].join("\n");

      expect(faqCopy).toContain("Membership");
      expect(faqCopy).toContain("VIP");
      expect(faqCopy).toContain("Enterprise");
      expect(faqCopy).not.toMatch(/\bBuilder\b|\bElite\b|FiveM AI/);
    }
  });

  it("does not leave active indexed content pointing at the removed PlanFinder anchor", () => {
    const files = [
      "src/content/roadmap.ts",
      "src/lib/blog-qa.ts",
      "src/app/[locale]/LandingPage.tsx",
      "src/components/landing-v3/LandingV3Footer.tsx",
    ];

    for (const file of files) expect(read(file), file).not.toContain("#get-plan");
  });

  it("projects only messages required by mounted client components", () => {
    expect(CLIENT_MESSAGE_SELECTION).toEqual({
      checkup: true,
      cookieConsent: true,
      guarantee: ["xray"],
      landingNav: ["language", "selectLanguage"],
      landingV3: [
        "capabilities",
        "ecosystem",
        "faq",
        "final",
        "hero",
        "immediateProof",
        "journey",
        "logoCloud",
        "method",
        "pricing",
        "problem",
        "supportLevels",
        "testimonials",
        "trust",
      ],
    });

    const forbidden =
      /120\+|97 lessons|same team|team behind|Tebex Legends|six[- ]time|60[,.]?000|30[,.]?000|Ship It Guarantee|2[- ]minute|two-minute|2 minutos|2 minutes|2-minuten|dos minutos|deux minutes|zwei Minuten|dois minutos|already solved what|already shipped what|ya resolvieron|ya publicó|déjà résolu|déjà publié|bereits gelöst|bereits veröffentlicht|já resolveram|já publicou/i;

    for (const locale of allLocales) {
      const messages = JSON.parse(read(`src/messages/${locale}.json`));
      const projected = projectClientMessages(messages);
      expect(Object.keys(projected)).toEqual(Object.keys(CLIENT_MESSAGE_SELECTION));
      expect(JSON.stringify(projected), locale).not.toMatch(forbidden);
    }

    const layout = read("src/app/[locale]/layout.tsx");
    expect(layout).toContain("projectClientMessages(await getMessages())");
    expect(layout).not.toContain("CLIENT_MESSAGE_NAMESPACES");
  });

  it("does not publish an unledgered Quasar operator relationship", () => {
    const activeSources = [
      "src/components/description-list-7.tsx",
      "src/components/landing-v3/conversion-copy.ts",
      "src/app/[locale]/(marketing)/server-xray/page.tsx",
    ].map(read).join("\n");

    expect(activeSources).not.toMatch(/same team|team behind Quasar/i);

    for (const locale of allLocales) {
      const messages = JSON.parse(read(`src/messages/${locale}.json`));
      expect(messages.landingV3.tour.galleryBody, locale).not.toMatch(
        /same team|team behind|ecosystem behind/i,
      );
      expect(messages.landingV3.proof.authorityAria, locale).not.toMatch(/Quasar/i);
      expect(messages.landingV3.proof.metrics.awards, locale).not.toMatch(/Tebex|award|recognition/i);
      expect(messages.landingV3.proof.attribution, locale).not.toMatch(/Quasar/i);
    }
  });
});
