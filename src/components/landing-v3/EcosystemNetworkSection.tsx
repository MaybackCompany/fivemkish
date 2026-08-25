"use client";

import { useLocale, useTranslations } from "next-intl";
import IntegrationsSection from "@/components/integrations-6";
import { trackEvent } from "@/lib/analytics";
import { localizedPath } from "@/lib/member-navigation";

export function EcosystemNetworkSection() {
  const t = useTranslations("landingV3.ecosystem");
  const locale = useLocale();
  const checkupHref = localizedPath(locale, "/checkup");

  return (
    <IntegrationsSection
      id="ecosystem"
      headingId="lv3-ecosystem-title"
      heading={t("title")}
      body={t("body")}
      buttonLabel={t("close.cta")}
      buttonHref={checkupHref}
      disclaimer={t("disclaimer")}
      onButtonClick={() => trackEvent("landing_v3_ecosystem_cta_click", { target: "checkup", source: "ecosystem_integrations" })}
    />
  );
}
