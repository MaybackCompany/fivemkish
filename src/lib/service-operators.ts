// Product -> operator attribution config. Canonical operator identities
// mirror src/components/landing-v2/TeamPartner.tsx OPERATORS (locked source
// per docs/DECISIONS.md "Marketplace" section); "team" is the fallback for
// installs/config work that is not a named operator's specialty.

export interface ServiceOperator {
  id: "kishi" | "quasar" | "red" | "cruze" | "team";
  name: string;
  role: string;
  avatar: string;
}

export const OPERATOR_REGISTRY: Record<ServiceOperator["id"], ServiceOperator> = {
  kishi: {
    id: "kishi",
    name: "Kishi",
    role: "Founder, business strategy + architecture + monetization",
    avatar: "/landing-v2-assets/operators/kishi.webp",
  },
  red: {
    id: "red",
    name: "RED",
    role: "Developer, full-stack + integrations + optimization",
    avatar: "/landing-v2-assets/operators/red.webp",
  },
  cruze: {
    id: "cruze",
    name: "Cruze",
    role: "Full-stack developer, frontend + UI + NUI + web",
    avatar: "/landing-v2-assets/operators/cruze.webp",
  },
  quasar: {
    id: "quasar",
    name: "Quasar",
    role: "Founder, Quasar Store",
    avatar: "/landing-v2-assets/operators/quasar.webp",
  },
  team: {
    id: "team",
    name: "Quasar development team",
    role: "Installs + configuration + execution",
    avatar: "/landing-v2-assets/operators/quasar.webp",
  },
};

/** Product.slug -> ordered operator id(s) responsible for delivery. */
export const SERVICE_OPERATORS: Record<string, ServiceOperator["id"][]> = {
  // ─── LIVE storefront SKUs (src/lib/service-catalog.ts STOREFRONT) ────────
  // Added 2026-08-06: the rows below this block map the slug set that the
  // catalogue rename retired, so every currently-sellable SKU was falling
  // through to the "team" fallback and rendering "Quasar development team"
  // instead of the person who actually delivers it. Each mapping inherits the
  // operator of the slug it superseded (scripts/seed-addon-products.ts
  // SUPERSEDED), except where noted.

  // Server setup
  installation: ["team", "red"], // <- script-install-basic (team) + -advanced (red)
  "anti-cheat-config": ["red"], // <- security-hardening
  "full-server-optimization": ["red"], // <- performance-implementation

  // Development. dev-time-* replaced dev-hours-*, which were ["red","team"].
  "dev-time-1": ["red", "team"],
  "dev-time-5": ["red", "team"],
  "dev-time-10": ["red", "team"],
  "dev-time-20": ["red", "team"],

  // Branding & Discord
  "server-branding": ["cruze"], // <- branding-starter
  // No superseded predecessor: assigned from the stated roles (launch-day
  // assets = frontend/visual, push plan = monetization). Owner to confirm.
  "launch-hype": ["cruze", "kishi"],

  // Websites. All three replaced website-storefront-build / website-standard.
  "website-basic": ["cruze"],
  "website-medium": ["cruze"],
  "website-full": ["cruze"],

  // Audits & Strategy. server-audit is the Server X-Ray: founder-delivered, and
  // that authorship is the mechanism the page sells, not a detail.
  "server-audit": ["kishi"],
  "strategy-consultation": ["kishi"], // <- server-xray-audit + architecture-blueprint
  // No superseded predecessor: a 30-day growth system is business strategy and
  // monetization, which is kishi's stated role. Owner to confirm.
  "growth-plan": ["kishi"],

  // Monthly support
  "dev-retainer": ["red", "team"], // monthly equivalent of dev-time-*
  "server-maintenance": ["team"], // upkeep, fixes and health checks

  // ─── Retired slugs, kept so historical Purchase rows still resolve ───────
  // Coaching / strategy
  "one-on-one-session": ["kishi"],
  "consultancy-package-4": ["kishi"],
  "extra-strategy-roadmap": ["kishi"],
  "quarterly-strategy-review": ["kishi"],

  // Audits / diagnosis
  "server-xray-audit": ["kishi"],
  "architecture-blueprint": ["kishi"],
  "script-stack-plan": ["red"],
  "performance-audit": ["kishi"],
  "custom-discovery": ["red"],
  "script-review": ["red"],
  "tebex-store-audit": ["kishi"],

  // Implementation / dev
  "script-install-basic": ["team"],
  "script-install-advanced": ["red"],
  "debug-session": ["red"],
  "performance-implementation": ["red"],
  "security-hardening": ["red"],
  "discord-setup": ["team"],
  "tebex-setup": ["team"],
  "launch-readiness": ["team"],

  // Branding / web
  "branding-starter": ["cruze"],
  "website-storefront-build": ["cruze"],

  // Dev hours
  "dev-hours-5": ["red", "team"],
  "dev-hours-10": ["red", "team"],
  "dev-hours-20": ["red", "team"],

  // Big builds / existing catalog
  "script-build-small": ["red", "cruze"],
  "script-build-medium": ["red", "cruze"],
  "script-build-large": ["red", "cruze"],
  "implementation-sprint": ["team"],

  // Done4U outcome packages (src/lib/enterprise-hours.ts slugs)
  "base": ["red", "team"],
  "branded": ["cruze", "red", "team"],
  "custom": ["kishi", "red", "cruze"],

  // Done4U à-la-carte configurator items (src/app/[locale]/build/catalog.ts ids).
  // "discord-setup" is already mapped above (shared key). "video" is a partner
  // deliverable, intentionally left to the "team" fallback / not shown.
  "install-config": ["team"],
  "anticheat": ["red"],
  "migration": ["team"],
  "branding": ["cruze"],
  "marketing": ["kishi"],
  "consultation": ["kishi"],
  "script-small": ["red", "cruze"],
  "script-medium": ["red", "cruze"],
  "script-large": ["red", "cruze"],
  "dev-hourly": ["red"],
  "web-basic": ["cruze"],
  "web-standard": ["cruze"],
  "web-premium": ["cruze"],
  "maintenance": ["team"],
};

/** Resolve the operator objects attributed to a service slug, "team" fallback. */
export function operatorsForService(slug: string): ServiceOperator[] {
  const ids = SERVICE_OPERATORS[slug] ?? ["team"];
  return ids.map((id) => OPERATOR_REGISTRY[id]);
}

