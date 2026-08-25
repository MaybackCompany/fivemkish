import type { Metadata } from "next";
import { buildBreadcrumb, buildWebPage } from "@/lib/jsonld";
import { defaultOgImages, DEFAULT_OG_IMAGE, localizedPageMetadata, localeUrl, SITE_URL } from "@/lib/seo-meta";
import type { AudienceOfferPageConfig, PublicPlanPage } from "@/lib/offer-pages";
import type { PublicHubPageConfig } from "@/lib/public-hubs";
import { buildPlanStructuredData } from "@/lib/offer-schema";

function metadataFor(locale: string, path: string, title: string, description: string): Metadata {
  const url = localeUrl("en", path);
  return {
    title,
    description,
    ...localizedPageMetadata(locale, path),
    openGraph: {
      title,
      description,
      url,
      type: "website",
      images: defaultOgImages(title),
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [DEFAULT_OG_IMAGE],
    },
  };
}

export function planPageMetadata(locale: string, plan: PublicPlanPage): Metadata {
  return metadataFor(
    locale,
    plan.path,
    `${plan.cardTitle} | FiveMCoach`,
    plan.description,
  );
}

export function audiencePageMetadata(locale: string, config: AudienceOfferPageConfig): Metadata {
  return metadataFor(
    locale,
    config.path,
    `${config.title} | FiveMCoach`,
    config.description,
  );
}

export function hubPageMetadata(locale: string, config: PublicHubPageConfig): Metadata {
  return metadataFor(locale, config.path, `${config.title} | FiveMCoach`, config.description);
}

function commonSchemas(path: string, title: string) {
  const url = localeUrl("en", path);
  return [
    buildWebPage({
      id: `${url}#webpage`,
      url,
      name: title,
      isPartOfId: `${SITE_URL}/#website`,
      aboutId: `${SITE_URL}/#organization`,
      inLanguage: "en",
      speakableSelectors: ["h1", "[data-answer-first]"],
    }),
    buildBreadcrumb([
      { name: "Home", item: localeUrl("en", "/") },
      { name: title, item: url },
    ]),
  ];
}

export function planPageSchemas(plan: PublicPlanPage) {
  const [webPage] = commonSchemas(plan.path, plan.cardTitle);
  return [webPage, ...buildPlanStructuredData(plan, "en")];
}

export function audiencePageSchemas(config: AudienceOfferPageConfig) {
  return commonSchemas(config.path, config.title);
}

export function hubPageSchemas(config: PublicHubPageConfig) {
  const url = localeUrl("en", config.path);
  return [
    buildWebPage({
      id: `${url}#webpage`,
      url,
      name: config.title,
      isPartOfId: `${SITE_URL}/#website`,
      aboutId: `${SITE_URL}/#organization`,
      inLanguage: "en",
      speakableSelectors: ["h1", "[data-answer-first]"],
    }),
    buildBreadcrumb([
      { name: "Home", item: localeUrl("en", "/") },
      { name: config.title, item: url },
    ]),
  ];
}
