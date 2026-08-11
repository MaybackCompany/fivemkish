import { ZEROTRUST_HOSTS } from "./zerotrust";

export const ZEROTRUST_PARTNER_CLICK_EVENT = "partner_zerotrust_click";
export const PARTNER_OUTBOUND_CLICK_EVENT = "partner_outbound_click";
export const PARTNER_APPLICATION_CLICK_EVENT = "partner_application_click";

export type PartnerAnalyticsPlacement =
  | "dossier_link"
  | "fact_source"
  | "joint_content";
export type PartnerAnalyticsKind =
  | "official"
  | "docs"
  | "social"
  | "announcement";
export type PartnerAnalyticsPolicy = "editorial" | "sponsored";

interface PartnerOutboundClickInput {
  partner: string;
  placement: PartnerAnalyticsPlacement;
  kind: PartnerAnalyticsKind;
  destination: URL;
  policy: PartnerAnalyticsPolicy;
  locale: string;
}

export function partnerOutboundClickProperties({
  partner,
  placement,
  kind,
  destination,
  policy,
  locale,
}: PartnerOutboundClickInput): Record<string, unknown> {
  return {
    partner,
    placement,
    kind,
    host: destination.hostname,
    policy,
    locale,
  };
}

interface PartnerApplicationClickInput {
  destination: URL;
  locale: string;
  placement: "partners_footer";
}

export function partnerApplicationClickProperties({
  destination,
  locale,
  placement,
}: PartnerApplicationClickInput): Record<string, unknown> {
  return {
    placement,
    host: destination.hostname,
    locale,
  };
}

export type PartnerLinkPlacement =
  | "article_body"
  | "related_cta"
  | "article_chrome";

export type ZeroTrustDestinationType =
  | "documentation"
  | "announcement"
  | "product";

interface ZeroTrustPartnerClickInput {
  articleSlug: string;
  locale: string;
  placement: PartnerLinkPlacement;
  destination: URL;
  linkText?: string;
}

export function zeroTrustPartnerClickProperties({
  articleSlug,
  locale,
  placement,
  destination,
  linkText,
}: ZeroTrustPartnerClickInput): Record<string, unknown> | null {
  if (!(ZEROTRUST_HOSTS as readonly string[]).includes(destination.hostname)) {
    return null;
  }

  const destinationType: ZeroTrustDestinationType =
    // zerotrust-ac.net's OWN path space — their docs live under /en/docs.
    // (Not a fivemcoach URL; exempt from the 2026-08-10 /en de-prefixing.)
    destination.pathname.startsWith("/en/docs")
      ? "documentation"
      : destination.pathname.includes("/blog/")
        ? "announcement"
        : "product";

  return {
    article_slug: articleSlug,
    locale,
    placement,
    destination_type: destinationType,
    destination_url: `${destination.origin}${destination.pathname}`,
    link_text: linkText,
  };
}

