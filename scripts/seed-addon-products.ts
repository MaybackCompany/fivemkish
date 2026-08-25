// Seed the marketplace service catalogue — the REAL offering after the
// 2026-07-12 ROUND 2 owner audit (docs/DECISIONS.md "ROUND 2"). This SUPERSEDES
// the earlier 20-SKU catalogue: many "just a document" SKUs (audits, blueprints,
// discovery, launch-readiness) were cut, installation collapsed to one outcome
// SKU, websites/branding repriced, and Strategy Consultation + Server
// maintenance added.
//
// `eurTargetMinor` = the LOCKED EUR display/charge (source of truth).
// `Product.price` is USD cents, PPP-localized per-currency at charge time via
// `localizedAddonMinor` (src/lib/pricing-matrix.ts). Seeding the EUR value raw
// would mis-charge EUR buyers (PPP shrinks it), so we inverse-solve the USD
// cents base whose pppPrice(usd,"EUR") equals eurTargetMinor exactly, reusing
// the real pricing-matrix function. All CATALOG rows seed isActive:false —
// owner activates in /admin. Display mode (fixed / from / hourly / monthly) and
// checkout-vs-book CTA live in src/lib/service-catalog.ts, NOT here.
//
// Usage:
//   npx tsx --env-file=.env.production scripts/seed-addon-products.ts
//   npx tsx --env-file=.env.production scripts/seed-addon-products.ts --dry-run

import { XRAY_EUR_TARGET_MINOR } from "../src/lib/xray-slots";
import { pathToFileURL } from "node:url";
import type { PrismaClient } from "../src/generated/prisma/client";
import { publicProductPresentation } from "../src/lib/public-product-catalog";

export interface CatalogEntry {
  slug: string;
  title: string;
  eurTargetMinor: number; // EUR cents — locked price book (source of truth)
  outcomePromise: string;
  description: string;
  ticketInstructions: string;
  pathTag: "server_owner" | "developer";
  sortOrder: number;
  membershipRequired?: boolean;
}

