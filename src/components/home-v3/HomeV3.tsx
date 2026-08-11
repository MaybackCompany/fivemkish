import { cookies } from "next/headers";
import { getLocale, getTranslations } from "next-intl/server";
import { SiteFooter } from "@/components/SiteFooter";
import { COOKIE_CURRENCY, isTier1Currency, LOCALE_META, type Tier1Currency } from "@/i18n/config";
import { BRAND_METRICS } from "@/lib/brand";
import { db } from "@/lib/db";
import { localizedPath } from "@/lib/member-navigation";
import { resolveAddon, resolveEnterprisePackage, resolvePrice } from "@/lib/resolve-price";
import { normalizeLocale } from "@/lib/seo-meta";
import { SAMPLE_XRAY_AVAILABLE } from "@/lib/sample-xray";
import { xraySlotStatus } from "@/lib/xray-slots-db";
import {
  XRAY_SLA_DAYS,
  XRAY_SLUG,
  slotCopy,
} from "@/lib/xray-slots";
import { HomeV3Closing } from "./HomeV3Closing";
import { HomeV3Faq, type HomeV3FaqItem } from "./HomeV3Faq";
import { HomeV3Hero } from "./HomeV3Hero";
import { HomeV3Nav } from "./HomeV3Nav";
import { HomeV3Problem } from "./HomeV3Problem";
import { HomeV3Proof, type HomeV3ProofItem } from "./HomeV3Proof";
import { HomeV3Routes, type HomeV3RouteItem } from "./HomeV3Routes";
import type { HomeV3Availability } from "./types";
import { WALKTHROUGH_STEP_DEFINITIONS, type XrayWalkthroughStep } from "./walkthrough-steps";
import { XrayWalkthrough } from "./XrayWalkthrough";

const ENTERPRISE_CURRENCIES = ["EUR", "USD", "GBP", "AED"] as const;
type EnterpriseCurrency = (typeof ENTERPRISE_CURRENCIES)[number];

function enterpriseCurrency(currency: Tier1Currency): EnterpriseCurrency {
  return (ENTERPRISE_CURRENCIES as readonly string[]).includes(currency)
    ? (currency as EnterpriseCurrency)
    : "USD";
}

const FAQ_IDS = ["technical", "scripts", "framework", "late", "players"] as const;

/**
 * Fully built but intentionally unreferenced from LandingV2. Activating this
 * component is the Phase-1-gated swap, not part of the build commit.
 */
