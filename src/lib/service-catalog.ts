// Storefront metadata for the public catalogue shown on BOTH /services and the
// /build-my-fivem-server à-la-carte store — the single source of truth for how
// each service SKU is grouped, price-displayed, and bought. Decoupled from the
// DB `Product` row (price/title/description) and service-details.ts (detail-page
// spec). Locked in the 2026-07-12 ROUND 2 owner audit (docs/DECISIONS.md).
//
// Only slugs in STOREFRONT render on the public grids, in CATEGORY_ORDER. Member
// coaching SKUs live in the member area and are absent here.
//
//   priceMode  fixed   -> "€X"        (instant cart checkout)
//              from    -> "From €X"   (scope varies -> book to confirm)
//              hourly  -> "€X/hr"     (Dev Time blocks are fixed totals; Strategy
//                                      Consultation books a call)
//              monthly -> "€X/mo"     (recurring -> book to start)
//   cta        checkout -> add to cart / buy now (fixed-price SKUs)
//              book     -> Cal.com booking (recurring or call-first SKUs)

export type ServiceCategory =
  | "server-setup"
  | "development"
  | "branding-discord"
  | "websites"
  | "audits-strategy"
  | "monthly-support";

export type PriceMode = "fixed" | "from" | "hourly" | "monthly";
export type ServiceCta = "checkout" | "book";

export interface StorefrontMeta {
  category: ServiceCategory;
  priceMode: PriceMode;
  cta: ServiceCta;
  featured?: boolean; // renders a "Most popular" label
}

export const CATEGORY_ORDER: ServiceCategory[] = [
  "server-setup",
  "development",
  "branding-discord",
  "websites",
  "audits-strategy",
  "monthly-support",
];

export const CATEGORY_LABELS: Record<ServiceCategory, string> = {
  "server-setup": "Server Setup",
  development: "Development",
  "branding-discord": "Branding & Discord",
  websites: "Websites",
  "audits-strategy": "Audits & Strategy",
  "monthly-support": "Monthly Support",
};

// One-line "what this category is" — shown under the chip when selected.
export const CATEGORY_BLURBS: Record<ServiceCategory, string> = {
  "server-setup": "Install what you own, optimize what you run, lock it down against cheaters.",
  development: "Custom scripts built to spec, and senior dev hours for anything else.",
  "branding-discord": "A full brand identity and a launch-ready Discord for your server.",
  websites: "A website and configured Tebex store, from one page to a full custom build.",
  "audits-strategy": "A technical audit, a strategy call, or a done-for-you 30-day growth system.",
  "monthly-support": "Monthly plans: keep your live server running, or keep new features shipping.",
};

// The canonical public storefront. Order within a category = ascending price.
export const STOREFRONT: Record<string, StorefrontMeta> = {
  // ── Server Setup ─────────────────────────────────────────
  installation: { category: "server-setup", priceMode: "fixed", cta: "checkout", featured: true },
  "anti-cheat-config": { category: "server-setup", priceMode: "fixed", cta: "checkout" },
  "full-server-optimization": { category: "server-setup", priceMode: "fixed", cta: "checkout" },

  // ── Development ──────────────────────────────────────────
  "script-build-small": { category: "development", priceMode: "fixed", cta: "checkout" },
  "script-build-medium": { category: "development", priceMode: "fixed", cta: "checkout", featured: true },
  "script-build-large": { category: "development", priceMode: "fixed", cta: "checkout" },
  "dev-time-1": { category: "development", priceMode: "fixed", cta: "checkout" },
  "dev-time-5": { category: "development", priceMode: "fixed", cta: "checkout" },
  "dev-time-10": { category: "development", priceMode: "fixed", cta: "checkout" },
  "dev-time-20": { category: "development", priceMode: "fixed", cta: "checkout" },

  // ── Branding & Discord ───────────────────────────────────
  "server-branding": { category: "branding-discord", priceMode: "fixed", cta: "checkout" },
  "discord-setup": { category: "branding-discord", priceMode: "fixed", cta: "checkout" },
  "launch-hype": { category: "branding-discord", priceMode: "fixed", cta: "checkout" },

  // ── Websites ─────────────────────────────────────────────
  "website-basic": { category: "websites", priceMode: "fixed", cta: "checkout", featured: true },
  "website-medium": { category: "websites", priceMode: "fixed", cta: "checkout" },
  "website-full": { category: "websites", priceMode: "fixed", cta: "checkout" },

  // ── Audits & Strategy ────────────────────────────────────
  "server-audit": { category: "audits-strategy", priceMode: "fixed", cta: "checkout" },
  "strategy-consultation": { category: "audits-strategy", priceMode: "hourly", cta: "book", featured: true },
  "growth-plan": { category: "audits-strategy", priceMode: "fixed", cta: "checkout" },

  // ── Monthly Support ──────────────────────────────────────
  "dev-retainer": { category: "monthly-support", priceMode: "monthly", cta: "book" },
  "server-maintenance": { category: "monthly-support", priceMode: "monthly", cta: "book" },
};

export function storefrontMeta(slug: string): StorefrontMeta | null {
  return STOREFRONT[slug] ?? null;
}

export function isPublicStorefront(slug: string): boolean {
  return slug in STOREFRONT;
}