// The real catalogue (2026-07-12 R2). sortOrder groups by service-catalog.ts
// category: server setup 10s, development 20s, branding/discord 30s,
// websites 40s, strategy & support 50s.
export const CATALOG: CatalogEntry[] = [
  // ── Server setup ─────────────────────────────────────────
  {
    slug: "installation",
    title: "Installation",
    eurTargetMinor: 29999,
    pathTag: "server_owner",
    sortOrder: 10,
    outcomePromise: "Your scripts, MLOs and clothing installed and loading with no resource errors.",
    description:
      "We install what you already own onto your server: scripts, MLOs, clothing packs, whatever you have. Each resource is added to server.cfg, its dependencies wired, and load order set, then we boot the server and confirm it starts with no resource errors. A short consultation is included. This is install only. If you want it fully configured and tuned, that is the Server Base package.",
    ticketInstructions: "Share server access (game panel or txAdmin) and the list of scripts, MLOs and packs you want installed (files or purchase links).",
  },
  {
    slug: "full-server-optimization",
    title: "Full Server Optimization + Organization",
    eurTargetMinor: 24999,
    pathTag: "developer",
    sortOrder: 11,
    outcomePromise: "A measurably lighter, organized server: lower tick time, cleaner resource layout.",
    description:
      "We profile your server under real load, cut the resources costing you tick time, tidy the resource layout and server.cfg, and verify the before/after improvement on your live server. You get a faster, organized server, not just a report. Delivered on your live server before sign-off.",
    ticketInstructions: "Share server access, your resource list, and your usual peak player count and hours.",
  },
  {
    slug: "anti-cheat-config",
    title: "Anti-cheat + Security Config",
    eurTargetMinor: 24999,
    pathTag: "developer",
    sortOrder: 12,
    outcomePromise: "An anti-cheat that catches cheaters without false-banning your real players.",
    description:
      "We configure and tune an anti-cheat for your server (your choice or our recommendation), lock down common exploit paths, and test detection against your framework and scripts so legit players are not false-banned. Delivered and verified on your server. The anti-cheat licence itself, if paid, is bought by you.",
    ticketInstructions: "Tell us your anti-cheat (or ask for a recommendation), your framework and player count, plus server access.",
  },

  // ── Development ──────────────────────────────────────────
  {
    slug: "dev-time-1",
    title: "Dev Time - 1 hour",
    eurTargetMinor: 8499, // €85/hr entry point (2026-07-13 expansion)
    pathTag: "developer",
    sortOrder: 19,
    outcomePromise: "One hour of senior FiveM dev time for a small fix or a quick change.",
    description:
      "One hour of senior FiveM development for a small, well-defined job: a quick fix, a small config change, or a short investigation, billed at the €85/hr rate. The low-commitment way to get expert hands on one thing. Scope agreed before we start, source code is yours.",
    ticketInstructions: "Describe the one thing you need done and your framework. We confirm it fits an hour before starting.",
  },
  {
    slug: "dev-time-5",
    title: "Dev Time - 5 hours",
    eurTargetMinor: 42499, // €85/hr x 5, .99 site price point
    pathTag: "developer",
    sortOrder: 20,
    outcomePromise: "Five hours of senior FiveM dev time on exactly what you need built or fixed.",
    description:
      "Five hours of senior FiveM development for work that does not fit a fixed product: fixes, features or refactors on your codebase, billed at €85/hr. We agree the scope before starting and log every hour against your ticket. Source code is yours.",
    ticketInstructions: "Describe the work and your framework, and link the resource or repo if you can. We confirm scope and hours before starting.",
  },
  {
    slug: "dev-time-10",
    title: "Dev Time - 10 hours",
    eurTargetMinor: 76499, // €85/hr x 10, ~10% volume discount, .99 point
    pathTag: "developer",
    sortOrder: 21,
    outcomePromise: "Ten hours of senior dev time, enough runway for a real feature or refactor, at a 10% lower rate.",
    description:
      "Ten hours of senior FiveM development, priced with a 10% volume discount off the €85/hr rate. For a larger fix, feature or refactor than a single ticket covers. Scope agreed before we start; every hour logged against your ticket. Source code is yours.",
    ticketInstructions: "Describe the work and your framework, and link the resource or repo if you can. We confirm scope and hours before starting.",
  },
  {
    slug: "dev-time-20",
    title: "Dev Time - 20 hours",
    eurTargetMinor: 135999, // €85/hr x 20, ~20% volume discount, .99 point
    pathTag: "developer",
    sortOrder: 22,
    outcomePromise: "Twenty hours of senior dev time for a project-sized build, at a 20% lower rate.",
    description:
      "Twenty hours of senior FiveM development, priced with a 20% volume discount off the €85/hr rate. For a project-sized body of work: a new system, a multi-script integration, or a larger refactor. Scope agreed before we start; every hour logged. Source code is yours.",
    ticketInstructions: "Describe the work and your framework, and link the resource or repo if you can. We confirm scope and hours before starting.",
  },

  {
    slug: "dev-retainer",
    title: "Dev Retainer",
    eurTargetMinor: 39999, // €399.99/mo recurring dev block (2026-07-13 expansion)
    pathTag: "developer",
    sortOrder: 23,
    outcomePromise: "5 hours of senior dev each month at €80/hr, below the one-off rate, for servers always shipping.",
    description:
      "5 hours of senior FiveM development every month for servers that always have something to build: features, refactors and integrations, every hour logged against your ticket. At €80/hr it is below the €85/hr one-off Dev Time rate, the discount for committing monthly. Unused hours do not roll over. Book a call to start.",
    ticketInstructions: "Describe your server and the ongoing dev work you expect, and book a call to agree the monthly priorities.",
  },

  // ── Branding & Discord ───────────────────────────────────
  {
    slug: "launch-hype",
    title: "Launch Hype Pack",
    eurTargetMinor: 34999, // €349.99 (2026-07-13 expansion)
    pathTag: "server_owner",
    sortOrder: 32,
    outcomePromise: "Launch-day assets and a plan to fill your server on day one: loading screen, promo clips, and a push plan.",
    description:
      "A focused launch package: a designed loading screen in your branding, 2-3 short promo clips or a trailer cut from your server footage, and a written launch-day plan (server lists, Discord, creator push, timed for your opening). Built to turn your launch into a moment, not a quiet open.",
    ticketInstructions: "Share your branding, server footage or access to capture it, your launch date, and your Discord/server-list links.",
  },
  {
    slug: "server-branding",
    title: "Server Branding",
    eurTargetMinor: 74999,
    pathTag: "server_owner",
    sortOrder: 30,
    outcomePromise: "A full brand identity: logo, loading screen and matching Discord and store assets.",
    description:
      "A full visual identity for your server: logo, colour system, typography, a designed loading screen, and matching Discord and Tebex assets (banners, icons, role art). Source files are handed over and are yours to keep.",
    ticketInstructions: "Describe your server theme or genre, share reference images, and list the surfaces you want branded.",
  },
  {
    slug: "discord-setup",
    title: "Discord Server Setup",
    eurTargetMinor: 14999, // owner reprice 2026-07-13: €150 (was €249.99)
    pathTag: "server_owner",
    sortOrder: 31,
    outcomePromise: "A launch-ready Discord with automation, not just channels and a role list.",
    description:
      "A full community Discord build: channel structure, role hierarchy and permissions, self-roles, a support ticket system and a member onboarding flow, configured and tested on your server. Invite our staff account and tell us your theme and channel needs.",
    ticketInstructions: "Invite our staff account (instructions in the ticket), and tell us your server theme, bots of choice and onboarding preferences.",
  },

  // ── Websites (Tebex folded into Basic) ───────────────────
  {
    slug: "website-basic",
    title: "Launch Website",
    eurTargetMinor: 29999,
    pathTag: "server_owner",
    sortOrder: 40,
    outcomePromise: "A one-page site plus a configured Tebex store, published to your domain.",
    description:
      "A one-page website (landing, server info, join CTA) with your branding, mobile-responsive, plus a configured Tebex store: packages, perks and checkout set up and tested. Published to your domain.",
    ticketInstructions: "Share your branding (or add Server Branding), your site copy, your Tebex link and your domain access.",
  },
  {
    slug: "website-medium",
    title: "Growth Website",
    eurTargetMinor: 49999,
    pathTag: "server_owner",
    sortOrder: 41,
    outcomePromise: "A multi-page site plus a matched Tebex store skin, published to your domain.",
    description:
      "A multi-page website (landing, server info, rules, store) with your branding across every page, mobile-responsive, plus a Tebex storefront skin matched to the site. Published to your domain.",
    ticketInstructions: "Share your branding (or add Server Branding), your site copy, your Tebex link and your domain access.",
  },
  {
    slug: "website-full",
    title: "Legend Platform",
    eurTargetMinor: 99999,
    pathTag: "server_owner",
    sortOrder: 42,
    outcomePromise: "A custom-designed website and store built around your server, beyond the template.",
    description:
      "A custom-designed website tailored to your server, with the custom sections you need, a matched Tebex storefront skin, your branding applied, mobile-responsive, published to your domain. Scope confirmed on a call.",
    ticketInstructions: "Share your branding, content and Tebex link, and book a call to scope the custom sections.",
  },

  // ── Strategy & support ───────────────────────────────────
  {
    slug: "server-audit",
    title: "Server Audit & Roadmap",
    eurTargetMinor: XRAY_EUR_TARGET_MINOR, // €79.99 diagnostic lead-in (2026-07-13 expansion)
    pathTag: "server_owner",
    sortOrder: 49,
    outcomePromise: "A review of your live server and a prioritized written action plan of what to fix first.",
    description:
      "We review your live server: performance, resource layout, config, security and player experience, then deliver a prioritized written action plan of what to fix first and why, with rough effort estimates. A cheap, honest starting point that pays for itself in the work you avoid. The fixes themselves are booked separately.",
    ticketInstructions: "Share server access and your resource list, plus what is worrying you most.",
  },
  {
    slug: "growth-plan",
    title: "Growth & Marketing Plan",
    eurTargetMinor: 29999, // €299.99 (2026-07-14 reposition: produced done-for-you growth SYSTEM, not advice; priced above the €99.99 Strategy Consultation per founder-playbook/DECISIONS 2026-07-14)
    pathTag: "server_owner",
    sortOrder: 52,
    outcomePromise: "A done-for-you 30-day growth system: calendar, creator outreach, and a retention loop.",
    description:
      "Not advice, a system. We build you a tailored 30-day growth calendar, a creator outreach shortlist with ready-to-send templates, and a retention loop spec, then hand it over as files you own with a week-by-week action list. A short call inside your ticket tailors it to your server. The advisory version (talk one problem through live) is Strategy Consultation; this is the whole growth system built for you.",
    ticketInstructions: "Describe your server, current player numbers, and what you have tried, plus 2-3 time windows (EU hours) for the tailoring call.",
  },
  {
    slug: "strategy-consultation",
    title: "Strategy Consultation",
    eurTargetMinor: 9999, // €99.99/hr (.99 site point ~ €100/hr)
    pathTag: "server_owner",
    sortOrder: 50,
    outcomePromise: "A one-hour call that solves your problem, plus a written roadmap within 24 hours.",
    description:
      "A one-hour call with a Quasar operator on the thing blocking you: marketing, server launch, community setup, growth, bottlenecks, player retention, or script ideas. You leave the call with the problem solved or a clear plan, and a written, prioritized roadmap lands in your ticket within 24 hours. Priced per hour.",
    ticketInstructions: "Describe your situation and what you want to solve, plus 2-3 time windows (EU hours) for the call.",
  },
  {
    slug: "server-maintenance",
    title: "Server Maintenance",
    eurTargetMinor: 48999, // €489.99/mo (.99 site point ~ €490/mo)
    pathTag: "server_owner",
    sortOrder: 51,
    outcomePromise: "Monthly upkeep for your live server: up to 4 fixes a month, tickets answered within 24 hours, and a monthly health check.",
    description:
      "Keep your live server running without lifting a finger. Each month: up to 4 fixes or config changes (each up to about an hour of work), tickets answered within 24 hours Monday to Friday, and one check on performance and updates. New features and full script builds are quoted separately, or add a Dev Retainer to keep building. Priced per month, cancel anytime. Book a call to confirm it fits your server.",
    ticketInstructions: "Tell us about your live server and book a short call so we can confirm the plan fits.",
  },
  {
    slug: "coaching-session-60",
    title: "60-minute coaching session",
    eurTargetMinor: 14900,
    pathTag: "developer",
    sortOrder: 60,
    outcomePromise: "One focused hour to unblock the next technical or FiveM business decision.",
    description:
      "A private 60-minute session focused on one concrete blocker in development, server operations, monetization, or project direction. You leave with the next actions written down.",
    ticketInstructions: "Describe the blocker, your current stack or project stage, and which outcome you want from the session.",
  },
  {
    slug: "coaching-quarterly",
    title: "Quarterly coaching programme",
    eurTargetMinor: 249900,
    pathTag: "developer",
    sortOrder: 61,
    outcomePromise: "Twelve weeks and 24 sessions on Development or FiveM Business, Operations and Accountability.",
    description:
      "A structured 12-week programme with two private sessions each week. Choose Development or FiveM Business, Operations and Accountability, then work through a practical plan tied to your real project.",
    ticketInstructions: "Choose your track, describe your current level and project, and explain the result you want after twelve weeks.",
  },
];

