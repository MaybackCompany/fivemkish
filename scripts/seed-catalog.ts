import "dotenv/config";
import { PrismaClient } from "../src/generated/prisma/client.js";
import { PrismaMariaDb } from "@prisma/adapter-mariadb";

// ─── Catalog seed ────────────────────────────────────────────
//
// Two lanes:
//   1. Public trip-wires ($7 lead products, one per path).
//      Goal: break the "capped conversion" problem by giving
//      cold traffic a paid entry under $10.
//   2. Member-only services (deliveryChannel=ticket|discord).
//      Goal: AOV + LTCV expansion inside the active
//      subscriber base. Gated to people who pay monthly.
//
// Idempotent: upsert by slug so re-running is safe.

const url = new URL(process.env.DATABASE_URL!);
const adapter = new PrismaMariaDb({
  host: url.hostname,
  port: url.port ? Number(url.port) : 3306,
  user: decodeURIComponent(url.username),
  password: decodeURIComponent(url.password),
  database: url.pathname.replace(/^\//, ""),
  connectionLimit: 10,
});
const db = new PrismaClient({ adapter });

interface SeedProduct {
  slug: string;
  title: string;
  description: string;
  price: number; // cents
  type: string;
  pathTag: string | null;
  outcomePromise: string;
  membershipRequired: boolean;
  deliveryChannel: string;
  ticketInstructions: string;
  isLeadProduct: boolean;
  sortOrder: number;
}

const LEAD_PRODUCTS: SeedProduct[] = [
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
  {
    slug: "first-script-48hours",
    title: "First Script in 48 Hours",
    description:
      "Your first working Lua resource in two days. Installed on your server. Tested. Documented. The starter kit we wish every new dev had.",
    price: 700,
    type: "lead",
    pathTag: "developer",
    outcomePromise: "A working Lua resource on your server in 48 hours.",
    membershipRequired: false,
    deliveryChannel: "instant",
    ticketInstructions: "",
    isLeadProduct: true,
    sortOrder: 2,
  },
  {
    slug: "first-tebex-sale-72hours",
    title: "First Tebex Sale in 72 Hours",
    description:
      "Package, price, and publish your first Tebex product in three days. The exact listing structure our team uses at Quasar Store.",
    price: 700,
    type: "lead",
    pathTag: "entrepreneur",
    outcomePromise: "Your first Tebex sale live within 72 hours.",
    membershipRequired: false,
    deliveryChannel: "instant",
    ticketInstructions: "",
    isLeadProduct: true,
    sortOrder: 3,
  },
];

// Trimmed 2026-07-11: the overlapping legacy services (script-conflict-resolver,
// done-with-you-launch, script-certification, tebex-store-audit, store-audit-rebuild)
// were retired into the canonical EUR catalog (scripts/seed-addon-products.ts,
// which deactivates them via SUPERSEDED). debug-triage-pack + script-review stay:
// they back the live lead-upsell funnel (src/lib/lead-upsell.ts). quarterly-strategy-review
// stays as the 4th member-only coaching SKU.
const MEMBER_SERVICES: SeedProduct[] = [
  {
    slug: "debug-triage-pack",
    title: "Debug Triage Pack",
    description:
      "Hand us a broken server. We triage crashes, conflicts, and script errors inside a private ticket. Turnaround under 48 hours.",
    price: 3900,
    type: "service",
    pathTag: "server_owner",
    outcomePromise: "A stable server in under 48 hours.",
    membershipRequired: true,
    deliveryChannel: "ticket",
    ticketInstructions:
      "Open your ticket from the dashboard. Include: server IP, FiveM artifact version, framework (ESX/QBCore/ox), and the exact error or crash log. A Quasar engineer responds within 12 business hours.",
    isLeadProduct: false,
    sortOrder: 50,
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
];

const EXISTING_SORT_ORDER: Record<string, number> = {
  "performance-fix-pack": 10,
  "lua-starter-pack": 11,
  "first-sale-blueprint-product": 12,
  "server-launch-kit": 13,
  "script-selling-blueprint": 14,
  "tebex-growth-kit": 15,
  "strategy-session-single": 20,
  "launch-review": 21,
  "coding-roadmap": 22,
  "server-growth-audit": 23,
  "tebex-conversion-audit": 24,
  "fivem-scripting-masterclass": 30,
  "monetization-roadmap": 31,
  "strategy-bundle": 32,
  "strategy-sessions-3pack": 33,
  "server-starter-bundle": 34,
  "quasar-certified-developer": 40,
  "implementation-sprint": 41,
};

async function upsertProduct(p: SeedProduct) {
  await db.product.upsert({
    where: { slug: p.slug },
    create: {
      slug: p.slug,
      title: p.title,
      description: p.description,
      price: p.price,
      type: p.type,
      pathTag: p.pathTag,
      outcomePromise: p.outcomePromise,
      membershipRequired: p.membershipRequired,
      deliveryChannel: p.deliveryChannel,
      ticketInstructions: p.ticketInstructions,
      isLeadProduct: p.isLeadProduct,
      sortOrder: p.sortOrder,
      deliveryType: p.deliveryChannel === "instant" ? "instant" : "manual",
      isActive: true,
    },
    update: {
      title: p.title,
      description: p.description,
      price: p.price,
      type: p.type,
      pathTag: p.pathTag,
      outcomePromise: p.outcomePromise,
      membershipRequired: p.membershipRequired,
      deliveryChannel: p.deliveryChannel,
      ticketInstructions: p.ticketInstructions,
      isLeadProduct: p.isLeadProduct,
      sortOrder: p.sortOrder,
      deliveryType: p.deliveryChannel === "instant" ? "instant" : "manual",
      isActive: true,
    },
  });
}

async function main() {
  console.log("=== Quasar catalog seed ===\n");

  console.log(`Upserting ${LEAD_PRODUCTS.length} lead products ($7 trip-wires)`);
  for (const p of LEAD_PRODUCTS) {
    await upsertProduct(p);
    console.log(`  + ${p.slug}`);
  }

  console.log(
    `\nUpserting ${MEMBER_SERVICES.length} member-only services (ticket/discord delivery)`,
  );
  for (const p of MEMBER_SERVICES) {
    await upsertProduct(p);
    console.log(`  + ${p.slug}`);
  }

  console.log(`\nUpdating sortOrder on ${Object.keys(EXISTING_SORT_ORDER).length} existing products`);
  for (const [slug, sortOrder] of Object.entries(EXISTING_SORT_ORDER)) {
    const existing = await db.product.findUnique({ where: { slug } });
    if (!existing) {
      console.log(`  - ${slug} (not found, skipping)`);
      continue;
    }
    await db.product.update({ where: { slug }, data: { sortOrder } });
    console.log(`  · ${slug} → ${sortOrder}`);
  }

  const totalPublic = await db.product.count({
    where: { isActive: true, membershipRequired: false },
  });
  const totalMember = await db.product.count({
    where: { isActive: true, membershipRequired: true },
  });
  const totalLeads = await db.product.count({
    where: { isActive: true, isLeadProduct: true },
  });

  console.log(`\n=== Catalog state ===`);
  console.log(`  Public products:      ${totalPublic}`);
  console.log(`  Member-only services: ${totalMember}`);
  console.log(`  Lead trip-wires:      ${totalLeads}`);
  console.log(`  Total active:         ${totalPublic + totalMember}`);
}

main()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(async () => {
    await db.$disconnect();
  });

