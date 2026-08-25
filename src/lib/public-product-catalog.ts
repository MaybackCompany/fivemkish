import { XRAY_SLUG } from "@/lib/xray-slots";

const PUBLIC_PRODUCT_COPY = {
  [XRAY_SLUG]: {
    type: "service",
    title: "FiveM Server X-Ray",
    description:
      "A written technical audit covering performance, resource layout, configuration, and security.",
    outcomePromise: "A prioritized written action plan with rough effort estimates.",
    isLeadProduct: false,
    pathTag: "server_owner",
    deliveryChannel: "ticket",
    ticketInstructions:
      "Share server access, your resource list, and the issue you want us to prioritize.",
  },
} as const;

export function isApprovedPublicProductSlug(slug: string): boolean {
  return Object.hasOwn(PUBLIC_PRODUCT_COPY, slug);
}

export function publicProductPresentation<
  T extends {
    slug: string;
    type: string;
    title: string;
    description: string;
    outcomePromise: string;
    membershipRequired?: boolean;
  },
>(product: T): T | null {
  const copy = PUBLIC_PRODUCT_COPY[product.slug as keyof typeof PUBLIC_PRODUCT_COPY];
  if (!copy || product.type !== copy.type || product.membershipRequired !== false) return null;
  return { ...product, ...copy };
}
