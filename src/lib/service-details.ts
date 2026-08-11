// Full detail-page spec for each public service SKU — powers the enriched
// /store/[slug] detail view. The DB `Product` row owns price + title + one-line
// outcome; this file owns the buying-decision detail: exact deliverables, what
// is NOT included, and what the customer must provide. Universal terms are
// shared constants so ownership / scope / support read identically everywhere.
// Catalogue = the 2026-07-12 ROUND 2 audit (docs/DECISIONS.md).
//
// AUTHORING RULE (owner-locked): every line names something observable. No vague
// copy. Undefined business rules are omitted, not invented.

export const OWNERSHIP_TERM =
  "You own 100% of everything we build for you. Custom code and design are handed over as source files, yours to keep and change. Paid third-party scripts you purchase stay under their creator's license; we install and configure them, not resell them.";

export const SCOPE_TERM =
  "We agree one written scope plan at kickoff, then work until it is delivered. Changes and additions inside that plan are included at no extra charge; anything beyond it is quoted and approved before we start.";

export const SUPPORT_TERM =
  "We support the work until the service is finished and you have signed it off. Paid third-party scripts you buy keep their creator's own support.";

export interface ServiceDetail {
  deliverables: string[];
  notIncluded: string[];
  requirements: string[];
  priceConditions?: string;
}

