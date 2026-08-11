import "dotenv/config";
import Stripe from "stripe";
import { PrismaClient } from "../src/generated/prisma/client.js";
import { PrismaMariaDb } from "@prisma/adapter-mariadb";

// ─── Stripe tier sync ────────────────────────────────────────
//
// Reads `SubscriptionTier` rows, creates/finds matching Stripe
// Products + Prices, writes IDs back to the row.
//
// Idempotent:
//   - Product matched by metadata.quasar_tier_slug
//   - Price matched by lookup_key (tier_<slug>_<billing>)
//
// Re-run safe: existing IDs are reused, missing ones created.
//
// ⚠️  Runs against whatever STRIPE_SECRET_KEY points at.
//     If that's a live key, real Products/Prices appear in your
//     live Stripe account. Roll the key + archive the products
//     before going to production with real customers.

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

const stripeKey = process.env.STRIPE_SECRET_KEY;
if (!stripeKey) {
  console.error("STRIPE_SECRET_KEY missing. Set it in .env first.");
  process.exit(1);
}
const stripe = new Stripe(stripeKey, { typescript: true });
const isLive = stripeKey.startsWith("sk_live_");

interface BillingSpec {
  key: "monthly" | "yearly" | "quarterly" | "lifetime";
  amountField:
    | "price"
    | "yearlyPrice"
    | "quarterlyPrice"
    | "lifetimePrice";
  idField:
    | "stripePriceId"
    | "stripeYearlyPriceId"
    | "stripeQuarterlyPriceId"
    | "stripeLifetimePriceId";
  recurring: { interval: "month" | "year" } | null;
  intervalCount?: number;
}

const BILLINGS: BillingSpec[] = [
  {
    key: "monthly",
    amountField: "price",
    idField: "stripePriceId",
    recurring: { interval: "month" },
  },
  {
    key: "quarterly",
    amountField: "quarterlyPrice",
    idField: "stripeQuarterlyPriceId",
    recurring: { interval: "month" },
    intervalCount: 3,
  },
  {
    key: "yearly",
    amountField: "yearlyPrice",
    idField: "stripeYearlyPriceId",
    recurring: { interval: "year" },
  },
  {
    key: "lifetime",
    amountField: "lifetimePrice",
    idField: "stripeLifetimePriceId",
    recurring: null,
  },
];

async function findProductBySlug(slug: string): Promise<Stripe.Product | null> {
  const res = await stripe.products.search({
    query: `metadata['quasar_tier_slug']:'${slug}' AND active:'true'`,
    limit: 1,
  });
  return res.data[0] ?? null;
}

async function findPriceByLookupKey(
  lookupKey: string,
): Promise<Stripe.Price | null> {
  const res = await stripe.prices.list({
    lookup_keys: [lookupKey],
    active: true,
    limit: 1,
  });
  return res.data[0] ?? null;
}

async function ensureProduct(
  slug: string,
  name: string,
  description: string,
): Promise<Stripe.Product> {
  const existing = await findProductBySlug(slug);
  if (existing) {
    console.log(`  · product exists: ${existing.id} (${name})`);
    return existing;
  }
  const product = await stripe.products.create({
    name: `Quasar Academy — ${name}`,
    description: description || undefined,
    metadata: { quasar_tier_slug: slug },
  });
  console.log(`  + product created: ${product.id} (${name})`);
  return product;
}

async function ensurePrice(
  product: Stripe.Product,
  slug: string,
  billing: BillingSpec,
  amountCents: number,
): Promise<Stripe.Price> {
  const lookupKey = `quasar_tier_${slug}_${billing.key}`;
  const existing = await findPriceByLookupKey(lookupKey);
  if (existing) {
    if (existing.unit_amount !== amountCents) {
      console.warn(
        `  ! price ${lookupKey} amount mismatch: stripe=${existing.unit_amount} db=${amountCents}. ` +
          `Stripe prices are immutable — archive ${existing.id} manually + re-run if you need to change it.`,
      );
    }
    console.log(`  · price exists: ${existing.id} (${lookupKey})`);
    return existing;
  }

  const params: Stripe.PriceCreateParams = {
    product: product.id,
    unit_amount: amountCents,
    currency: "usd",
    lookup_key: lookupKey,
    metadata: {
      quasar_tier_slug: slug,
      quasar_billing: billing.key,
    },
  };
  if (billing.recurring) {
    params.recurring = {
      interval: billing.recurring.interval,
      ...(billing.intervalCount
        ? { interval_count: billing.intervalCount }
        : {}),
    };
  }
  const price = await stripe.prices.create(params);
  console.log(`  + price created: ${price.id} (${lookupKey} @ ${amountCents}¢)`);
  return price;
}

async function syncTier(slug: string) {
  const tier = await db.subscriptionTier.findUnique({ where: { slug } });
  if (!tier) {
    console.log(`\n[${slug}] not found — skipping`);
    return;
  }
  console.log(`\n[${slug}] ${tier.name}`);

  const product = await ensureProduct(slug, tier.name, tier.description);

  const updates: Record<string, string> = {};

  for (const billing of BILLINGS) {
    const amount = tier[billing.amountField];
    if (amount == null) {
      console.log(`  - ${billing.key}: no amount in DB, skipping`);
      continue;
    }
    const price = await ensurePrice(product, slug, billing, amount);
    updates[billing.idField] = price.id;
  }

  if (Object.keys(updates).length === 0) {
    console.log(`  (no prices to write back)`);
    return;
  }

  await db.subscriptionTier.update({
    where: { slug },
    data: updates,
  });
  console.log(`  ✓ wrote ${Object.keys(updates).length} price IDs to DB`);
}

async function main() {
  console.log(`=== Stripe tier sync (${isLive ? "LIVE" : "TEST"} mode) ===`);
  if (isLive) {
    console.log(
      "⚠️  Using LIVE key. Real Products + Prices will be created in your Stripe account.",
    );
  }

  // Sync paid tiers only — `archive` is a free tier, no Stripe needed.
  const SLUGS = ["pro", "elite", "enterprise"];
  for (const slug of SLUGS) {
    await syncTier(slug);
  }

  console.log("\n=== Verification ===");
  const tiers = await db.subscriptionTier.findMany({
    where: { slug: { in: SLUGS } },
    select: {
      slug: true,
      stripePriceId: true,
      stripeYearlyPriceId: true,
      stripeQuarterlyPriceId: true,
      stripeLifetimePriceId: true,
    },
  });
  for (const t of tiers) {
    console.log(`  ${t.slug}:`);
    console.log(`    monthly:   ${t.stripePriceId ?? "(none)"}`);
    console.log(`    quarterly: ${t.stripeQuarterlyPriceId ?? "(none)"}`);
    console.log(`    yearly:    ${t.stripeYearlyPriceId ?? "(none)"}`);
    console.log(`    lifetime:  ${t.stripeLifetimePriceId ?? "(none)"}`);
  }
}

main()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(async () => {
    await db.$disconnect();
  });

