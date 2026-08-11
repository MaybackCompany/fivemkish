/**
 * Sync tier-1 currency_options to every Stripe Price referenced in the DB.
 *
 * WHY: our invariant is display=charge. The `<Price />` component shows an
 * exact amount from `src/lib/pricing-matrix.ts`; this script writes the same
 * amount onto the Stripe Price so Checkout charges it byte-for-byte.
 *
 * HOW: for each DB tier and interval, we look up the Stripe Price ID and
 * call prices.update with currency_options keyed by tier-1 currency
 * (lowercased per Stripe convention). Zero-decimal currencies (HUF) pass
 * whole units, not minor units.
 *
 * Run: pnpm tsx scripts/setup-stripe-currencies.ts
 *
 * INR gotcha: recurring Stripe charges in INR require RBI e-mandate. If not
 * configured, skip INR on recurring prices; include it only on one-time
 * (lifetime / standalone products).
 */

import "dotenv/config";
import Stripe from "stripe";
import { PrismaClient } from "../src/generated/prisma/client.js";
import { PrismaMariaDb } from "@prisma/adapter-mariadb";
import { PRICING } from "../src/lib/pricing-matrix";
import { TIER1_CURRENCIES, type Tier1Currency } from "../src/i18n/config";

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

const stripeKey = process.env.STRIPE_SECRET_KEY;
if (!stripeKey) {
  console.error("ERROR: STRIPE_SECRET_KEY not found in .env");
  process.exit(1);
}
const stripe = new Stripe(stripeKey);

type TierSlug = keyof typeof PRICING;
type Interval = "monthly" | "yearly" | "quarterly" | "lifetime";

interface PriceTarget {
  tier: TierSlug;
  interval: Interval;
  stripePriceId: string;
  /** True if the Stripe Price is recurring (excludes one-time lifetime). */
  recurring: boolean;
}

// Stripe requires lowercase currency codes.
const toStripe = (c: Tier1Currency): string => c.toLowerCase();

function buildCurrencyOptions(
  tier: TierSlug,
  interval: Interval,
  recurring: boolean,
): Record<string, Stripe.PriceUpdateParams.CurrencyOptions> {
  const row = PRICING[tier][interval as keyof (typeof PRICING)[typeof tier]];
  if (!row) return {};

  const opts: Record<string, Stripe.PriceUpdateParams.CurrencyOptions> = {};
  for (const code of TIER1_CURRENCIES) {
    // Skip USD — already the Price's base currency.
    if (code === "USD") continue;

    // INR on recurring requires RBI e-mandate config. Skip by default; it
    // still works on one-time prices (lifetime, standalone products).
    if (code === "INR" && recurring) continue;

    const amount = (row as Record<string, number | undefined>)[code];
    if (typeof amount !== "number") continue;

    opts[toStripe(code)] = { unit_amount: amount };
  }
  return opts;
}

async function collectPriceTargets(): Promise<PriceTarget[]> {
  const targets: PriceTarget[] = [];

  const tiers = await prisma.subscriptionTier.findMany({
    where: { isActive: true },
  });

  for (const t of tiers) {
    const slug = t.slug as TierSlug;
    if (!PRICING[slug]) continue;

    if (t.stripePriceId) {
      targets.push({
        tier: slug,
        interval: "monthly",
        stripePriceId: t.stripePriceId,
        recurring: true,
      });
    }
    if (t.stripeYearlyPriceId) {
      targets.push({
        tier: slug,
        interval: "yearly",
        stripePriceId: t.stripeYearlyPriceId,
        recurring: true,
      });
    }
    if (t.stripeQuarterlyPriceId) {
      targets.push({
        tier: slug,
        interval: "quarterly",
        stripePriceId: t.stripeQuarterlyPriceId,
        recurring: true,
      });
    }
    if (t.stripeLifetimePriceId) {
      targets.push({
        tier: slug,
        interval: "lifetime",
        stripePriceId: t.stripeLifetimePriceId,
        recurring: false,
      });
    }
  }

  return targets;
}

async function run() {
  console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
  console.log("  Sync currency_options to Stripe Prices");
  console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");

  const targets = await collectPriceTargets();
  console.log(`Found ${targets.length} Stripe Price(s) to update.\n`);

  let ok = 0;
  let failed = 0;

  for (const t of targets) {
    const currency_options = buildCurrencyOptions(
      t.tier,
      t.interval,
      t.recurring,
    );
    const keys = Object.keys(currency_options);
    console.log(
      `${t.tier.padEnd(11)} ${t.interval.padEnd(10)} → ${t.stripePriceId}`,
    );
    console.log(`   currencies: ${keys.join(", ")}`);

    try {
      // Stripe rejects a currency_option that matches the price's own base
      // currency (e.g. an AED option on an AED-base price). Strip it.
      const existing = await stripe.prices.retrieve(t.stripePriceId);
      const base = existing.currency;
      if (base && base in currency_options) {
        delete (currency_options as Record<string, unknown>)[base];
      }
      await stripe.prices.update(t.stripePriceId, { currency_options });
      ok++;
      console.log(`   ✓ updated (base ${base})\n`);
    } catch (err) {
      failed++;
      const msg = err instanceof Error ? err.message : String(err);
      console.log(`   ✗ ${msg}\n`);
    }
  }

  console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
  console.log(`  ${ok} updated, ${failed} failed`);
  console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");

  await prisma.$disconnect();
  if (failed > 0) process.exit(1);
}

run().catch((e) => {
  console.error(e);
  process.exit(1);
});

