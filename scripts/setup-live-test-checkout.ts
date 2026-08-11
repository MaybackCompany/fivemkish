/**
 * Create a throwaway LIVE $0.50/mo membership for an end-to-end purchase test.
 * Uses the existing .env.production Stripe key (same account). Idempotent by slug.
 *
 *   npx tsx scripts/setup-live-test-checkout.ts
 *
 * Creates: live Stripe Product + $0.50/mo recurring Price, and a hidden DB
 * SubscriptionTier "live-test" (permissionLevel 1 — harmless grant) wired to it.
 * Then prints the APP checkout link to share. Buying it through the app exercises
 * the full pipeline: payment -> subscription.created -> invoice.paid -> grant ->
 * Discord role -> purchase log -> ops relay. Tear down with
 * scripts/teardown-live-test-checkout.ts afterwards.
 */

import fs from "fs";
import path from "path";
import Stripe from "stripe";

function loadEnv(): void {
  const p = path.join(process.cwd(), ".env.production");
  for (const l of fs.readFileSync(p, "utf8").split(/\r?\n/)) {
    const m = l.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)$/);
    if (m && !(m[1] in process.env)) process.env[m[1]] = m[2].trim().replace(/^['"]|['"]$/g, "");
  }
}
loadEnv();

const SLUG = "live-test";
const SITE = "https://fivemcoach.com";
// $0.50 is at/under Stripe's recurring auto-charge threshold — Stripe defers it
// to customer balance instead of charging (invoice amount_due=0 → SetupIntent →
// $0 UI + broken clientSecret). $1.00 charges normally.
const AMOUNT = 100;

async function main(): Promise<void> {
  const key = process.env.STRIPE_SECRET_KEY!;
  const stripe = new Stripe(key, { typescript: true });
  console.log("stripe_mode:", key.startsWith("sk_live_") ? "LIVE" : "TEST");

  const { db } = await import("../src/lib/db");

  // Reuse an existing tier+price if this script already ran AND the price is the
  // right amount; otherwise (re)create the price at AMOUNT and repoint.
  let tier = await db.subscriptionTier.findUnique({ where: { slug: SLUG } });
  let priceId = tier?.stripePriceId ?? null;

  let priceOk = false;
  if (priceId) {
    try {
      const existing = await stripe.prices.retrieve(priceId);
      priceOk = existing.active && existing.unit_amount === AMOUNT && existing.recurring?.interval === "month";
    } catch { priceOk = false; }
  }

  if (!priceOk) {
    // Cancel any subscriptions on the stale price (the broken $0.50 ones).
    if (priceId) {
      try {
        const subs = await stripe.subscriptions.list({ price: priceId, status: "all", limit: 100 });
        for (const s of subs.data) if (s.status !== "canceled") { try { await stripe.subscriptions.cancel(s.id); } catch {} }
        await stripe.prices.update(priceId, { active: false });
      } catch {}
    }
    const product = await stripe.products.create({
      name: `LIVE TEST — $${(AMOUNT / 100).toFixed(2)}/mo (delete me)`,
      metadata: { purpose: "live-e2e-test", slug: SLUG },
    });
    const price = await stripe.prices.create({
      product: product.id,
      currency: "usd",
      unit_amount: AMOUNT,
      recurring: { interval: "month" },
      metadata: { purpose: "live-e2e-test" },
    });
    priceId = price.id;
    console.log("created Stripe product+price:", product.id, priceId, `$${(AMOUNT / 100).toFixed(2)}/mo`);
  } else {
    console.log("reusing Stripe price:", priceId);
  }

  if (!tier) {
    tier = await db.subscriptionTier.create({
      data: {
        name: "Live Test",
        slug: SLUG,
        description: `Throwaway $${(AMOUNT / 100).toFixed(2)}/mo tier for live billing E2E. Delete after testing.`,
        price: AMOUNT,
        permissionLevel: 1, // harmless — no real elevation
        stripePriceId: priceId,
        isActive: true,
        visible: false, // hidden from public pricing/store
        featuresJson: JSON.stringify(["Live E2E test tier"]),
      },
    });
    console.log("created DB tier:", tier.id, SLUG);
  } else if (tier.stripePriceId !== priceId || tier.price !== AMOUNT) {
    tier = await db.subscriptionTier.update({
      where: { id: tier.id },
      data: { stripePriceId: priceId, price: AMOUNT, isActive: true },
    });
    console.log("repointed DB tier:", tier.id, "->", priceId, `$${(AMOUNT / 100).toFixed(2)}`);
  } else {
    console.log("reusing DB tier:", tier.id);
  }

  await db.$disconnect();

  const link = `${SITE}/en/checkout?tier=${SLUG}&billing=monthly&path=server_owner&step=1&source=live-test`;
  console.log("\n=== SHARE THIS CHECKOUT LINK ===\n" + link + "\n");
  console.log("Pay $0.50 through it (log in or guest). Watch your Discord ops webhook for the event feed.");
}

main().catch((e) => { console.error("FATAL:", e?.message ?? e); process.exit(1); });

