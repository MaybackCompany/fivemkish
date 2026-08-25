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
//   cta        apply     -> qualify the project before payment or booking

export type ServiceCategory =
  | "server-setup"
  | "development"
  | "branding-discord"
  | "websites"
  | "audits-strategy"
  | "monthly-support"
  | "coaching";

export type PriceMode = "fixed" | "from" | "hourly" | "monthly";
export type ServiceCta = "checkout" | "book" | "apply";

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
  "coaching",
];

export const CATEGORY_LABELS: Record<ServiceCategory, string> = {
  "server-setup": "Server Setup",
  development: "Development",
  "branding-discord": "Branding & Discord",
  websites: "Websites",
  "audits-strategy": "Audits & Strategy",
  "monthly-support": "Monthly Support",
  coaching: "Coaching & Learning",
};

// One-line "what this category is" — shown under the chip when selected.
export const CATEGORY_BLURBS: Record<ServiceCategory, string> = {
  "server-setup": "Installation, configuration, performance review, and security hardening for your existing stack.",
  development: "Custom scripts built to spec, and senior dev hours for anything else.",
  "branding-discord": "A full brand identity and a launch-ready Discord for your server.",
  websites: "A website and configured Tebex store, from one page to a full custom build.",
  "audits-strategy": "A technical audit, a strategy call, or a scoped growth planning package.",
  "monthly-support": "Monthly maintenance or development work delivered against an agreed scope.",
  coaching: "Focused expert sessions or a structured 12-week development and operations programme.",
};

// The canonical public storefront. Order within a category = ascending price.
export const STOREFRONT: Record<string, StorefrontMeta> = {
  // ── Server Setup ─────────────────────────────────────────
  installation: { category: "server-setup", priceMode: "from", cta: "apply", featured: true },
  "anti-cheat-config": { category: "server-setup", priceMode: "from", cta: "apply" },
  "full-server-optimization": { category: "server-setup", priceMode: "from", cta: "apply" },

  // ── Development ──────────────────────────────────────────
  "script-build-small": { category: "development", priceMode: "from", cta: "apply" },
  "script-build-medium": { category: "development", priceMode: "from", cta: "apply", featured: true },
  "script-build-large": { category: "development", priceMode: "from", cta: "apply" },
  "dev-time-1": { category: "development", priceMode: "from", cta: "apply" },
  "dev-time-5": { category: "development", priceMode: "from", cta: "apply" },
  "dev-time-10": { category: "development", priceMode: "from", cta: "apply" },
  "dev-time-20": { category: "development", priceMode: "from", cta: "apply" },

  // ── Branding & Discord ───────────────────────────────────
  "server-branding": { category: "branding-discord", priceMode: "from", cta: "apply" },
  "discord-setup": { category: "branding-discord", priceMode: "from", cta: "apply" },
  "launch-hype": { category: "branding-discord", priceMode: "from", cta: "apply" },

  // ── Websites ─────────────────────────────────────────────
  "website-basic": { category: "websites", priceMode: "from", cta: "apply", featured: true },
  "website-medium": { category: "websites", priceMode: "from", cta: "apply" },
  "website-full": { category: "websites", priceMode: "from", cta: "apply" },

  // ── Audits & Strategy ────────────────────────────────────
  "server-audit": { category: "audits-strategy", priceMode: "from", cta: "apply" },
  "strategy-consultation": { category: "audits-strategy", priceMode: "from", cta: "apply", featured: true },
  "growth-plan": { category: "audits-strategy", priceMode: "from", cta: "apply" },

  // ── Monthly Support ──────────────────────────────────────
  "dev-retainer": { category: "monthly-support", priceMode: "monthly", cta: "apply" },
  "server-maintenance": { category: "monthly-support", priceMode: "monthly", cta: "apply" },

  // ── Coaching & Learning ──────────────────────────────────
  "coaching-session-60": { category: "coaching", priceMode: "fixed", cta: "apply" },
  "coaching-quarterly": { category: "coaching", priceMode: "fixed", cta: "apply", featured: true },
};

export interface ApplicationService {
  applicationKind: "service" | "coaching";
  minimumBudgetMinor: number;
  scope: "scoped_fix" | "advanced_custom_resource" | "server_setup" | "full_custom_server" | "ongoing_partnership";
}

export const MAX_SERVICE_CART_ITEMS = 8;

