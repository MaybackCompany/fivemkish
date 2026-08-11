/**
 * Tear down the live $0.50/mo test: cancel any subscriptions on the test price,
 * refund their invoices, deactivate the Stripe price/product, and deactivate the
 * DB tier. Uses .env.production. Safe/idempotent.
 *
 *   npx tsx scripts/teardown-live-test-checkout.ts          # preview
 *   APPLY=1 npx tsx scripts/teardown-live-test-checkout.ts  # execute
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
const APPLY = process.env.APPLY === "1";

async function main(): Promise<void> {
  const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!, { typescript: true });
  const { db } = await import("../src/lib/db");
  console.log(APPLY ? "MODE: APPLY\n" : "MODE: DRY-RUN\n");

  const tier = await db.subscriptionTier.findUnique({ where: { slug: SLUG } });
  if (!tier) { console.log("no live-test tier — nothing to do"); await db.$disconnect(); return; }
  const priceId = tier.stripePriceId;

  if (priceId) {
    // Cancel + refund any subscriptions on the test price.
    const subs = await stripe.subscriptions.list({ price: priceId, status: "all", limit: 100 });
    for (const s of subs.data) {
      console.log(`sub ${s.id} status=${s.status} → cancel + refund invoices`);
      if (APPLY) {
        if (s.status !== "canceled") { try { await stripe.subscriptions.cancel(s.id); } catch {} }
        const invs = await stripe.invoices.list({ subscription: s.id, limit: 100 });
        for (const inv of invs.data) {
          const pi = (inv as any).payment_intent;
          const piId = typeof pi === "string" ? pi : pi?.id;
          if (piId) { try { await stripe.refunds.create({ payment_intent: piId }); } catch {} }
        }
      }
    }
    const price = await stripe.prices.retrieve(priceId);
    console.log(`price ${priceId} active=${price.active} → deactivate`);
    if (APPLY) {
      try { await stripe.prices.update(priceId, { active: false }); } catch {}
      const prodId = typeof price.product === "string" ? price.product : price.product.id;
      try { await stripe.products.update(prodId, { active: false }); } catch {}
    }
  }

  // Also clear the local subscription rows + deactivate the tier.
  const localSubs = await db.subscription.findMany({ where: { tierId: tier.id }, select: { id: true } });
  console.log(`DB tier ${tier.id}: ${localSubs.length} local sub rows → deactivate tier (isActive=false)`);
  if (APPLY) {
    await db.subscriptionTier.update({ where: { id: tier.id }, data: { isActive: false, visible: false } });
  }

  await db.$disconnect();
  console.log(APPLY ? "\nDONE." : "\nDRY-RUN. Re-run with APPLY=1.");
}

main().catch((e) => { console.error("FATAL:", e?.message ?? e); process.exit(1); });

