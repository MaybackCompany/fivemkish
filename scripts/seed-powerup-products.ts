// Seed ONLY the six products the pricing-page Powerups grid links to.
// (seed-catalog.ts was never run against prod, so all six "Add in store" CTAs
// pointed at missing slugs — dead sell path, found 2026-07-04.) Entries are
// verbatim from scripts/seed-catalog.ts; the other unvetted catalog entries
// stay unseeded on purpose pending the owner's catalog decision.
// Run: npx tsx --env-file=.env.production scripts/seed-powerup-products.ts
import { db } from "../src/lib/db";

const SIX = [
  {
    slug: "tebex-store-audit",
    title: "Tebex Store Audit",
    description:
      "Send your Tebex store URL. We audit pricing, packaging, copy, and storefront design. Written report with prioritized fixes.",
    price: 14900,
    type: "service",
    pathTag: "entrepreneur",
    outcomePromise: "A prioritized fix list for your Tebex store in 5 days.",
    membershipRequired: true,
    deliveryChannel: "ticket",
    ticketInstructions:
      "Open a ticket with your Tebex store URL + current monthly revenue (honest). Audit report delivered in 5 business days.",
    isLeadProduct: false,
    sortOrder: 55,
  },
  {
    slug: "done-with-you-launch",
    title: "Done-With-You Server Launch",
    description:
      "Two weeks of guided execution. We set up framework, install resources, configure txAdmin, harden your server. You drive, we steer.",
    price: 39900,
    type: "service",
    pathTag: "server_owner",
    outcomePromise: "A production-ready server in 14 days, built with you.",
    membershipRequired: true,
    deliveryChannel: "ticket",
    ticketInstructions:
      "Open a ticket with your current server status (fresh VPS / existing server / stuck). We schedule a kickoff call and begin the 14-day build the next business day.",
    isLeadProduct: false,
    sortOrder: 52,
  },
  {
    slug: "quarterly-strategy-review",
    title: "Quarterly Strategy Review",
    description:
      "Ninety-day partnership. A private Discord channel with a Quasar strategist. Weekly async check-ins, monthly 1-on-1 calls, quarterly review.",
    price: 29900,
    type: "service",
    pathTag: null,
    outcomePromise: "Ninety days of strategist access inside a private Discord channel.",
    membershipRequired: true,
    deliveryChannel: "discord",
    ticketInstructions:
      "Check your confirmation email for the private Discord invite. Your strategist messages you within 24 hours to schedule the kickoff call.",
    isLeadProduct: false,
    sortOrder: 57,
  },
  {
    slug: "script-review",
    title: "Script Review",
    description:
      "Submit your Lua resource. A Quasar engineer reviews for performance, security, and Tebex-marketability. You get a written report and a 20-minute call.",
    price: 9900,
    type: "service",
    pathTag: "developer",
    outcomePromise: "A written review + 20-minute call on your Lua resource.",
    membershipRequired: true,
    deliveryChannel: "ticket",
    ticketInstructions:
      "Attach your resource (zip) inside the ticket. Note the framework and FiveM API calls you want us to focus on. Report delivered within 5 business days.",
    isLeadProduct: false,
    sortOrder: 53,
  },
  {
    slug: "script-conflict-resolver",
    title: "Script Conflict Resolver",
    description:
      "Two resources fighting each other? We isolate the conflict, patch the exports, and ship a resolved build back to you.",
    price: 4900,
    type: "service",
    pathTag: "server_owner",
    outcomePromise: "Resolved script conflict, shipped back as a working build.",
    membershipRequired: true,
    deliveryChannel: "ticket",
    ticketInstructions:
      "Open a ticket with both resource folders (zipped) and a short description of the conflict behavior. We patch, test, and return a resolved build.",
    isLeadProduct: false,
    sortOrder: 51,
  },
  {
    slug: "server-launch-blueprint-7day",
    title: "7-Day Server Launch Blueprint",
    description:
      "The exact 7-day punch list we run with every new Elite client. Frameworks, scripts, hosting, launch day. No fluff. Results on day seven.",
    price: 700,
    type: "lead",
    pathTag: "server_owner",
    outcomePromise: "A live server in 7 days, no guesswork.",
    membershipRequired: false,
    deliveryChannel: "instant",
    ticketInstructions: "",
    isLeadProduct: true,
    sortOrder: 1,
  },
];

async function main() {
  for (const p of SIX) {
    await db.product.upsert({
      where: { slug: p.slug },
      create: {
        ...p,
        deliveryType: p.deliveryChannel === "instant" ? "instant" : "manual",
        isActive: true,
      },
      update: {
        ...p,
        deliveryType: p.deliveryChannel === "instant" ? "instant" : "manual",
        isActive: true,
      },
    });
    console.log(`upserted: ${p.slug} ($${(p.price / 100).toFixed(2)})`);
  }
  await db.$disconnect();
}

main();