export const SERVICE_DETAILS: Record<string, ServiceDetail> = {
  // ── Server Setup ─────────────────────────────────────────
  installation: {
    deliverables: [
      "Your scripts, MLOs and clothing packs installed onto your server",
      "Each resource added to server.cfg with dependencies wired and load order set",
      "A boot test confirming the server starts with no resource errors",
      "A short consultation on your setup",
    ],
    notIncluded: [
      "Configuration and tuning of what we install (that is the Server Base package)",
      "Building new features (that is a Script Build)",
      "The cost of any paid scripts, MLOs or packs you install",
    ],
    requirements: [
      "Server access (game panel or txAdmin)",
      "The scripts, MLOs and packs to install (files or purchase links)",
    ],
  },
  "full-server-optimization": {
    deliverables: [
      "Your server profiled under real load",
      "The resources costing you tick time cut or tuned",
      "server.cfg and resource layout tidied and organized",
      "The before/after improvement verified on your live server",
    ],
    notIncluded: [
      "New features (this is optimization of what you already run)",
      "Rewriting a paid script that is the bottleneck (quoted separately)",
    ],
    requirements: [
      "Server access and your resource list",
      "A peak-hours window to profile under real load",
    ],
  },
  "anti-cheat-config": {
    deliverables: [
      "An anti-cheat configured and tuned for your server",
      "Common exploit paths locked down",
      "Detection tested against your framework and scripts to avoid false bans",
    ],
    notIncluded: [
      "The cost of a paid anti-cheat licence",
      "Ongoing moderation of bans after handover",
    ],
    requirements: [
      "Your anti-cheat (or ask for a recommendation), framework and player count",
      "Server access (game panel or txAdmin)",
    ],
  },

  // ── Development ──────────────────────────────────────────
  "script-build-small": {
    deliverables: [
      "One focused feature built to the spec agreed in your ticket",
      "For example a custom command with UI, a job interaction, or a Discord webhook bridge",
      "Source code handed over, yours to keep",
      "Installed and tested on your framework before sign-off",
    ],
    notIncluded: [
      "Mid-size systems or multi-script features (size up to Medium/Large)",
      "The cost of any paid scripts it builds on",
    ],
    requirements: [
      "A description of the feature and your framework (QBCore / QBox / ESX)",
      "Any references or existing scripts it must work with",
    ],
  },
  "script-build-medium": {
    deliverables: [
      "A mid-size system built to the spec agreed in your ticket",
      "For example a housing rental system, a job with progression, or a mini-game loop",
      "Source code handed over, yours to keep",
      "Installed and tested on your framework before sign-off",
    ],
    notIncluded: [
      "Project-sized or multi-system builds (size up to Large)",
      "The cost of any paid scripts it builds on",
    ],
    requirements: [
      "A description of the system and your framework",
      "Any references or existing scripts it must work with",
    ],
  },
  "script-build-large": {
    deliverables: [
      "A full custom system built to the spec agreed in your ticket",
      "For example a gang-war framework, a full economy loop, or a multi-stage heist system",
      "Source code handed over, yours to keep",
      "Installed and tested on your framework before sign-off",
    ],
    notIncluded: [
      "Work outside the agreed system (quoted as its own build)",
      "The cost of any paid scripts it builds on",
    ],
    requirements: [
      "A description of the system and your framework",
      "A scoping call if you are unsure of the size",
    ],
  },
  "dev-time-5": {
    deliverables: [
      "Five hours of senior FiveM development at €85/hr",
      "Fixes, features or refactors on your codebase, scoped before we start",
      "Source code handed over, yours to keep",
    ],
    notIncluded: ["Work beyond the five hours without a new agreement"],
    requirements: [
      "A description of the work and your framework",
      "The resource or repo, if you can share it",
    ],
  },
  "dev-time-10": {
    deliverables: [
      "Ten hours of senior FiveM development, 10% off the €85/hr rate",
      "For a larger fix, feature or refactor than a single ticket covers",
      "Scoped before we start, and the work stays inside that scope",
      "Source code handed over, yours to keep",
    ],
    notIncluded: ["Work beyond the ten hours without a new agreement"],
    requirements: [
      "A description of the work and your framework",
      "The resource or repo, if you can share it",
    ],
  },
  "dev-time-20": {
    deliverables: [
      "Twenty hours of senior FiveM development, 20% off the €85/hr rate",
      "For a project-sized build: a new system, multi-script integration, or larger refactor",
      "Scoped before we start, and the work stays inside that scope",
      "Source code handed over, yours to keep",
    ],
    notIncluded: ["Work beyond the twenty hours without a new agreement"],
    requirements: [
      "A description of the work and your framework",
      "The resource or repo, if you can share it",
    ],
  },

  // ── Branding & Discord ───────────────────────────────────
  "server-branding": {
    deliverables: [
      "A full brand identity: logo, colour system and typography",
      "A loading screen designed for your server",
      "Matching Discord and Tebex assets (banners, icons, role art)",
      "Source files handed over, yours to keep",
    ],
    notIncluded: [
      "A website build (see Websites)",
      "Video or trailer production",
    ],
    requirements: [
      "Your server theme or genre and any reference images",
      "The surfaces you want branded",
    ],
  },
  "discord-setup": {
    deliverables: [
      "Channel structure, role hierarchy and permissions built and tested",
      "Self-roles, a support ticket system and a member onboarding flow",
      "Configured on your server, not a template you copy",
    ],
    notIncluded: [
      "Custom Discord bot development (quoted separately)",
      "Ongoing community moderation",
    ],
    requirements: [
      "An invite for our staff account with admin rights",
      "Your server theme, bots of choice and onboarding preferences",
    ],
  },

  // ── Websites ─────────────────────────────────────────────
  "website-basic": {
    deliverables: [
      "A one-page website: landing, server info and a join CTA",
      "Your branding applied, mobile-responsive",
      "A configured Tebex store: packages, perks and checkout set up and tested",
      "Published to your domain",
    ],
    notIncluded: [
      "A multi-page site or matched store skin (see Medium)",
      "Custom web-app features",
    ],
    requirements: [
      "Your branding (or add Server Branding), site copy and Tebex link",
      "Your domain access",
    ],
  },
  "website-medium": {
    deliverables: [
      "A multi-page website: landing, server info, rules and store pages",
      "Your branding across every page, mobile-responsive",
      "A Tebex storefront skin matched to the site",
      "Published to your domain",
    ],
    notIncluded: ["Custom web-app features beyond standard content pages"],
    requirements: [
      "Your branding (or add Server Branding), site copy and Tebex link",
      "Your domain access",
    ],
  },
  "website-full": {
    deliverables: [
      "A custom-designed website tailored to your server, beyond the template",
      "The custom sections you need plus a matched Tebex storefront skin",
      "Your branding applied, mobile-responsive, published to your domain",
    ],
    notIncluded: ["Backend web-app development outside the agreed scope"],
    requirements: [
      "Your branding, content and Tebex link",
      "A call to scope the custom sections",
    ],
  },

  // ── Strategy & Support ───────────────────────────────────
  "strategy-consultation": {
    deliverables: [
      "A one-hour call with a Quasar operator on the problem blocking you",
      "Covers marketing, launch, community setup, growth, bottlenecks, player retention or script ideas",
      "The problem solved on the call or a clear plan agreed",
      "A written, prioritized roadmap in your ticket within 24 hours",
    ],
    notIncluded: [
      "Us executing the roadmap for you (that is the relevant build or dev service)",
      "Paid ad spend or third-party fees",
    ],
    requirements: [
      "A description of your situation and what you want to solve",
      "2-3 time windows (EU hours) for the call",
    ],
  },
  "server-maintenance": {
    deliverables: [
      "Up to 4 fixes or config changes each month, each up to about an hour of work",
      "Tickets answered within 24 hours, Monday to Friday",
      "One monthly check on performance and updates",
    ],
    notIncluded: [
      "New features or full script builds (see a Dev Retainer to keep building, or quoted separately)",
      "More than 4 fixes in a month, or a single fix over about an hour (quoted separately)",
      "The cost of paid scripts or hosting",
    ],
    requirements: [
      "A live server we can access",
      "A short call to confirm the plan fits your server",
    ],
  },

  // ── 2026-07-13 expansion ─────────────────────────────────
  "dev-time-1": {
    deliverables: [
      "One hour of senior FiveM development on a single, well-defined job",
      "Scope agreed in your ticket before we start",
      "Source code handed over",
    ],
    notIncluded: [
      "Larger features or refactors (see the 5/10/20-hour Dev Time or a Script Build)",
      "The cost of paid third-party scripts",
    ],
    requirements: [
      "A clear description of the one thing you need done",
      "Your framework and any relevant access or files",
    ],
  },
  "dev-retainer": {
    deliverables: [
      "5 hours of senior FiveM development each month, at €80/hr (below the €85/hr one-off rate)",
      "Features, refactors and integrations on your codebase, scoped per ticket",
      "Your build slot each month, ahead of one-off Dev Time bookings",
    ],
    notIncluded: [
      "Rollover of unused hours to the next month",
      "Work beyond the 5 hours in a month (add Dev Time, or it is quoted separately)",
      "The cost of paid third-party script licences",
    ],
    requirements: [
      "Your framework and codebase access",
      "A call to agree the monthly priorities",
    ],
  },
  "launch-hype": {
    deliverables: [
      "A designed loading screen in your branding",
      "2-3 short promo clips or a trailer cut from your footage",
      "A written launch-day plan: server lists, Discord, creator outreach, timed for your opening",
    ],
    notIncluded: [
      "Paid ad spend or creator payments",
      "Ongoing marketing after launch (see the Growth & Marketing Plan or Server Maintenance)",
      "A full brand identity from scratch (that is Server Branding)",
    ],
    requirements: [
      "Your branding, or add Server Branding",
      "Server footage, or access to capture it",
      "Your launch date and Discord/server-list links",
    ],
  },
  "server-audit": {
    deliverables: [
      "A review of your server: performance, resource layout, config, security",
      "A prioritized written action plan of what to fix first and why",
      "Rough effort estimates so you can decide what to tackle",
    ],
    notIncluded: [
      "The fixes themselves (booked as Optimization, Dev Time, or a Build)",
      "Ongoing monitoring (that is Server Maintenance)",
    ],
    requirements: [
      "Server access (game panel or txAdmin)",
      "Your resource list",
      "What is worrying you most",
    ],
  },
  "growth-plan": {
    deliverables: [
      "A tailored 30-day growth calendar: what to post and run each week",
      "A creator outreach shortlist for your server's niche, with ready-to-send message templates",
      "A retention loop spec: the systems that keep players coming back",
      "A week-by-week action list you execute, handed over as files you own",
      "A short call inside your ticket to tailor the whole system to your server",
    ],
    notIncluded: [
      "Us running the outreach or posting for you (that is a Dev Retainer or Server Maintenance)",
      "Paid ad spend or creator payments",
      "Guaranteed player numbers",
    ],
    requirements: [
      "Your server details and current player numbers",
      "What you have already tried",
      "2-3 time windows (EU hours) for the tailoring call",
    ],
  },
};

export function serviceDetail(slug: string): ServiceDetail | null {
  return SERVICE_DETAILS[slug] ?? null;
}

