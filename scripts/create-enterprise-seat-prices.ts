/**
 * Create flat $50/seat Stripe Prices for the Enterprise tier and wire them onto
 * the enterprise SubscriptionTier row, so Enterprise members can add team seats
 * self-serve (instead of contact-sales).
 *
 * Pattern mirrors scripts/rebuild-stripe-prices.ts: an AED-base recurring Price
 * with USD/EUR/GBP currency_options on a per-tier "Seat Extension" product, so
 * the subscription's currency always has a matching option.
 *
 * $50/seat/month, scaled by interval so per-month cost stays flat:
 *   monthly  = $50    quarterly = $150 ($50 x3)    yearly = $600 ($50 x12)
 *
 * Idempotent: skips any interval the tier already has a seat price for.
 * Run:  npx tsx --env-file=.env.production scripts/create-enterprise-seat-prices.ts
 *       (add DRY_RUN=1 to preview without creating anything)
 */
import Stripe from "stripe";
import { PrismaClient } from "../src/generated/prisma/client";
import { PrismaMariaDb } from "@prisma/adapter-mariadb";

const DRY_RUN = process.env.DRY_RUN === "1" || process.env.DRY_RUN === "true";

const u = new URL(process.env.DATABASE_URL!);
const db = new PrismaClient({
  adapter: new PrismaMariaDb({
    host: u.hostname, port: u.port ? Number(u.port) : 3306,
    user: decodeURIComponent(u.username), password: decodeURIComponent(u.password),
    database: u.pathname.replace(/^\//, ""), connectionLimit: 5,
  }),
});
const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!);

const AED_PER_USD = 3.67; // Stripe account settlement peg
const usd = (n: number) => n; // minor units already

// $50/seat/month, scaled per interval. usd/eur/gbp flat; aed = USD x peg.
interface SeatSpec {
  interval: "monthly" | "quarterly" | "yearly";
  usdMinor: number;
  seatDbField: "stripeSeatPriceMonthly" | "stripeSeatPriceQuarterly" | "stripeSeatPriceYearly";
  amountField: "seatPriceMonthly" | "seatPriceQuarterly" | "seatPriceYearly";
  recurring: Stripe.PriceCreateParams.Recurring;
  nickname: string;
}

const SPECS: SeatSpec[] = [
  { interval: "monthly", usdMinor: usd(5000), seatDbField: "stripeSeatPriceMonthly", amountField: "seatPriceMonthly", recurring: { interval: "month" }, nickname: "Enterprise Seat (Monthly)" },
  { interval: "quarterly", usdMinor: usd(15000), seatDbField: "stripeSeatPriceQuarterly", amountField: "seatPriceQuarterly", recurring: { interval: "month", interval_count: 3 }, nickname: "Enterprise Seat (Quarterly)" },
  { interval: "yearly", usdMinor: usd(60000), seatDbField: "stripeSeatPriceYearly", amountField: "seatPriceYearly", recurring: { interval: "year" }, nickname: "Enterprise Seat (Yearly)" },
];

async function ensureSeatProduct(): Promise<Stripe.Product> {
  const metaKey = "quasar_seat_tier";
  let starting_after: string | undefined;
  for (let i = 0; i < 10; i++) {
    const page = await stripe.products.list({ limit: 100, active: true, starting_after });
    const match = page.data.find((p) => p.metadata[metaKey] === "enterprise");
    if (match) return match;
    if (!page.has_more) break;
    starting_after = page.data[page.data.length - 1]?.id;
  }
  if (DRY_RUN) return { id: "prod_DRYRUN" } as Stripe.Product;
  return stripe.products.create({
    name: "FiveM Coach by Quasar Enterprise - Seat Extension",
    metadata: { [metaKey]: "enterprise" },
    description: "Extra seat on an active Enterprise membership ($50 per seat / month).",
  });
}

async function main() {
  console.log(`=== Enterprise $50 seat prices ${DRY_RUN ? "(DRY RUN)" : "(LIVE)"} ===`);
  const tier = await db.subscriptionTier.findUnique({
    where: { slug: "enterprise" },
    select: {
      id: true,
      stripeSeatPriceMonthly: true, stripeSeatPriceQuarterly: true, stripeSeatPriceYearly: true,
    },
  });
  if (!tier) throw new Error("enterprise tier not found");

  const seatProduct = await ensureSeatProduct();
  console.log("seat product:", seatProduct.id);

  const updates: Record<string, string | number> = {};
  for (const s of SPECS) {
    const existing = tier[s.seatDbField];
    if (existing) {
      console.log(`skip ${s.interval}: already set (${existing})`);
      continue;
    }
    const aed = Math.round((s.usdMinor / 100) * AED_PER_USD) * 100; // whole AED, minor
    const params: Stripe.PriceCreateParams = {
      product: seatProduct.id,
      currency: "aed",
      unit_amount: aed,
      nickname: s.nickname,
      recurring: s.recurring,
      currency_options: {
        usd: { unit_amount: s.usdMinor },
        eur: { unit_amount: s.usdMinor },
        gbp: { unit_amount: s.usdMinor },
      },
      metadata: { quasar_seat_tier: "enterprise", interval: s.interval },
    };
    if (DRY_RUN) {
      console.log(`DRY create ${s.interval}: aed ${aed} / usd ${s.usdMinor} recurring=${JSON.stringify(s.recurring)}`);
      continue;
    }
    const price = await stripe.prices.create(params);
    console.log(`created ${s.interval}: ${price.id} (usd ${s.usdMinor})`);
    updates[s.seatDbField] = price.id;
    updates[s.amountField] = s.usdMinor; // USD reference for the modal display
  }

  if (!DRY_RUN && Object.keys(updates).length > 0) {
    await db.subscriptionTier.update({ where: { id: tier.id }, data: updates });
    console.log("tier updated:", JSON.stringify(updates));
  }
  console.log("done");
  await db.$disconnect();
}

main().catch((e) => { console.error("ERR", e); process.exit(1); });

