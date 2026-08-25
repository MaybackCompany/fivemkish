"use client";

import { useTranslations } from "next-intl";
import BentoTen, { type BentoTenItem, type BentoTenVisual } from "@/components/bento-10";
import { TESTIMONIALS } from "@/data/testimonials";

const CAPABILITY_KEYS = ["server", "scripts", "tebex", "community", "growth", "ai"] as const;
const CAPABILITY_TESTIMONIAL = TESTIMONIALS.find(({ evidenceId }) => evidenceId === "testimonial-nillie")!;

export function SupportLevers() {
  const t = useTranslations("landingV3.capabilities");
  const visuals = {
    server: {
      title: t("cards.server.scene.path"),
      description: t("cards.server.scene.stack"),
      labels: [t("cards.server.scene.foundation"), t("cards.server.scene.resources"), t("cards.server.scene.launch")],
    },
    scripts: {
      title: t("cards.scripts.scene.lesson"),
      description: t("cards.scripts.scene.file"),
      labels: [t("cards.scripts.scene.diagnostic"), t("cards.scripts.scene.nui"), t("cards.scripts.labels.three")],
    },
    tebex: {
      title: t("cards.tebex.scene.package"),
      description: t("cards.tebex.scene.terms"),
      labels: [t("cards.tebex.scene.listing"), t("cards.tebex.scene.terms"), t("cards.tebex.scene.publish")],
    },
    community: {
      title: t("cards.community.scene.hub"),
      description: t("cards.community.scene.announcements"),
      labels: [t("cards.community.scene.roles"), t("cards.community.scene.events"), t("cards.community.scene.social")],
    },
    growth: {
      title: t("cards.growth.scene.clearer"),
      description: t("cards.growth.scene.unclear"),
      labels: [t("cards.growth.scene.publishing"), t("cards.growth.scene.material"), t("cards.growth.scene.presence")],
      secondaryValue: t("cards.growth.scene.audience"),
      summary: t("cards.growth.scene.summary"),
    },
    ai: {
      title: t("cards.ai.scene.toolHint"),
      description: t("cards.ai.scene.question"),
      labels: [t("cards.ai.scene.answer"), t("cards.ai.scene.context"), t("cards.ai.scene.nextStep")],
    },
  } satisfies Record<(typeof CAPABILITY_KEYS)[number], BentoTenVisual>;
  const capabilities = CAPABILITY_KEYS.map((key): BentoTenItem => ({
    title: t(`cards.${key}.title`),
    description: t(`cards.${key}.description`),
    labels: [t(`cards.${key}.labels.one`), t(`cards.${key}.labels.two`), t(`cards.${key}.labels.three`)],
    visual: visuals[key],
  })) as unknown as readonly [BentoTenItem, BentoTenItem, BentoTenItem, BentoTenItem, BentoTenItem, BentoTenItem];
  const items: readonly [BentoTenItem, BentoTenItem, BentoTenItem, BentoTenItem, BentoTenItem, BentoTenItem, BentoTenItem] = [
    ...capabilities,
    {
      title: t("items.expert.title"),
      description: t("items.expert.body"),
      labels: [t("items.expert.label"), t("items.vip.label"), t("scene.contextIncluded")],
      visual: {
        title: t("scene.reviewTitle"),
        description: t("scene.reviewBody"),
        labels: [t("scene.projectContext"), t("items.expert.label"), t("scene.contextIncluded")],
      },
    },
  ];

  return (
    <BentoTen
      id="levers"
      labelledBy="lv3-levers-title"
      items={items}
      quote={{ text: CAPABILITY_TESTIMONIAL.quote, name: CAPABILITY_TESTIMONIAL.name, avatar: CAPABILITY_TESTIMONIAL.avatar }}
      header={
        <header className="lv3-section-head lv3-levers__head">
          <p className="lv3-eyebrow">{t("eyebrow")}</p>
          <h2 id="lv3-levers-title">{t("title")}</h2>
          <p>{t("body")}</p>
        </header>
      }
    />
  );
}