// Everything the R2 audit cut or renamed. Deactivated unconditionally (owner
// directive) with a "[Superseded by X]" marker so /admin shows them retired.
// NOTE: `debug-triage-pack` and `script-review` are NOT here — they back the
// live LEAD_UPSELL_MAP funnel (src/lib/lead-upsell.ts).
export const SUPERSEDED: { slug: string; replacedBy: string }[] = [
  // Installation collapsed to one outcome SKU
  { slug: "script-install-basic", replacedBy: "installation" },
  { slug: "script-install-advanced", replacedBy: "installation" },
  { slug: "script-installation", replacedBy: "installation" },
  { slug: "full-server-install", replacedBy: "Server Base package (configured install)" },
  { slug: "server-migration", replacedBy: "installation / Dev Time" },
  // Audits, plans, discovery, launch-readiness -> Strategy Consultation / Full Optimization
  { slug: "server-xray-audit", replacedBy: "strategy-consultation" },
  { slug: "performance-audit", replacedBy: "full-server-optimization" },
  { slug: "architecture-blueprint", replacedBy: "strategy-consultation" },
  { slug: "script-stack-plan", replacedBy: "strategy-consultation" },
  { slug: "custom-discovery", replacedBy: "strategy-consultation" },
  { slug: "launch-readiness", replacedBy: "strategy-consultation" },
  { slug: "marketing-plan", replacedBy: "strategy-consultation" },
  // Debugging is now a VIP benefit, not a standalone SKU.
  { slug: "debug-session", replacedBy: "VIP (scoped debugging)" },
  // Implementation / security renamed
  { slug: "performance-implementation", replacedBy: "full-server-optimization" },
  { slug: "security-hardening", replacedBy: "anti-cheat-config" },
  // Branding collapsed to one price
  { slug: "branding-starter", replacedBy: "server-branding" },
  // Websites repriced + tebex folded in
  { slug: "website-storefront-build", replacedBy: "website-medium / website-full" },
  { slug: "website-standard", replacedBy: "website-medium" },
  { slug: "website-premium", replacedBy: "website-full" },
  { slug: "tebex-setup", replacedBy: "website-basic (Tebex folded in)" },
  { slug: "tebex-store-audit", replacedBy: "website-basic" },
  { slug: "store-audit-rebuild", replacedBy: "website-basic" },
  // Dev hours repriced to the €85/hr ladder
  { slug: "dev-hours-5", replacedBy: "dev-time-5" },
  { slug: "dev-hours-10", replacedBy: "dev-time-10" },
  { slug: "dev-hours-20", replacedBy: "dev-time-20" },
  { slug: "dev-hours", replacedBy: "dev-time-5 / dev-time-10 / dev-time-20" },
  // Care plan renamed / entry-level care tier retired (2026-07-14: one maintenance plan)
  { slug: "care-plan", replacedBy: "server-maintenance" },
  { slug: "maintenance", replacedBy: "server-maintenance" },
  { slug: "care-essentials", replacedBy: "server-maintenance" },
  // One-off / partner items not reconfirmed in the R2 audit
  { slug: "cinematic-trailer", replacedBy: "(cut — re-add on owner request)" },
  // Legacy member coaching SKUs stay member-only in the member area, off the
  // public storefront — deactivate the public store copies if present.
  { slug: "one-on-one-bundle-3", replacedBy: "member area" },
  { slug: "one-on-one-bundle-5", replacedBy: "member area" },
  { slug: "consultancy-package-4", replacedBy: "member area" },
  { slug: "discord-setup-essential", replacedBy: "discord-setup" },
  { slug: "discord-setup-complete", replacedBy: "discord-setup" },
  { slug: "anticheat-install", replacedBy: "anti-cheat-config" },
  { slug: "script-conflict-resolver", replacedBy: "VIP (scoped debugging)" },
  { slug: "done-with-you-launch", replacedBy: "strategy-consultation" },
  { slug: "script-certification", replacedBy: "strategy-consultation" },
];

