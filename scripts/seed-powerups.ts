// Seed the power-up catalog (commerce Phase 2). Idempotent upserts by slug.
// Run: npx tsx --env-file=.env scripts/seed-powerups.ts
//
// Each power-up maps to a documented owner pain and delivers through the
// existing ticket pipeline (deliveryChannel "ticket" auto-opens a
// ServiceTicket on purchase). Prices anchored against Elite ($34.99/mo
// yearly-effective) and Enterprise dev hours ($50-72/hr).

import { db } from "../src/lib/db";

const POWERUPS = [
  {
    slug: "stack-diagnostics",
    title: "Stack Diagnostics",
    price: 29900,
    powerUpCategory: "stack",
    outcomePromise: "Know exactly what to fix first across your whole resource stack",
    description:
      "We go through your full resource list, server.cfg, and framework setup, then hand you a written priority order: what is broken, what conflicts, what to remove, and what to fix first. Delivered as a written report in your service ticket within 3-5 days.",
  },
  {
    slug: "script-rescue",
    title: "Script Rescue",
    price: 49900,
    powerUpCategory: "rescue",
    outcomePromise: "A broken core system brought back to working, with the cause explained",
    description:
      "One broken-but-critical system (inventory, jobs, phone, garage) diagnosed and brought back to a working state, with a write-up of what caused it and how to avoid the repeat. Scoped to one system per rescue.",
  },
  {
    slug: "performance-audit",
    title: "Performance Audit",
    price: 39900,
    powerUpCategory: "performance",
    outcomePromise: "resmon-verified lag causes with a fix list, not guesses",
    description:
      "We profile your server under load: resmon timings, slow queries, streamed-asset weight, event traffic. You get the evidence, the ranked offender list, and concrete fixes for the top items. Before/after numbers included when we can re-test.",
  },
  {
    slug: "monetization-blueprint",
    title: "Monetization Blueprint",
    price: 34900,
    powerUpCategory: "monetization",
    outcomePromise: "A store structure and pricing ladder designed for your city",
    description:
      "Your Tebex store rebuilt on paper: package architecture, pricing anchors, bundle math, drop calendar, and the community guardrails that keep it cosmetic-side. You implement with a checklist, or hand it to us with dev hours.",
  },
  {
    slug: "growth-launch-plan",
    title: "Growth Launch Plan",
    price: 34900,
    powerUpCategory: "growth",
    outcomePromise: "A 30-day player-growth plan built around your concept",
    description:
      "Concept sharpening, Discord funnel review, content-loop setup, creator shortlist, and a 30-day calendar with concrete actions per week. Built from your numbers, not a template.",
  },
  {
    slug: "tebex-store-buildout",
    title: "Tebex Store Build-Out",
    price: 19900,
    powerUpCategory: "tebex",
    outcomePromise: "Your Tebex store configured, structured, and ready to sell",
    description:
      "Hands-on setup of your Tebex store: categories, package pages, descriptions, delivery wiring, and trust signals. You provide the packages and assets; we make the store coherent and conversion-ready.",
  },
  {
    slug: "infra-setup",
    title: "VPS & Infra Setup",
    price: 29900,
    powerUpCategory: "infra",
    outcomePromise: "A production-grade server box: txAdmin, database, backups, restarts",
    description:
      "We set up or harden your VPS: txAdmin, MariaDB with proper indexes, scheduled restarts, backups that actually restore, and sane security defaults. Handover includes credentials hygiene and a maintenance one-pager.",
  },
  {
    slug: "differentiation-workshop",
    title: "Differentiation Workshop",
    price: 44900,
    powerUpCategory: "concept",
    outcomePromise: "A server concept players can describe in one sentence",
    description:
      "A working session on your concept: what makes your city pickable over the established ones, the one-sentence test, naming, and how the concept shows up in your listing, loading screen, and Discord. Includes a written concept brief.",
  },
];

// Legacy catalog rows (pre power-up era) shipped without outcomePromise or
// pathTag, so their store cards rendered bare and leaked through both path
// filters. Copy is derived from each product's existing description; only
// empty fields are filled so admin edits are never clobbered.
const LEGACY_BACKFILL = [
  {
    slug: "fivem-scripting-masterclass",
    pathTag: "developer",
    outcomePromise: "Go from Lua basics to advanced NUI in one structured course",
  },
  {
    slug: "server-starter-bundle",
    pathTag: "server_owner",
    outcomePromise: "Pre-configured resources and setup guides to launch your server",
  },
  {
    slug: "quasar-certified-developer",
    pathTag: "developer",
    outcomePromise: "Prove your FiveM development expertise with a certification",
  },
];

async function main() {
  for (const p of POWERUPS) {
    await db.product.upsert({
      where: { slug: p.slug },
      create: {
        ...p,
        type: "service",
        deliveryType: "manual",
        deliveryChannel: "ticket",
        membershipRequired: false,
        pathTag: "server_owner",
        isActive: true,
        sortOrder: 50,
        ticketInstructions:
          "Tell us about your server: framework, player count, what is going on, and any deadlines. We reply in this ticket within one business day to kick off.",
      },
      update: {
        price: p.price,
        powerUpCategory: p.powerUpCategory,
        outcomePromise: p.outcomePromise,
        description: p.description,
        isActive: true,
      },
    });
    console.log(`upserted: ${p.slug} ($${(p.price / 100).toFixed(2)})`);
  }

  for (const p of LEGACY_BACKFILL) {
    const existing = await db.product.findUnique({ where: { slug: p.slug } });
    if (!existing) {
      console.log(`legacy backfill skipped (not found): ${p.slug}`);
      continue;
    }
    await db.product.update({
      where: { slug: p.slug },
      data: {
        pathTag: existing.pathTag ?? p.pathTag,
        outcomePromise: existing.outcomePromise || p.outcomePromise,
      },
    });
    console.log(`legacy backfill: ${p.slug}`);
  }

  await db.$disconnect();
}

main();

