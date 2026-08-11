/**
 * One-shot: create the "Enterprise Dev Hours" Stripe product + 5 one-time
 * discrete price packages (AED base + USD currency_option). Additive + safe —
 * creates new objects, touches nothing existing. Idempotent on the product
 * (looked up by metadata); re-running creates a second set of prices.
 *
 * Usage: npx tsx scripts/setup-enterprise-hours.ts
 * After it prints the price IDs, paste them into src/lib/enterprise-hours.ts.
 */

import "dotenv/config";
import Stripe from "stripe";
import { HOUR_PACKAGES } from "../src/lib/enterprise-hours";

const stripeKey = process.env.STRIPE_SECRET_KEY;
if (!stripeKey) {
  console.error("ERROR: STRIPE_SECRET_KEY not found in .env");
  process.exit(1);
}
const stripe = new Stripe(stripeKey);

const PRODUCT_META_KEY = "quasar_hours_product";
const PRODUCT_META_VALUE = "enterprise";

async function findProductByMetadata(): Promise<Stripe.Product | null> {
  let starting_after: string | undefined;
  for (let i = 0; i < 10; i++) {
    const page = await stripe.products.list({ limit: 100, active: true, starting_after });
    const match = page.data.find((p) => p.metadata[PRODUCT_META_KEY] === PRODUCT_META_VALUE);
    if (match) return match;
    if (!page.has_more) return null;
    starting_after = page.data[page.data.length - 1]?.id;
  }
  return null;
}

async function run() {
  console.log("Setting up Enterprise Dev Hours product + prices…\n");

  let product = await findProductByMetadata();
  if (product) {
    console.log(`Reusing product ${product.id}`);
  } else {
    product = await stripe.products.create({
      name: "FiveM Coach by Quasar - Enterprise Dev Hours",
      description: "One-time scoped development hours from the Quasar team. EUR 500 for 8 hours, then EUR 60/hr.",
      metadata: { [PRODUCT_META_KEY]: PRODUCT_META_VALUE },
    });
    console.log(`Created product ${product.id}`);
  }

  console.log("\nPrices (paste these into src/lib/enterprise-hours.ts):\n");
  for (const pkg of HOUR_PACKAGES) {
    const price = await stripe.prices.create({
      product: product.id,
      currency: "aed",
      unit_amount: pkg.aedMinor,
      nickname: `Enterprise ${pkg.label}`,
      currency_options: {
        usd: { unit_amount: pkg.usdMinor },
        eur: { unit_amount: pkg.eurMinor },
        gbp: { unit_amount: pkg.gbpMinor },
      },
      metadata: { quasar_hours: String(pkg.hours) },
    });
    console.log(
      `  ${pkg.label.padEnd(9)} -> "${price.id}"  (AED ${(pkg.aedMinor / 100).toFixed(2)} | EUR ${(pkg.eurMinor / 100).toFixed(2)} | $${(pkg.usdMinor / 100).toFixed(2)} | GBP ${(pkg.gbpMinor / 100).toFixed(2)})`,
    );
  }

  console.log("\nDone.");
}

run().catch((e) => {
  console.error(e);
  process.exit(1);
});

