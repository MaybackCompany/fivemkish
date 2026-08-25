import { createElement, type ComponentType, type PropsWithChildren } from "react";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import { NextIntlClientProvider } from "next-intl";
import { describe, expect, it } from "vitest";
import { CheckoutProofBlock } from "@/components/checkout/CheckoutProofBlock";
import StatsSix from "@/components/stats-6";
import {
  PUBLISHED_STATIC_TESTIMONIALS,
  TESTIMONIAL_EVIDENCE_ARTIFACTS,
  resolvePublishedTestimonials,
  testimonialEvidenceMatches,
} from "@/data/testimonials";
import * as brand from "@/lib/brand";
import { PUBLIC_PLAN_PAGES } from "@/lib/offer-pages";
import messages from "@/messages/en.json";

const TestIntlProvider = NextIntlClientProvider as ComponentType<
  PropsWithChildren<{ locale: "en"; messages: typeof messages }>
>;

describe("clean-launch commercial claims", () => {
  it("keeps approved evidence records behind every quantified launch claim", () => {
    const evidence = (brand as typeof brand & {
      PUBLIC_CLAIM_EVIDENCE?: Record<string, {
        approved: boolean;
        sourceUrl: string;
        attribution: string;
      }>;
    }).PUBLIC_CLAIM_EVIDENCE;

    expect(evidence).toBeDefined();
    expect(Object.values(evidence ?? {})).not.toHaveLength(0);
    expect(Object.values(evidence ?? {}).every((item) => item.approved && item.sourceUrl)).toBe(true);
    for (const plan of Object.values(PUBLIC_PLAN_PAGES)) {
      expect(plan).toHaveProperty("evidenceIds");
      for (const id of (plan as typeof plan & { evidenceIds?: string[] }).evidenceIds ?? []) {
        expect(evidence).toHaveProperty(id);
      }
    }
    expect(Object.keys(evidence ?? {}).filter((id) => id.startsWith("testimonial-"))).toEqual([]);
  });

  it("does not let constructed testimonial IDs stand in for a declared evidence artifact", () => {
    expect(
      resolvePublishedTestimonials([
        {
          quote: "A plausible but unsupported customer quote.",
          name: "Example Customer",
          role: "Server Owner",
          avatar: "/brand/fivemcoach/mark-dark.png",
          evidenceId: "testimonial-truthy-but-unresolved",
        },
      ]),
    ).toEqual([]);
    expect(PUBLISHED_STATIC_TESTIMONIALS).toHaveLength(14);
    expect(PUBLISHED_STATIC_TESTIMONIALS.map(({ name }) => name)).toEqual(
      expect.arrayContaining(["ReemExtreme", "TeeLee", "Tom", "Yomorei", "Brice", "IC3 Roleplay"]),
    );
  });

  it("binds every restored review to its exact owner-approved wording", () => {
    for (const testimonial of PUBLISHED_STATIC_TESTIMONIALS) {
      const evidence = TESTIMONIAL_EVIDENCE_ARTIFACTS[testimonial.evidenceId];
      expect(testimonialEvidenceMatches(testimonial, evidence)).toBe(true);
      expect(evidence.contentSha256).toBe(
        createHash("sha256").update(testimonial.quote).digest("hex"),
      );
      expect(evidence.consentReference).toBe(
        "owner-directive:2026-08-20:restore-legitimate-reviews",
      );
    }
  });

  it("requires exact wording plus source and consent provenance in an evidence artifact", () => {
    const testimonial = {
      quote: "Exact approved wording.",
      name: "Example Customer",
      role: "Server Owner",
      avatar: "/brand/fivemcoach/mark-dark.png",
      evidenceId: "testimonial-fixture",
    };
    const artifact = {
      evidenceId: "testimonial-fixture",
      attribution: "Example Customer",
      exactApprovedWording: "Exact approved wording.",
      sourceReference: "private-record:source-1",
      consentReference: "private-record:consent-1",
      contentSha256: "a".repeat(64),
    };

    expect(testimonialEvidenceMatches(testimonial, artifact)).toBe(true);
    expect(testimonialEvidenceMatches(testimonial, { ...artifact, exactApprovedWording: "Edited wording." })).toBe(false);
    expect(testimonialEvidenceMatches(testimonial, { ...artifact, sourceReference: "" })).toBe(false);
    expect(testimonialEvidenceMatches(testimonial, { ...artifact, consentReference: "" })).toBe(false);
    expect(testimonialEvidenceMatches(testimonial, { ...artifact, contentSha256: "truthy-id" })).toBe(false);
  });

  it("renders the landing proof from the offer contract with a plan-details destination", () => {
    const html = renderToStaticMarkup(
      createElement(
        TestIntlProvider,
        { locale: "en", messages },
        createElement(StatsSix),
      ),
    );

    expect(html).toContain("2 paths");
    expect(html).toContain("3 levels");
    expect(html).not.toContain('href="/plans"');
    expect(html).not.toContain("Source:");
    expect(html).toContain("Last night I had my 2nd 1-on-1");
    expect(html).toContain('data-evidence-id="testimonial-teelee"');
    expect(html).not.toContain('data-proof-state="withheld"');
    expect(html).not.toMatch(/2,500\+|8 years|60,?000|30,?000|6[×x]\s*Tebex/i);
  });

  it("withholds unsupported legacy customer proof at the point of sale", () => {
    const html = renderToStaticMarkup(createElement(CheckoutProofBlock));

    expect(html).toContain("No static customer quotes are published at checkout");
    expect(html).not.toMatch(/TeeLee|Yomorei|5\.0|five[- ]star/i);
  });

  it("does not promise unsupported testimonial conversion or renewal credits", () => {
    const copy = [
      readFileSync("src/app/[locale]/share-your-win/page.tsx", "utf8"),
      readFileSync("src/lib/email/campaigns.ts", "utf8"),
    ].join("\n");

    expect(copy).not.toMatch(/converts? 3-5 new members/i);
    expect(copy).not.toMatch(/credit your next monthly renewal|free month credit|one month free on us/i);
  });

  it("does not keep obsolete testimonial-withholding copy on the active landing", () => {
    const source = readFileSync("src/components/expandable-features-7.tsx", "utf8");

    expect(source).toContain('evidenceId === \'testimonial-cryvie\'');
    expect(source).toContain("SERVER_OWNER_TESTIMONIAL.quote");
    expect(source).toContain("FEATURED_TESTIMONIALS[2].quote");
    expect(source).not.toMatch(/Customer proof stays unpublished|New member stories can appear/i);
  });
});
