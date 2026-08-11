/**
 * One-shot migration: rebuild Stripe Prices for every subscription tier so
 * they pick up matrix-aligned currency_options.
 *
 * WHY: Stripe makes currency_options.unit_amount IMMUTABLE on existing
 * Prices. Once set, you cannot change it — you can only create a new Price.
 * This script does exactly that.
 *
 * It also creates "Seat Extension" Prices (30% of the main tier amount) so
 * checkout can add a line item per extra seat on top of the main plan.
 *
 * Safety:
 * - Never deletes anything. Old Prices are archived (active=false) so
 *   existing subscribers continue billing on them; new checkouts can't use
 *   them.
 * - Idempotent-ish: running twice creates two sets of new Prices. The DB
 *   will point at the latest set from each run. Prior orphaned Prices stay
 *   archived and harmless. Run once per matrix change.
 *
 * Usage: npx tsx scripts/rebuild-stripe-prices.ts
 */

import "dotenv/config";
import Stripe from "stripe";
import { PrismaClient } from "../src/generated/prisma/client.js";
import { PrismaMariaDb } from "@prisma/adapter-mariadb";
import { PRICING, type PriceRow } from "../src/lib/pricing-matrix";
import {
  TIER1_CURRENCIES,
  isZeroDecimal,
  type Tier1Currency,
} from "../src/i18n/config";

// ─── DB ──────────────────────────────────────────────────────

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

// ─── Stripe ──────────────────────────────────────────────────

const stripeKey = process.env.STRIPE_SECRET_KEY;
if (!stripeKey) {
  console.error("ERROR: STRIPE_SECRET_KEY not found in .env");
  process.exit(1);
}
const stripe = new Stripe(stripeKey);

// Dry-run: log every Price that WOULD be created (AED base + currency overrides)
// without touching Stripe or the DB. Run `DRY_RUN=1 npx tsx scripts/...` first.
const DRY_RUN = process.env.DRY_RUN === "1";

// ─── Constants ───────────────────────────────────────────────

type TierSlug = "archive" | "pro" | "elite" | "enterprise";
type Interval = "monthly" | "quarterly" | "yearly" | "lifetime";

interface BuildSpec {
  tier: TierSlug;
  interval: Interval;
  recurring: boolean;
  recurringInterval?: "month" | "year";
  recurringIntervalCount?: number;
  dbField:
    | "stripePriceId"
    | "stripeQuarterlyPriceId"
    | "stripeYearlyPriceId"
    | "stripeLifetimePriceId";
  seatDbField:
    | "stripeSeatPriceMonthly"
    | "stripeSeatPriceQuarterly"
    | "stripeSeatPriceYearly"
    | "stripeSeatPriceLifetime";
  seatPriceField:
    | "seatPriceMonthly"
    | "seatPriceQuarterly"
    | "seatPriceYearly"
    | "seatPriceLifetime";
  nickname: string;
  seatNickname: string;
}

