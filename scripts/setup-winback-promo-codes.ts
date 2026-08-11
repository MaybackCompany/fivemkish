import "dotenv/config";
import Stripe from "stripe";

// ─── Winback promo codes ─────────────────────────────────────
//
// Creates the three Stripe Coupon + Promotion Code pairs the winback emails
// reference. Idempotent — safe to run multiple times; existing codes are
// skipped. Requires STRIPE_SECRET_KEY in .env.
//
// Usage: pnpm tsx scripts/setup-winback-promo-codes.ts
//
// Codes created:
//   WINBACK20    — 20% off first month (percent_off + duration: once)
//   WINBACK50    — 50% off first month (percent_off + duration: once)
//   WINBACKLIFE  — 40% off annual prepay (percent_off + duration: once)
//
// Stripe's promotion code layer is what customers paste at checkout. The
// underlying coupon is the actual discount rule. Because checkout already
// has `allow_promotion_codes: true`, any code here that exists and is
// `active` will resolve at checkout.

const stripeKey = process.env.STRIPE_SECRET_KEY;
if (!stripeKey) {
  console.error("ERROR: STRIPE_SECRET_KEY not found in .env");
  process.exit(1);
}

const stripe = new Stripe(stripeKey);

interface WinbackCodeSpec {
  code: string;
  couponName: string;
  percentOff: number;
  maxRedemptions?: number;
}

const SPECS: WinbackCodeSpec[] = [
  { code: "WINBACK20", couponName: "Winback — 20% off first month", percentOff: 20 },
  { code: "WINBACK50", couponName: "Winback — 50% off first month", percentOff: 50 },
  { code: "WINBACKLIFE", couponName: "Winback — 40% off annual prepay", percentOff: 40 },
];

async function ensurePromotionCode(spec: WinbackCodeSpec): Promise<void> {
  const existing = await stripe.promotionCodes.list({
    code: spec.code,
    limit: 1,
  });

  if (existing.data.length > 0) {
    const promo = existing.data[0];
    console.log(
      `  ✓ ${spec.code} already exists (id=${promo.id}, active=${promo.active})`,
    );
    return;
  }

  const coupon = await stripe.coupons.create({
    name: spec.couponName,
    percent_off: spec.percentOff,
    duration: "once",
    metadata: { purpose: "winback", code: spec.code },
  });

  const promo = await stripe.promotionCodes.create({
    promotion: { type: "coupon", coupon: coupon.id },
    code: spec.code,
    metadata: { purpose: "winback" },
    ...(spec.maxRedemptions ? { max_redemptions: spec.maxRedemptions } : {}),
  });

  console.log(
    `  + created ${spec.code} (coupon=${coupon.id}, promo=${promo.id}, -${spec.percentOff}%)`,
  );
}

async function main(): Promise<void> {
  console.log("Setting up Stripe winback promo codes...\n");

  for (const spec of SPECS) {
    try {
      await ensurePromotionCode(spec);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      console.error(`  ✗ ${spec.code} failed: ${msg}`);
    }
  }

  console.log("\nDone. Codes are usable immediately at checkout.");
}

main()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error(err);
    process.exit(1);
  });