const DRY_RUN = process.argv.includes("--dry-run");

function euros(cents: number): string {
  return (cents / 100).toFixed(2);
}

function dollars(cents: number): string {
  return (cents / 100).toFixed(2);
}

/**
 * Inverse-solve the USD cents base whose real pppPrice(usd,"EUR") equals
 * `eurTargetMinor` exactly. Never reimplement the PPP math — search it.
 */
function deriveUsdBaseForEurTarget(
  eurTargetMinor: number,
  pppPrice: (usdCents: number, currency: "EUR") => number
): { usdBaseMinor: number; deltaMinor: number } {
  const hi = Math.ceil(eurTargetMinor * 1.5);
  let closestOver: { usd: number; eur: number } | null = null;
  for (let usd = eurTargetMinor; usd <= hi; usd++) {
    const eur = pppPrice(usd, "EUR");
    if (eur === eurTargetMinor) return { usdBaseMinor: usd, deltaMinor: 0 };
    if (eur > eurTargetMinor && closestOver === null) closestOver = { usd, eur };
  }
  if (closestOver) return { usdBaseMinor: closestOver.usd, deltaMinor: closestOver.eur - eurTargetMinor };
  return { usdBaseMinor: eurTargetMinor, deltaMinor: 0 };
}

export async function seedAddonProducts(
  suppliedClient?: PrismaClient,
  { activateNew = false }: { activateNew?: boolean } = {},
) {
  const { pppPrice, localizedAddonMinor } = await import("../src/lib/pricing-matrix");

  const derived = CATALOG.map((a) => ({
    entry: a,
    ...deriveUsdBaseForEurTarget(a.eurTargetMinor, pppPrice),
  }));

  if (DRY_RUN) {
    console.log("MODE: DRY-RUN (no DB import, no reads, no writes)\n");
    console.log(`Planned catalog upserts (${CATALOG.length}):`);
    for (const { entry: a, usdBaseMinor, deltaMinor } of derived) {
      const resultEur = localizedAddonMinor(usdBaseMinor, "EUR");
      const resultUsd = localizedAddonMinor(usdBaseMinor, "USD");
      const deltaNote = deltaMinor > 0 ? ` [NO EXACT MATCH, +${euros(deltaMinor)} EUR over target]` : "";
      console.log(
        `  ${a.slug}: usd base ${dollars(usdBaseMinor)} USD -> displays ${euros(resultEur)} EUR / ${dollars(resultUsd)} USD` +
          ` — "${a.title}" [${a.pathTag}, sort ${a.sortOrder}]${deltaNote}`
      );
    }
    console.log(`\nPlanned deactivations (${SUPERSEDED.length}):`);
    for (const s of SUPERSEDED) {
      console.log(`  would deactivate (superseded by ${s.replacedBy}): ${s.slug}`);
    }
    console.log("\ndone (dry-run)");
    return;
  }

  const client = suppliedClient ?? (await import("../src/lib/db")).db;
  let created = 0, updated = 0, skippedLive = 0, deactivated = 0, deactivateSkipped = 0;

  // Opt-in force path: normally the seed protects owner-activated rows (never
  // reverts them to inactive drafts). FORCE_UPDATE_ACTIVE=slug1,slug2 lets a
  // deliberate reprice/recopy update those live rows IN PLACE (isActive kept).
  const forceUpdate = new Set(
    (process.env.FORCE_UPDATE_ACTIVE ?? "").split(",").map((s) => s.trim()).filter(Boolean),
  );

  for (const { entry: a, usdBaseMinor, deltaMinor } of derived) {
    if (deltaMinor > 0) {
      console.log(`WARNING: ${a.slug} has no exact USD base for ${euros(a.eurTargetMinor)} EUR — seeding ${dollars(usdBaseMinor)} USD, which displays ${euros(a.eurTargetMinor + deltaMinor)} EUR (+${euros(deltaMinor)} over target)`);
    }
    const existing = await client.product.findUnique({ where: { slug: a.slug } });
    const presentation = publicProductPresentation({
      ...a,
      type: "service",
      membershipRequired: a.membershipRequired ?? false,
    });
    const approvedForPublication = presentation !== null;
    if (existing && existing.isActive && approvedForPublication && !forceUpdate.has(a.slug)) {
      skippedLive++;
      console.log(`skip (owner already activated, not touching): ${a.slug}`);
      continue;
    }
    if (existing?.isActive && forceUpdate.has(a.slug)) {
      console.log(`FORCE-UPDATE active row in place (price + copy): ${a.slug}`);
    }
    const data = {
      title: presentation?.title ?? a.title,
      price: usdBaseMinor,
      type: "service",
      // Only the reviewed public-product registry can make a seed row live.
      // Unreviewed legacy rows are retired even when an old caller requests
      // activation or the database still marks them active.
      isActive: approvedForPublication && (existing?.isActive ?? activateNew),
      membershipRequired: a.membershipRequired ?? false,
      deliveryChannel: "ticket",
      outcomePromise: presentation?.outcomePromise ?? a.outcomePromise,
      description: presentation?.description ?? a.description,
      ticketInstructions: a.ticketInstructions,
      pathTag: a.pathTag,
      sortOrder: a.sortOrder,
    };
    if (existing) {
      await client.product.update({ where: { slug: a.slug }, data });
      updated++;
      console.log(`updated (inactive draft refreshed): ${a.slug} @ ${euros(a.eurTargetMinor)} EUR (usd base ${dollars(usdBaseMinor)})`);
    } else {
      await client.product.create({ data: { slug: a.slug, ...data } });
      created++;
      console.log(`created (inactive): ${a.slug} @ ${euros(a.eurTargetMinor)} EUR (usd base ${dollars(usdBaseMinor)})`);
    }
  }

  for (const s of SUPERSEDED) {
    const existing = await client.product.findUnique({ where: { slug: s.slug } });
    if (!existing) { deactivateSkipped++; continue; }
    const marker = `[Superseded by ${s.replacedBy}] `;
    const description = existing.description.startsWith("[Superseded by") ? existing.description : marker + existing.description;
    await client.product.update({ where: { slug: s.slug }, data: { isActive: false, description } });
    deactivated++;
    console.log(`deactivated (superseded by ${s.replacedBy}): ${s.slug}`);
  }

  console.log(`\ndone: ${created} created, ${updated} updated, ${skippedLive} skipped (live), ${deactivated} deactivated, ${deactivateSkipped} deactivate-skipped (not found)`);
  if (!suppliedClient) await client.$disconnect();
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  seedAddonProducts().catch((e) => { console.error(e); process.exit(1); });
}
