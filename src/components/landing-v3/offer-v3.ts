import { PUBLIC_PLAN_PAGES } from "@/lib/offer-pages";

export type OfferV3PlanId = "membership" | "vip" | "enterprise";
export type OfferV3BillingPeriod = "monthly" | "annual";

export interface OfferV3Price {
  amountMinor: number | null;
  cadence: OfferV3BillingPeriod | "custom";
  equivalentMonthlyMinor?: number;
  savingMinor?: number;
}

export interface OfferV3Plan {
  id: OfferV3PlanId;
  publicName: (typeof PUBLIC_PLAN_PAGES)[OfferV3PlanId]["publicName"];
  path: (typeof PUBLIC_PLAN_PAGES)[OfferV3PlanId]["path"];
  prices: Partial<Record<OfferV3BillingPeriod, OfferV3Price>>;
  benefitKeys: readonly string[];
  benefitKeysByPeriod?: Partial<Record<OfferV3BillingPeriod, readonly string[]>>;
  eyebrowKeyByPeriod?: Partial<Record<OfferV3BillingPeriod, string>>;
  positioningKeyByPeriod?: Partial<Record<OfferV3BillingPeriod, string>>;
  supportingKeyByPeriod?: Partial<Record<OfferV3BillingPeriod, string>>;
  decisionKeyByPeriod?: Partial<Record<OfferV3BillingPeriod, string>>;
  ctaKeyByPeriod?: Partial<Record<OfferV3BillingPeriod, string>>;
  badgeKeyByPeriod?: Partial<Record<OfferV3BillingPeriod, string>>;
  boundaryKeys: readonly string[];
  previewDestination: Partial<Record<OfferV3BillingPeriod, string>> & { custom?: string };
}

export interface LandingOfferV3 {
  plans: readonly OfferV3Plan[];
  defaultPeriod: OfferV3BillingPeriod;
}

export const LANDING_OFFER_V3: LandingOfferV3 = {
  defaultPeriod: "annual",
  plans: [
    {
      id: "membership",
      publicName: PUBLIC_PLAN_PAGES.membership.publicName,
      path: PUBLIC_PLAN_PAGES.membership.path,
      prices: {
        monthly: { amountMinor: PUBLIC_PLAN_PAGES.membership.price?.monthlyMinor ?? null, cadence: "monthly" },
        annual: {
          amountMinor: PUBLIC_PLAN_PAGES.membership.price?.annualMinor ?? null,
          cadence: "annual",
          equivalentMonthlyMinor: PUBLIC_PLAN_PAGES.membership.price?.annualEquivalentMonthlyMinor,
          savingMinor: PUBLIC_PLAN_PAGES.membership.price?.annualSavingMinor,
        },
      },
      benefitKeys: [],
      benefitKeysByPeriod: {
        monthly: ["paths", "playbooks", "learning", "community", "support"],
        annual: ["paths", "playbooks", "learning", "community", "support"],
      },
      eyebrowKeyByPeriod: { monthly: "monthly", annual: "annual" },
      positioningKeyByPeriod: { monthly: "monthly", annual: "annual" },
      supportingKeyByPeriod: { monthly: "monthly", annual: "annual" },
      decisionKeyByPeriod: { monthly: "monthly", annual: "annual" },
      ctaKeyByPeriod: { monthly: "monthly", annual: "annual" },
      badgeKeyByPeriod: { annual: "bestValue" },
      boundaryKeys: [],
      previewDestination: {
        monthly: PUBLIC_PLAN_PAGES.membership.monthlyDestination,
        annual: PUBLIC_PLAN_PAGES.membership.annualDestination,
      },
    },
    {
      id: "vip",
      publicName: PUBLIC_PLAN_PAGES.vip.publicName,
      path: PUBLIC_PLAN_PAGES.vip.path,
      prices: {
        monthly: { amountMinor: PUBLIC_PLAN_PAGES.vip.price?.monthlyMinor ?? null, cadence: "monthly" },
        annual: {
          amountMinor: PUBLIC_PLAN_PAGES.vip.price?.annualMinor ?? null,
          cadence: "annual",
          equivalentMonthlyMinor: PUBLIC_PLAN_PAGES.vip.price?.annualEquivalentMonthlyMinor,
          savingMinor: PUBLIC_PLAN_PAGES.vip.price?.annualSavingMinor,
        },
      },
      benefitKeys: ["everything", "onboarding", "roadmap", "calls", "reviews", "priority", "context", "accountability"],
      eyebrowKeyByPeriod: { monthly: "vip", annual: "vip" },
      positioningKeyByPeriod: { monthly: "vip", annual: "vip" },
      supportingKeyByPeriod: { monthly: "vip", annual: "vip" },
      decisionKeyByPeriod: { monthly: "vip", annual: "vip" },
      ctaKeyByPeriod: { monthly: "vip", annual: "vip" },
      badgeKeyByPeriod: { monthly: "personalGuidance", annual: "personalGuidance" },
      boundaryKeys: ["noRollover", "implementation"],
      previewDestination: {
        monthly: PUBLIC_PLAN_PAGES.vip.monthlyDestination,
        annual: PUBLIC_PLAN_PAGES.vip.annualDestination,
      },
    },
    {
      id: "enterprise",
      publicName: PUBLIC_PLAN_PAGES.enterprise.publicName,
      path: PUBLIC_PLAN_PAGES.enterprise.path,
      prices: {},
      benefitKeys: ["tebexWebsite", "fivemServer", "installDebug", "scriptCreation", "discordCreation"],
      boundaryKeys: ["scope"],
      previewDestination: { custom: PUBLIC_PLAN_PAGES.enterprise.customDestination },
    },
  ],
};

export function offerPlan(id: OfferV3PlanId): OfferV3Plan {
  const plan = LANDING_OFFER_V3.plans.find((candidate) => candidate.id === id);
  if (!plan) throw new Error(`Unknown Landing V3 offer: ${id}`);
  return plan;
}

export function formatOfferPrice(amountMinor: number, locale: string): string {
  const value = amountMinor / 100;
  return new Intl.NumberFormat(locale, {
    style: "currency",
    currency: "EUR",
    minimumFractionDigits: Number.isInteger(value) ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(value);
}
