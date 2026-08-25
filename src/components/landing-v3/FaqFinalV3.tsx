"use client";

import { useTranslations } from "next-intl";
import { useLocale } from "next-intl";
import ScrollFAQAccordion from "@/components/ui/scroll-faqaccordion";
import CallToActionThree from "@/components/call-to-action-3";
import { trackEvent } from "@/lib/analytics";
import { localizedPath } from "@/lib/member-navigation";

const FAQ_KEYS = ["course", "audience", "afterJoin", "billing", "vip", "support", "ai", "implementation"] as const;

export function FaqFinalV3() {
  const t = useTranslations("landingV3.faq");
  const locale = useLocale();
  const contactHref = localizedPath(locale, "/contact");
  const faqData = FAQ_KEYS.map((key) => ({
    id: key,
    question: t(`items.${key}.question`),
    answer: t(`items.${key}.answer`),
  }));

  return (
    <>
      <section id="faq" className="lv3-faq bg-[var(--color-stone-canvas)]" aria-labelledby="lv3-faq-title">
        <ScrollFAQAccordion
          data={faqData}
          eyebrow={t("eyebrow")}
          title={t("title")}
          description={t("body")}
          contactLabel={t("contact")}
          contactHref={contactHref}
          titleId="lv3-faq-title"
          onOpenChange={(question) => trackEvent("landing_v3_faq_opened", { question })}
        />
      </section>
      <CallToActionThree />
    </>
  );
}