export async function HomeV3() {
  const locale = normalizeLocale(await getLocale());
  const t = await getTranslations("homeV3");
  const tSlots = await getTranslations("xraySlots");
  const now = new Date();

  const cookieCurrency = (await cookies()).get(COOKIE_CURRENCY)?.value?.toUpperCase();
  const currency = cookieCurrency && isTier1Currency(cookieCurrency) ? cookieCurrency : "USD";
  const [slots, product] = await Promise.all([
    xraySlotStatus(now),
    db.product.findUnique({ where: { slug: XRAY_SLUG } }),
  ]);

  if (!product?.isActive) {
    throw new Error("Home V3 requires the active server-audit product");
  }

  const opensDate = slots.opensAt
    ? new Date(slots.opensAt).toLocaleDateString(LOCALE_META[locale].intlLocale, {
        month: "long",
        day: "numeric",
      })
    : "";
  const capacityCopy = slotCopy(slots, (key, values) =>
    key === "open"
      ? tSlots("open", { cap: values.cap, remaining: values.remaining })
      : tSlots("full", { cap: values.cap, opensAt: opensDate }),
  );

  const xrayPrice = resolveAddon(product.price, currency).formatted;
  const builderPrice = resolvePrice({ tier: "pro", currency, interval: "monthly", seats: 1 });
  const elitePrice = resolvePrice({ tier: "elite", currency, interval: "monthly", seats: 1 });
  const enterprisePrice = resolveEnterprisePackage("base", enterpriseCurrency(currency));

  if (!builderPrice.planFormatted || !elitePrice.planFormatted || !enterprisePrice) {
    throw new Error("Home V3 could not resolve the complete offer ladder");
  }

  const checkoutHref = localizedPath(locale, `/store/${XRAY_SLUG}`);
  const checkupHref = localizedPath(locale, "/checkup");
  const availability: HomeV3Availability = {
    slotStatus: slots,
    capacityCopy,
    checkoutHref,
    checkupHref,
  };

  const proofItems: HomeV3ProofItem[] = [
    {
      value: BRAND_METRICS.scriptsSold,
      label: t("proof.scriptsSold"),
      href: localizedPath(locale, "/company-information"),
      ariaLabel: t("proof.source", { label: t("proof.scriptsSold") }),
    },
    {
      value: BRAND_METRICS.serversLaunched,
      label: t("proof.serversLaunched"),
      href: localizedPath(locale, "/company-information"),
      ariaLabel: t("proof.source", { label: t("proof.serversLaunched") }),
    },
    {
      value: BRAND_METRICS.communityMembers,
      label: t("proof.communityMembers"),
      href: localizedPath(locale, "/company-information"),
      ariaLabel: t("proof.source", { label: t("proof.communityMembers") }),
    },
    {
      value: BRAND_METRICS.tebexAwardsCount,
      label: t("proof.tebexAwards"),
      href: localizedPath(locale, "/company-information"),
      ariaLabel: t("proof.source", { label: t("proof.tebexAwards") }),
    },
  ];

  const steps: XrayWalkthroughStep[] = WALKTHROUGH_STEP_DEFINITIONS.map((definition) => ({
    id: definition.id,
    title: t(`walkthrough.steps.${definition.titleKey}`),
    body: definition.bodyKeys.map((key) =>
      t(`walkthrough.steps.${key}`, { days: XRAY_SLA_DAYS }),
    ),
  }));
  const stepLabels = steps.map((_, index) =>
    t("walkthrough.stepLabel", { step: index + 1, total: steps.length }),
  );

  const routes: HomeV3RouteItem[] = [
    {
      id: "builder",
      title: t("routes.builder.title"),
      body: t("routes.builder.body"),
      price: `${builderPrice.planFormatted} ${t("routes.builder.priceSuffix")}`,
    },
    {
      id: "elite",
      title: t("routes.elite.title"),
      body: t("routes.elite.body"),
      price: `${elitePrice.planFormatted} ${t("routes.elite.priceSuffix")}`,
    },
    {
      id: "enterprise",
      title: t("routes.enterprise.title"),
      body: t("routes.enterprise.body"),
      price: `${t("routes.enterprise.pricePrefix")} ${enterprisePrice.formatted}`,
    },
  ];

  const faqItems: HomeV3FaqItem[] = FAQ_IDS.map((id) => ({
    id,
    question: t(`faq.items.${id}.question`),
    answer: t(`faq.items.${id}.answer`, { days: XRAY_SLA_DAYS }),
  }));

  return (
    <div className="lv2-root min-h-screen bg-background text-foreground">
      <div className="lv2-content">
        <HomeV3Nav
          ariaLabel={t("nav.ariaLabel")}
          homeHref={localizedPath(locale, "/")}
          homeLabel={t("nav.homeLabel")}
          links={[
            { href: localizedPath(locale, "/pricing"), label: t("nav.pricing") },
            { href: localizedPath(locale, "/services"), label: t("nav.services") },
            { href: localizedPath(locale, "/learn"), label: t("nav.learn") },
          ]}
          ctaLabel={t("nav.cta")}
          fullCtaLabel={t("nav.fullCta")}
          availability={availability}
        />
        <main id="main-content">
          <HomeV3Hero
            headline={t("hero.headline")}
            subhead={t("hero.subhead", {
              servers: BRAND_METRICS.serversLaunched,
              days: XRAY_SLA_DAYS,
              price: xrayPrice,
            })}
            primary={t("hero.primary")}
            micro={t("hero.micro")}
            secondaryPrefix={t("hero.secondaryPrefix")}
            secondaryAction={t("hero.secondaryAction")}
            fullNextStep={t("hero.fullNextStep")}
            availability={availability}
          />
          <HomeV3Proof kicker={t("proof.kicker")} items={proofItems} />
          <HomeV3Problem
            headline={t("problem.headline")}
            symptoms={[t("problem.symptom1"), t("problem.symptom2"), t("problem.symptom3")]}
            bridge={t("problem.bridge")}
          />
          <XrayWalkthrough
            headline={t("walkthrough.headline")}
            steps={steps}
            stepLabels={stepLabels}
            availability={availability}
            primary={t("walkthrough.primary")}
            fullNextStep={t("walkthrough.fullNextStep")}
            sample={
              SAMPLE_XRAY_AVAILABLE
                ? {
                    href: localizedPath(locale, "/sample-audit"),
                    label: t("walkthrough.sample"),
                  }
                : undefined
            }
          />
          <HomeV3Routes
            headline={t("routes.headline")}
            routes={routes}
            compareHref={localizedPath(locale, "/pricing")}
            compareLabel={t("routes.compare")}
          />
          <HomeV3Closing
            headline={t(XRAY_SLA_DAYS === 7 ? "closing.headline" : "closing.headlineFallback")}
            body={t("closing.body", { price: xrayPrice, days: XRAY_SLA_DAYS })}
            primary={t("closing.primary")}
            fullNextStep={t("closing.fullNextStep")}
            availability={availability}
          />
          <HomeV3Faq headline={t("faq.headline")} items={faqItems} />
        </main>
        <SiteFooter />
      </div>
    </div>
  );
}

export default HomeV3;