const PLANS: BuildSpec[] = [
  // Archive (no quarterly, no lifetime)
  { tier: "archive",    interval: "monthly",   recurring: true,  recurringInterval: "month",                          dbField: "stripePriceId",          seatDbField: "stripeSeatPriceMonthly",   seatPriceField: "seatPriceMonthly",   nickname: "Archive Monthly",    seatNickname: "Archive Seat (Monthly)" },
  { tier: "archive",    interval: "yearly",    recurring: true,  recurringInterval: "year",                           dbField: "stripeYearlyPriceId",    seatDbField: "stripeSeatPriceYearly",    seatPriceField: "seatPriceYearly",    nickname: "Archive Yearly",     seatNickname: "Archive Seat (Yearly)" },
  // Builder
  { tier: "pro",        interval: "monthly",   recurring: true,  recurringInterval: "month",                          dbField: "stripePriceId",          seatDbField: "stripeSeatPriceMonthly",   seatPriceField: "seatPriceMonthly",   nickname: "Builder Monthly",        seatNickname: "Builder Seat (Monthly)" },
  { tier: "pro",        interval: "quarterly", recurring: true,  recurringInterval: "month", recurringIntervalCount: 3, dbField: "stripeQuarterlyPriceId", seatDbField: "stripeSeatPriceQuarterly", seatPriceField: "seatPriceQuarterly", nickname: "Builder Quarterly",      seatNickname: "Builder Seat (Quarterly)" },
  { tier: "pro",        interval: "yearly",    recurring: true,  recurringInterval: "year",                           dbField: "stripeYearlyPriceId",    seatDbField: "stripeSeatPriceYearly",    seatPriceField: "seatPriceYearly",    nickname: "Builder Yearly",         seatNickname: "Builder Seat (Yearly)" },
  { tier: "pro",        interval: "lifetime",  recurring: false,                                                       dbField: "stripeLifetimePriceId",  seatDbField: "stripeSeatPriceLifetime",  seatPriceField: "seatPriceLifetime",  nickname: "Builder Lifetime",       seatNickname: "Builder Seat (Lifetime)" },
  // Elite
  { tier: "elite",      interval: "monthly",   recurring: true,  recurringInterval: "month",                          dbField: "stripePriceId",          seatDbField: "stripeSeatPriceMonthly",   seatPriceField: "seatPriceMonthly",   nickname: "Elite Monthly",      seatNickname: "Elite Seat (Monthly)" },
  { tier: "elite",      interval: "quarterly", recurring: true,  recurringInterval: "month", recurringIntervalCount: 3, dbField: "stripeQuarterlyPriceId", seatDbField: "stripeSeatPriceQuarterly", seatPriceField: "seatPriceQuarterly", nickname: "Elite Quarterly",    seatNickname: "Elite Seat (Quarterly)" },
  { tier: "elite",      interval: "yearly",    recurring: true,  recurringInterval: "year",                           dbField: "stripeYearlyPriceId",    seatDbField: "stripeSeatPriceYearly",    seatPriceField: "seatPriceYearly",    nickname: "Elite Yearly",       seatNickname: "Elite Seat (Yearly)" },
  { tier: "elite",      interval: "lifetime",  recurring: false,                                                       dbField: "stripeLifetimePriceId",  seatDbField: "stripeSeatPriceLifetime",  seatPriceField: "seatPriceLifetime",  nickname: "Elite Lifetime",     seatNickname: "Elite Seat (Lifetime)" },
  // Enterprise
  { tier: "enterprise", interval: "monthly",   recurring: true,  recurringInterval: "month",                          dbField: "stripePriceId",          seatDbField: "stripeSeatPriceMonthly",   seatPriceField: "seatPriceMonthly",   nickname: "Enterprise Monthly", seatNickname: "Enterprise Seat (Monthly)" },
  { tier: "enterprise", interval: "quarterly", recurring: true,  recurringInterval: "month", recurringIntervalCount: 3, dbField: "stripeQuarterlyPriceId", seatDbField: "stripeSeatPriceQuarterly", seatPriceField: "seatPriceQuarterly", nickname: "Enterprise Quarterly", seatNickname: "Enterprise Seat (Quarterly)" },
  { tier: "enterprise", interval: "yearly",    recurring: true,  recurringInterval: "year",                           dbField: "stripeYearlyPriceId",    seatDbField: "stripeSeatPriceYearly",    seatPriceField: "seatPriceYearly",    nickname: "Enterprise Yearly",  seatNickname: "Enterprise Seat (Yearly)" },
  { tier: "enterprise", interval: "lifetime",  recurring: false,                                                       dbField: "stripeLifetimePriceId",  seatDbField: "stripeSeatPriceLifetime",  seatPriceField: "seatPriceLifetime",  nickname: "Enterprise Lifetime", seatNickname: "Enterprise Seat (Lifetime)" },
];

// ─── Helpers ─────────────────────────────────────────────────

/**
 * Apply 30% to an existing amount, rounded to a clean .99 ending (or whole
 * units for zero-decimal currencies like HUF).
 */
