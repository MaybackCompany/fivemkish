// @vitest-environment jsdom

import React from "react";
import { readFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { PUBLIC_PLAN_PAGES } from "@/lib/offer-pages";
import { offerPlan } from "./offer-v3";
import { hubPageSchemas } from "@/lib/offer-page-seo";
import { PUBLIC_HUB_PAGES } from "@/lib/public-hubs";
import de from "@/messages/de.json";
import en from "@/messages/en.json";
import es from "@/messages/es.json";
import fr from "@/messages/fr.json";
import ptBR from "@/messages/pt-BR.json";

const state = vi.hoisted(() => ({ locale: "en" }));
const messages = { en, es, fr, de, "pt-BR": ptBR } as const;

vi.mock("next-intl", () => ({
  useLocale: () => state.locale,
  useTranslations: (namespace: string) => (key: string, values?: Record<string, unknown>) => {
    const value = `${namespace}.${key}`.split(".").reduce<unknown>((node, part) =>
      node && typeof node === "object" ? (node as Record<string, unknown>)[part] : undefined,
    messages[state.locale as keyof typeof messages]);
    if (typeof value !== "string") return key;
    return Object.entries(values ?? {}).reduce((copy, [name, replacement]) =>
      copy.replace(`{${name}}`, String(replacement)), value);
  },
}));
vi.mock("motion/react", async (importOriginal) => ({
  ...(await importOriginal<typeof import("motion/react")>()),
  useInView: () => true,
}));
vi.mock("./ExpandableDestinationLink", () => ({
  ExpandableDestinationLink: ({ href, children, destination, ...props }: React.AnchorHTMLAttributes<HTMLAnchorElement> & { destination?: string }) => {
    void destination;
    return <a href={href} {...props}>{children}</a>;
  },
}));

import { PricingV3 } from "./PricingV3";

describe("Pricing V3 canonical public contract", () => {
  it("renders canonical offer names in every locale while descriptive copy stays localized", () => {
    for (const locale of Object.keys(messages)) {
      state.locale = locale;
      const html = renderToStaticMarkup(<PricingV3 />);
      expect(html).toContain(PUBLIC_PLAN_PAGES.membership.publicName);
      expect(html).toContain(PUBLIC_PLAN_PAGES.vip.publicName);
      expect(html).toContain(PUBLIC_PLAN_PAGES.enterprise.publicName);
      expect(html).toContain(messages[locale as keyof typeof messages].landingV3.pricing.title);
      expect(html).toContain(messages[locale as keyof typeof messages].landingV3.final.primary);
      expect(html).not.toMatch(/>Builder<|>Elite</);
    }
  });

  it("renders no Membership benefit outside the canonical feature contract", () => {
    state.locale = "en";
    const host = document.createElement("div");
    host.innerHTML = renderToStaticMarkup(<PricingV3 />);
    const visibleBenefits = [...host.querySelectorAll('[data-plan="membership"] li > span:last-child')]
      .map((node) => node.textContent?.trim())
      .filter((value): value is string => Boolean(value));

    expect(visibleBenefits.length).toBeGreaterThan(0);
    expect(visibleBenefits.every((benefit) => PUBLIC_PLAN_PAGES.membership.features.includes(benefit))).toBe(true);
  });

  it("keeps monthly and annual Membership on the same delivered feature set", () => {
    const membership = offerPlan("membership");
    const monthly = membership.benefitKeysByPeriod?.monthly;
    const annual = membership.benefitKeysByPeriod?.annual;

    expect(annual).toEqual(monthly);
    expect(annual).not.toContain("advancedUpfront");
    expect(PUBLIC_PLAN_PAGES.membership.features.join(" ")).not.toMatch(
      /annual members|advanced playbooks/i,
    );
  });

  it("keeps every locale on the same five Membership benefit keys", () => {
    const expected = ["paths", "playbooks", "learning", "community", "support"];
    for (const localeMessages of Object.values(messages)) {
      expect(Object.keys(localeMessages.landingV3.pricing.plans.membership.benefits).sort()).toEqual(
        [...expected].sort(),
      );
    }
  });

  it("labels the Enterprise destination as qualification-first in every locale", () => {
    const expected = {
      en: "Check Enterprise fit",
      es: "Comprobar encaje Enterprise",
      fr: "Vérifier l’adéquation Enterprise",
      de: "Enterprise-Eignung prüfen",
      "pt-BR": "Verificar compatibilidade com Enterprise",
    } as const;

    for (const locale of Object.keys(messages) as Array<keyof typeof messages>) {
      state.locale = locale;
      const host = document.createElement("div");
      host.innerHTML = renderToStaticMarkup(<PricingV3 />);
      const cta = host.querySelector<HTMLAnchorElement>('[data-plan="enterprise"] a');

      expect(cta?.textContent?.trim(), locale).toBe(expected[locale]);
      expect(cta?.getAttribute("href"), locale).toContain("/apply?offer=enterprise");
      expect(cta?.textContent, locale).not.toMatch(/book|reservar|réserver|buchen|agendar/i);
    }
  });

  it("renders the answer passage targeted by the Plans page schema", () => {
    state.locale = "en";
    const html = renderToStaticMarkup(<PricingV3 pageHeading />);

    expect(JSON.stringify(hubPageSchemas(PUBLIC_HUB_PAGES.plans))).toContain(
      "[data-answer-first]",
    );
    expect(html).toContain("data-answer-first");
    expect(html).toContain('<h1 id="lv3-pricing-title">');
  });

  it("keeps the featured plan and every pricing CTA on explicit contrast tokens", () => {
    const v3Css = readFileSync("src/components/landing-v3/landing-v3.css", "utf8");
    const landingCss = readFileSync("src/components/landing-v2/landing-v2.css", "utf8");

    expect(v3Css).toContain(".lv3-price-card--featured { position: relative; border-color: var(--accent-line); background: var(--surface); color: var(--text);");
    expect(v3Css).toContain(".lv3-price-card--featured .lv3-button { color: var(--accent-ink);");
    expect(v3Css).toContain(".lv3-price-card .lv3-button > span");
    expect(landingCss).not.toContain(":is(.lv3-price-card, .lv3-capability-card) :is(p, span, li)");
  });
});