export const APPLICATION_SERVICES: Record<string, ApplicationService> = {
  installation: { applicationKind: "service", minimumBudgetMinor: 29_999, scope: "scoped_fix" },
  "anti-cheat-config": { applicationKind: "service", minimumBudgetMinor: 24_999, scope: "scoped_fix" },
  "full-server-optimization": { applicationKind: "service", minimumBudgetMinor: 24_999, scope: "scoped_fix" },
  "script-build-small": { applicationKind: "service", minimumBudgetMinor: 19_999, scope: "advanced_custom_resource" },
  "script-build-medium": { applicationKind: "service", minimumBudgetMinor: 49_999, scope: "advanced_custom_resource" },
  "script-build-large": { applicationKind: "service", minimumBudgetMinor: 119_999, scope: "advanced_custom_resource" },
  "dev-time-1": { applicationKind: "service", minimumBudgetMinor: 8_499, scope: "scoped_fix" },
  "dev-time-5": { applicationKind: "service", minimumBudgetMinor: 42_499, scope: "advanced_custom_resource" },
  "dev-time-10": { applicationKind: "service", minimumBudgetMinor: 76_499, scope: "advanced_custom_resource" },
  "dev-time-20": { applicationKind: "service", minimumBudgetMinor: 135_999, scope: "advanced_custom_resource" },
  "server-branding": { applicationKind: "service", minimumBudgetMinor: 74_999, scope: "scoped_fix" },
  "discord-setup": { applicationKind: "service", minimumBudgetMinor: 14_999, scope: "scoped_fix" },
  "launch-hype": { applicationKind: "service", minimumBudgetMinor: 34_999, scope: "scoped_fix" },
  "website-basic": { applicationKind: "service", minimumBudgetMinor: 29_999, scope: "scoped_fix" },
  "website-medium": { applicationKind: "service", minimumBudgetMinor: 49_999, scope: "advanced_custom_resource" },
  "website-full": { applicationKind: "service", minimumBudgetMinor: 99_999, scope: "advanced_custom_resource" },
  "server-audit": { applicationKind: "service", minimumBudgetMinor: 7_999, scope: "scoped_fix" },
  "strategy-consultation": { applicationKind: "service", minimumBudgetMinor: 9_999, scope: "scoped_fix" },
  "growth-plan": { applicationKind: "service", minimumBudgetMinor: 29_999, scope: "scoped_fix" },
  "dev-retainer": { applicationKind: "service", minimumBudgetMinor: 39_999, scope: "ongoing_partnership" },
  "server-maintenance": { applicationKind: "service", minimumBudgetMinor: 48_999, scope: "ongoing_partnership" },
  "server-build-base": { applicationKind: "service", minimumBudgetMinor: 59_000, scope: "server_setup" },
  "server-build-branded": { applicationKind: "service", minimumBudgetMinor: 149_000, scope: "server_setup" },
  "server-build-custom": { applicationKind: "service", minimumBudgetMinor: 299_000, scope: "full_custom_server" },
  "coaching-session-60": { applicationKind: "coaching", minimumBudgetMinor: 14_900, scope: "scoped_fix" },
  "coaching-quarterly": { applicationKind: "coaching", minimumBudgetMinor: 249_900, scope: "ongoing_partnership" },
};

const SCOPE_PRIORITY: Record<ApplicationService["scope"], number> = {
  scoped_fix: 1,
  advanced_custom_resource: 2,
  server_setup: 3,
  ongoing_partnership: 4,
  full_custom_server: 5,
};

export function serviceBundleSlugs(value: string): string[] {
  return [...new Set(value.split(",").map((slug) => slug.trim()).filter(Boolean))]
    .slice(0, MAX_SERVICE_CART_ITEMS);
}

export function applicationService(value: string): ApplicationService | null {
  const slugs = serviceBundleSlugs(value);
  const services = slugs.map((slug) => APPLICATION_SERVICES[slug]);
  if (services.length === 0 || services.some((service) => !service)) return null;
  if (services.length === 1) return services[0] ?? null;

  const validServices = services as ApplicationService[];
  return {
    applicationKind: validServices.every((service) => service.applicationKind === "coaching")
      ? "coaching"
      : "service",
    minimumBudgetMinor: validServices.reduce((total, service) => total + service.minimumBudgetMinor, 0),
    scope: validServices.reduce((current, service) =>
      SCOPE_PRIORITY[service.scope] > SCOPE_PRIORITY[current] ? service.scope : current,
    validServices[0].scope),
  };
}

const SERVICE_LABELS: Record<string, string> = {
  "server-build-base": "Launch-Ready Server",
  "server-build-branded": "Branded Server Launch",
  "server-build-custom": "Custom Server Build",
  "coaching-session-60": "60-minute coaching session",
  "coaching-quarterly": "Quarterly coaching programme",
};

export function serviceLabel(slug: string): string {
  return SERVICE_LABELS[slug] ?? slug
    .split("-")
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

export function serviceBundleLabel(value: string): string {
  return serviceBundleSlugs(value).map(serviceLabel).join(", ");
}

export function storefrontMeta(slug: string): StorefrontMeta | null {
  return STOREFRONT[slug] ?? null;
}

export function isPublicStorefront(slug: string): boolean {
  return slug in STOREFRONT;
}
