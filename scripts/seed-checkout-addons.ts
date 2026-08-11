// Seed the checkout order-bump add-ons as REAL products. Idempotent.
// Run: npx tsx --env-file=.env scripts/seed-checkout-addons.ts
//
// These ids mirror src/components/checkout/checkout-addons.ts (the checkout
// UI). Until now none existed in the DB, so a checked bump was silently
// dropped server-side: never charged, never fulfilled. Each addon gets a
// Stripe product + one-time USD price (subscription add_invoice_items needs
// a Stripe product id; the charge itself uses price_data in the buyer's
// currency at flat numeric parity with the displayed price).

import Stripe from "stripe";
import { db } from "../src/lib/db";

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY ?? "");

// These ids mirror src/components/checkout/checkout-addons.ts exactly. The old
// cheap packs (performance-fix-pack, lua-starter-pack, script-selling-blueprint,
// tebex-growth-kit, strategy-session-single) were retired from the checkout UI.
// They are intentionally NOT recreated here; leave their existing Product rows
// inactive (set isActive=false in the DB) rather than seeding them again.
//
// The 3-call bundle is sold at EUR 150. Its live Stripe price id is wired below
// (created via the Stripe API on KGA TECH FZ LLC). The two $49 kits auto-create
// USD prices on first run. Stripe charges from the resolved price id; the
// numeric `price` is the display fallback.
interface AddonSeed {
  slug: string;
  title: string;
  price: number;
  pathTag: string | null;
  description: string;
  deliveryChannel?: string;
  stripePriceId?: string;
}
const ADDONS: AddonSeed[] = [
  { slug: "server-launch-kit", title: "Server Launch Kit", price: 4900, pathTag: "server_owner",
    description: "The run-a-server track, a tuned txAdmin profile, a production server.cfg, and ready-to-import database templates. Pre-configured so you go live in a weekend, not a month." },
  { slug: "script-builder-kit", title: "Script Builder Kit", price: 4900, pathTag: "developer",
    description: "The Lua starter, our 12 production resource templates, the scripts and game-world tracks, and the Tebex script-selling blueprint. Skip the blank-file week and list on Tebex." },
  // EUR 150 one-time. Live Stripe price created via Stripe API (KGA TECH FZ LLC).
  { slug: "strategy-sessions-3pack", title: "3 Strategy Calls with Kishi and the Quasar Devs", price: 15000, pathTag: null,
    description: "Three private 1-on-1 calls with Kishi and the Quasar dev team. We map the build, review your code, and hand you a written action plan after each call.",
    deliveryChannel: "ticket", stripePriceId: "price_1TiTFK5wk9TtaRRgJtSoccFj" },
];

async function main() {
  for (const addon of ADDONS) {
    const existing = await db.product.findUnique({ where: { slug: addon.slug } });

    // The 3-call bundle is priced in EUR (EUR 150) and must NOT auto-create a
    // USD price here. Skip Stripe creation for it and let the commerce owner
    // attach the correct EUR price id manually (see TODO at the top).
    // An addon may ship an explicit (e.g. EUR) Stripe price id; prefer it and
    // never auto-create a USD price for those.
    let stripePriceId = addon.stripePriceId ?? existing?.stripePriceId ?? null;
    if (!stripePriceId) {
      const product = await stripe.products.create({
        name: addon.title,
        description: addon.description,
        metadata: { slug: addon.slug, source: "checkout_addon" },
      });
      const price = await stripe.prices.create({
        product: product.id,
        currency: "usd",
        unit_amount: addon.price,
      });
      stripePriceId = price.id;
    }

    await db.product.upsert({
      where: { slug: addon.slug },
      create: {
        slug: addon.slug,
        title: addon.title,
        price: addon.price,
        type: "addon",
        deliveryType: "manual",
        deliveryChannel: addon.deliveryChannel ?? "digital",
        membershipRequired: false,
        pathTag: addon.pathTag,
        isActive: true,
        sortOrder: 90,
        stripePriceId,
        outcomePromise: addon.description,
        description: addon.description,
        ...(addon.deliveryChannel === "ticket"
          ? {
              ticketInstructions:
                "Tell us about your project and what you want from the session. We reply here within one business day with scheduling.",
            }
          : {}),
      },
      update: {
        price: addon.price,
        stripePriceId,
        isActive: true,
      },
    });
    console.log(`upserted: ${addon.slug} (${(addon.price / 100).toFixed(2)}) price=${stripePriceId ?? "MISSING"}`);
  }

  // Retire the old cheap bumps so legacy URLs can't re-add them.
  const RETIRED = [
    "performance-fix-pack",
    "lua-starter-pack",
    "script-selling-blueprint",
    "tebex-growth-kit",
    "strategy-session-single",
  ];
  const retired = await db.product.updateMany({
    where: { slug: { in: RETIRED } },
    data: { isActive: false },
  });
  console.log(`deactivated retired bumps: ${retired.count}`);

  await db.$disconnect();
}

// This seed now: creates $49 USD Stripe prices for server-launch-kit +
// script-builder-kit, upserts strategy-sessions-3pack with its live EUR 150
// price id, and deactivates the retired cheap bumps. Run once on prod.

main();