function applyThirtyPercent(amount: number, currency: string): number {
  const seat = amount * 0.30;
  if (isZeroDecimal(currency)) {
    return Math.max(100, Math.round(seat / 100) * 100);
  }
  return Math.max(99, Math.round(seat / 100) * 100 - 1);
}

/**
 * Build Stripe currency_options for a main subscription price from the
 * PRICING matrix. INR is excluded on recurring (RBI e-mandate gotcha).
 */
function buildMainCurrencyOptions(
  row: PriceRow,
  recurring: boolean,
): Record<string, Stripe.PriceCreateParams.CurrencyOptions> {
  const opts: Record<string, Stripe.PriceCreateParams.CurrencyOptions> = {};
  for (const code of TIER1_CURRENCIES) {
    if (code === "AED") continue;
    if (code === "INR" && recurring) continue;
    const amount = (row as Record<string, number | undefined>)[code];
    if (typeof amount !== "number") continue;
    opts[code.toLowerCase()] = { unit_amount: amount };
  }
  return opts;
}

/**
 * Build Stripe currency_options for a seat extension price: 30% of the
 * main row, rounded to .99. Same INR-on-recurring gate as the main row.
 */
function buildSeatCurrencyOptions(
  row: PriceRow,
  recurring: boolean,
): Record<string, Stripe.PriceCreateParams.CurrencyOptions> {
  const opts: Record<string, Stripe.PriceCreateParams.CurrencyOptions> = {};
  for (const code of TIER1_CURRENCIES) {
    if (code === "AED") continue;
    if (code === "INR" && recurring) continue;
    const amount = (row as Record<string, number | undefined>)[code];
    if (typeof amount !== "number") continue;
    opts[code.toLowerCase()] = {
      unit_amount: applyThirtyPercent(amount, code),
    };
  }
  return opts;
}

async function findProductByMetadata(
  key: string,
  value: string,
): Promise<Stripe.Product | null> {
  // list returns up to 100; we paginate if needed.
  let starting_after: string | undefined;
  for (let i = 0; i < 10; i++) {
    const page = await stripe.products.list({
      limit: 100,
      active: true,
      starting_after,
    });
    const match = page.data.find((p) => p.metadata[key] === value);
    if (match) return match;
    if (!page.has_more) return null;
    starting_after = page.data[page.data.length - 1]?.id;
  }
  return null;
}

async function ensureSeatProduct(tier: TierSlug): Promise<Stripe.Product> {
  const metaKey = "quasar_seat_tier";
  const existing = await findProductByMetadata(metaKey, tier);
  if (existing) return existing;

  const name = `FiveM Coach by Quasar ${tier[0].toUpperCase()}${tier.slice(1)} - Seat Extension`;
  return stripe.products.create({
    name,
    metadata: { [metaKey]: tier },
    description: "Extra seat on an active FiveM Coach by Quasar membership (70% off the main plan price).",
  });
}

// ─── Main ────────────────────────────────────────────────────

