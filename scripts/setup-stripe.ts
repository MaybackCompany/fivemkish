import "dotenv/config";
import Stripe from "stripe";
import { PrismaClient } from "../src/generated/prisma/client.js";
import { PrismaMariaDb } from "@prisma/adapter-mariadb";

// ─── Database Setup ──────────────────────────────────────────

const dbUrlRaw = process.env.DATABASE_URL;
if (!dbUrlRaw) {
  console.error("ERROR: DATABASE_URL not found in .env");
  process.exit(1);
}
const dbUrl = new URL(dbUrlRaw);
const adapter = new PrismaMariaDb({
  host: dbUrl.hostname,
  port: dbUrl.port ? Number(dbUrl.port) : 3306,
  user: decodeURIComponent(dbUrl.username),
  password: decodeURIComponent(dbUrl.password),
  database: dbUrl.pathname.replace(/^\//, ""),
  connectionLimit: 5,
});
const prisma = new PrismaClient({ adapter });

// ─── Stripe Setup ────────────────────────────────────────────

const stripeKey = process.env.STRIPE_SECRET_KEY;
if (!stripeKey) {
  console.error("ERROR: STRIPE_SECRET_KEY not found in .env");
  process.exit(1);
}

const stripe = new Stripe(stripeKey);

// ─── Types ───────────────────────────────────────────────────

interface PriceSpec {
  nickname: string;
  amount: number; // cents
  type: "recurring" | "one_time";
  interval?: "month" | "year";
  intervalCount?: number;
  dbField: "stripePriceId" | "stripeYearlyPriceId" | "stripeQuarterlyPriceId" | "stripeLifetimePriceId";
}

interface TierSpec {
  name: string;
  slug: string;
  metadataKey: string; // value for quasar_tier
  prices: PriceSpec[];
}

interface SummaryRow {
  name: string;
  status: "created" | "exists";
}

// ─── Tier Definitions ────────────────────────────────────────

const TIERS: TierSpec[] = [
  {
    name: "Archive",
    slug: "archive",
    metadataKey: "archive",
    prices: [
      { nickname: "Archive Monthly", amount: 999, type: "recurring", interval: "month", dbField: "stripePriceId" },
      { nickname: "Archive Yearly", amount: 7999, type: "recurring", interval: "year", dbField: "stripeYearlyPriceId" },
    ],
  },
  {
    name: "Builder",
    slug: "pro",
    metadataKey: "pro",
    prices: [
      { nickname: "Builder Monthly", amount: 5499, type: "recurring", interval: "month", dbField: "stripePriceId" },
      { nickname: "Builder Quarterly", amount: 13499, type: "recurring", interval: "month", intervalCount: 3, dbField: "stripeQuarterlyPriceId" },
      { nickname: "Builder Yearly", amount: 27499, type: "recurring", interval: "year", dbField: "stripeYearlyPriceId" },
      { nickname: "Builder Lifetime", amount: 38499, type: "one_time", dbField: "stripeLifetimePriceId" },
    ],
  },
  {
    name: "Elite",
    slug: "elite",
    metadataKey: "elite",
    prices: [
      { nickname: "Elite Monthly", amount: 9799, type: "recurring", interval: "month", dbField: "stripePriceId" },
      { nickname: "Elite Quarterly", amount: 18999, type: "recurring", interval: "month", intervalCount: 3, dbField: "stripeQuarterlyPriceId" },
      { nickname: "Elite Yearly", amount: 38499, type: "recurring", interval: "year", dbField: "stripeYearlyPriceId" },
      { nickname: "Elite Lifetime", amount: 69999, type: "one_time", dbField: "stripeLifetimePriceId" },
    ],
  },
  {
    name: "Enterprise",
    slug: "enterprise",
    metadataKey: "enterprise",
    prices: [
      { nickname: "Enterprise Monthly", amount: 48999, type: "recurring", interval: "month", dbField: "stripePriceId" },
      { nickname: "Enterprise Quarterly", amount: 129999, type: "recurring", interval: "month", intervalCount: 3, dbField: "stripeQuarterlyPriceId" },
      { nickname: "Enterprise Yearly", amount: 479999, type: "recurring", interval: "year", dbField: "stripeYearlyPriceId" },
      { nickname: "Enterprise Lifetime", amount: 799999, type: "one_time", dbField: "stripeLifetimePriceId" },
    ],
  },
];

// ─── Helpers ─────────────────────────────────────────────────

async function findStripeProductByMetadata(
  key: string,
  value: string
): Promise<Stripe.Product | null> {
  const products = await stripe.products.list({ limit: 100 });
  return products.data.find((p) => p.metadata[key] === value) ?? null;
}

async function findExistingPrice(
  productId: string,
  amount: number,
  type: "recurring" | "one_time",
  interval?: string,
  intervalCount?: number
): Promise<Stripe.Price | null> {
  const prices = await stripe.prices.list({
    product: productId,
    active: true,
    limit: 100,
  });

  return (
    prices.data.find((p) => {
      if (p.unit_amount !== amount) return false;
      if (type === "one_time") return p.type === "one_time";
      if (p.type !== "recurring" || !p.recurring) return false;
      if (p.recurring.interval !== interval) return false;
      if (intervalCount && p.recurring.interval_count !== intervalCount) return false;
      if (!intervalCount && p.recurring.interval_count !== 1) return false;
      return true;
    }) ?? null
  );
}

// ─── Setup Subscription Tiers ────────────────────────────────

async function setupSubscriptionTiers(): Promise<SummaryRow[]> {
  const summary: SummaryRow[] = [];

  for (const tier of TIERS) {
    console.log(`\nProcessing tier: ${tier.name}`);

    // Check if Stripe product exists
    let product = await findStripeProductByMetadata("quasar_tier", tier.metadataKey);
    if (product) {
      console.log(`  Product "${tier.name}" already exists in Stripe`);
      summary.push({ name: `${tier.name} (Product)`, status: "exists" });
    } else {
      product = await stripe.products.create({
        name: `QuasarUniversity ${tier.name}`,
        metadata: { quasar_tier: tier.metadataKey },
      });
      console.log(`  Product "${tier.name}" created in Stripe`);
      summary.push({ name: `${tier.name} (Product)`, status: "created" });
    }

    // Create/find prices and collect DB updates
    const dbUpdate: Record<string, string> = {};

    for (const priceSpec of tier.prices) {
      const existingPrice = await findExistingPrice(
        product.id,
        priceSpec.amount,
        priceSpec.type,
        priceSpec.interval,
        priceSpec.intervalCount
      );

      if (existingPrice) {
        console.log(`  Price "${priceSpec.nickname}" already exists`);
        summary.push({ name: `  ${priceSpec.nickname}`, status: "exists" });
        dbUpdate[priceSpec.dbField] = existingPrice.id;
      } else {
        const priceParams: Stripe.PriceCreateParams = {
          product: product.id,
          currency: "usd",
          unit_amount: priceSpec.amount,
          nickname: priceSpec.nickname,
        };

        if (priceSpec.type === "recurring") {
          priceParams.recurring = {
            interval: priceSpec.interval!,
            ...(priceSpec.intervalCount ? { interval_count: priceSpec.intervalCount } : {}),
          };
        }

        const price = await stripe.prices.create(priceParams);
        console.log(`  Price "${priceSpec.nickname}" created`);
        summary.push({ name: `  ${priceSpec.nickname}`, status: "created" });
        dbUpdate[priceSpec.dbField] = price.id;
      }
    }

    // Update database
    const dbTier = await prisma.subscriptionTier.findUnique({
      where: { slug: tier.slug },
    });

    if (dbTier) {
      await prisma.subscriptionTier.update({
        where: { slug: tier.slug },
        data: dbUpdate,
      });
      console.log(`  Database updated for tier "${tier.name}"`);
    } else {
      console.warn(`  WARNING: SubscriptionTier with slug "${tier.slug}" not found in database. Skipping DB update.`);
    }
  }

  return summary;
}

// ─── Setup Products ──────────────────────────────────────────

async function setupProducts(): Promise<SummaryRow[]> {
  const summary: SummaryRow[] = [];

  const products = await prisma.product.findMany();
  console.log(`\nFound ${products.length} products in database`);

  for (const dbProduct of products) {
    console.log(`\nProcessing product: ${dbProduct.title}`);

    // Check if Stripe product exists
    let stripeProduct = await findStripeProductByMetadata("quasar_product", dbProduct.slug);

    if (stripeProduct) {
      console.log(`  Stripe product "${dbProduct.title}" already exists`);
      summary.push({ name: `${dbProduct.title} (Product)`, status: "exists" });
    } else {
      stripeProduct = await stripe.products.create({
        name: dbProduct.title,
        metadata: { quasar_product: dbProduct.slug },
      });
      console.log(`  Stripe product "${dbProduct.title}" created`);
      summary.push({ name: `${dbProduct.title} (Product)`, status: "created" });
    }

    // Find or create price
    const existingPrice = await findExistingPrice(
      stripeProduct.id,
      dbProduct.price,
      "one_time"
    );

    if (existingPrice) {
      console.log(`  Price for "${dbProduct.title}" already exists`);
      summary.push({ name: `  ${dbProduct.title} Price`, status: "exists" });

      // Ensure DB is updated even if price already existed
      await prisma.product.update({
        where: { id: dbProduct.id },
        data: { stripePriceId: existingPrice.id },
      });
    } else {
      const price = await stripe.prices.create({
        product: stripeProduct.id,
        currency: "usd",
        unit_amount: dbProduct.price,
        nickname: `${dbProduct.title} (one-time)`,
      });
      console.log(`  Price for "${dbProduct.title}" created`);
      summary.push({ name: `  ${dbProduct.title} Price`, status: "created" });

      await prisma.product.update({
        where: { id: dbProduct.id },
        data: { stripePriceId: price.id },
      });
    }

    console.log(`  Database updated for product "${dbProduct.title}"`);
  }

  return summary;
}

// ─── Main ────────────────────────────────────────────────────

async function main() {
  console.log("=== QuasarUniversity Stripe Setup ===\n");
  console.log("Connecting to Stripe...");

  // Verify Stripe connection
  try {
    await stripe.accounts.retrieve();
    console.log("Stripe connection verified.\n");
  } catch (err) {
    console.error("ERROR: Failed to connect to Stripe. Check your STRIPE_SECRET_KEY.");
    process.exit(1);
  }

  const tierSummary = await setupSubscriptionTiers();
  const productSummary = await setupProducts();

  // Print summary table
  const allSummary = [...tierSummary, ...productSummary];

  console.log("\n");
  console.log("=".repeat(55));
  console.log("  STRIPE SETUP SUMMARY");
  console.log("=".repeat(55));
  console.log(`  ${"Item".padEnd(40)} Status`);
  console.log("-".repeat(55));

  for (const row of allSummary) {
    console.log(`  ${row.name.padEnd(40)} ${row.status}`);
  }

  console.log("=".repeat(55));

  const created = allSummary.filter((r) => r.status === "created").length;
  const exists = allSummary.filter((r) => r.status === "exists").length;
  console.log(`\n  Created: ${created} | Already existed: ${exists} | Total: ${allSummary.length}`);
  console.log("\nDone.");
}

main()
  .catch((err) => {
    console.error("Fatal error:", err.message);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