async function run() {
  console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
  console.log("  Rebuild Stripe Prices (main + seat) with halved PPP");
  console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");

  let priceOk = 0;
  let priceFailed = 0;
  const dbUpdates = new Map<TierSlug, Record<string, number | string>>();

  for (const spec of PLANS) {
    const tierMatrix = PRICING[spec.tier] as Record<Interval, PriceRow | undefined>;
    const row = tierMatrix[spec.interval];
    if (!row) {
      console.log(`skip ${spec.tier} ${spec.interval}: no matrix row`);
      continue;
    }

    // Enterprise is being restructured into a one-time "dev hours" product —
    // it gets its own AED prices in that rebuild, not here.
    if (spec.tier === "enterprise") {
      console.log(`skip enterprise ${spec.interval}: restructuring to one-time hours`);
      continue;
    }

    const mainProduct = await findProductByMetadata("quasar_tier", spec.tier);
    if (!mainProduct) {
      console.log(`✗ main Product for ${spec.tier} missing — run setup-stripe.ts first`);
      priceFailed++;
      continue;
    }

    // 1. Main Price (AED base — Adaptive Pricing presents buyer-local currency)
    try {
      const mainParams: Stripe.PriceCreateParams = {
        product: mainProduct.id,
        currency: "aed",
        unit_amount: row.AED,
        nickname: spec.nickname,
        currency_options: buildMainCurrencyOptions(row, spec.recurring),
      };
      if (spec.recurring) {
        mainParams.recurring = {
          interval: spec.recurringInterval!,
          ...(spec.recurringIntervalCount
            ? { interval_count: spec.recurringIntervalCount }
            : {}),
        };
      }
      const optCount = Object.keys(mainParams.currency_options ?? {}).length;
      if (DRY_RUN) {
        console.log(
          `◇ ${spec.tier.padEnd(11)} ${spec.interval.padEnd(10)} main AED ${row.AED} (+${optCount} overrides)`,
        );
      } else {
        const mainPrice = await stripe.prices.create(mainParams);
        console.log(
          `✓ ${spec.tier.padEnd(11)} ${spec.interval.padEnd(10)} → ${mainPrice.id} (AED ${row.AED})`,
        );
        const u = dbUpdates.get(spec.tier) ?? {};
        u[spec.dbField] = mainPrice.id;
        dbUpdates.set(spec.tier, u);
      }
      priceOk++;
    } catch (err) {
      priceFailed++;
      console.log(
        `✗ ${spec.tier} ${spec.interval}: ${err instanceof Error ? err.message : err}`,
      );
      continue;
    }

    // 2. Seat Extension Price (30% of main)
    if (spec.tier === "archive") continue; // no seats on archive — it's the lead/read-only tier

    try {
      const seatAed = applyThirtyPercent(row.AED, "AED");
      if (DRY_RUN) {
        console.log(`  ↳ seat ${spec.interval.padEnd(10)} AED ${seatAed}`);
        priceOk++;
      } else {
        const seatProduct = await ensureSeatProduct(spec.tier);
        const seatParams: Stripe.PriceCreateParams = {
          product: seatProduct.id,
          currency: "aed",
          unit_amount: seatAed,
          nickname: spec.seatNickname,
          currency_options: buildSeatCurrencyOptions(row, spec.recurring),
        };
        if (spec.recurring) {
          seatParams.recurring = {
            interval: spec.recurringInterval!,
            ...(spec.recurringIntervalCount
              ? { interval_count: spec.recurringIntervalCount }
              : {}),
          };
        }
        const seatPrice = await stripe.prices.create(seatParams);
        console.log(
          `  ↳ seat ${spec.interval.padEnd(10)} → ${seatPrice.id} (AED ${seatAed})`,
        );
        priceOk++;
        const u = dbUpdates.get(spec.tier) ?? {};
        u[spec.seatDbField] = seatPrice.id;
        u[spec.seatPriceField] = seatAed;
        dbUpdates.set(spec.tier, u);
      }
    } catch (err) {
      priceFailed++;
      console.log(
        `  ✗ seat ${spec.tier} ${spec.interval}: ${err instanceof Error ? err.message : err}`,
      );
    }
  }

  // Push DB updates (one statement per tier)
  if (DRY_RUN) {
    console.log("\n(DRY_RUN: skipping all Stripe + DB writes)");
  } else {
    console.log("\nWriting DB updates...");
    for (const [tier, fields] of dbUpdates) {
      await prisma.subscriptionTier.update({
        where: { slug: tier },
        data: fields,
      });
      console.log(`  ${tier}: ${Object.keys(fields).length} field(s) updated`);
    }
  }

  console.log("\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
  console.log(`  ${priceOk} Prices created, ${priceFailed} failed`);
  console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");

  await prisma.$disconnect();
  if (priceFailed > 0) process.exit(1);
}

run().catch((e) => {
  console.error(e);
  process.exit(1);
});

