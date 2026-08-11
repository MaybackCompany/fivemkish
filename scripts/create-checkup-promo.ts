import "dotenv/config";
import Stripe from "stripe";

// ─── Server Checkup discount: CHECKUP15 (15% off) ────────────────────────────
// Creates (idempotently) the Stripe Coupon + Promotion Code that the Checkup
// result email hands out and that /api/billing/promo/validate + /intent resolve.
// Run: npx tsx scripts/create-checkup-promo.ts
// Reads STRIPE_SECRET_KEY from .env via dotenv — the key is never passed on the CLI.

const COUPON_ID = "checkup15";
const CODE = "CHECKUP15";
const PERCENT_OFF = 15;

const key = process.env.STRIPE_SECRET_KEY;
if (!key) {
  console.error("ERROR: STRIPE_SECRET_KEY not found in .env");
  process.exit(1);
}
const stripe = new Stripe(key);
const mode = key.startsWith("sk_live") ? "LIVE" : key.startsWith("sk_test") ? "TEST" : "UNKNOWN";

function isMissing(err: unknown): boolean {
  return err instanceof Stripe.errors.StripeError && err.code === "resource_missing";
}

async function main() {
  // 1) Authenticate
  const acct = await stripe.accounts.retrieve();
  console.log(`AUTH_OK  account=${acct.id}  mode=${mode}`);

  // 2) Ensure coupon
  let coupon: Stripe.Coupon;
  try {
    coupon = await stripe.coupons.retrieve(COUPON_ID);
    console.log(`COUPON_EXISTS  ${coupon.id}  ${coupon.percent_off}% off  duration=${coupon.duration}  valid=${coupon.valid}`);
  } catch (err) {
    if (!isMissing(err)) throw err;
    coupon = await stripe.coupons.create({
      id: COUPON_ID,
      percent_off: PERCENT_OFF,
      duration: "once",
      name: "Checkup 15% off",
      metadata: { source: "server-checkup", purpose: "lead-magnet" },
    });
    console.log(`COUPON_CREATED  ${coupon.id}  ${coupon.percent_off}% off  duration=${coupon.duration}`);
  }

  // 3) Ensure promotion code
  const existing = await stripe.promotionCodes.list({ code: CODE, limit: 1 });
  let promo: Stripe.PromotionCode;
  if (existing.data.length > 0) {
    promo = existing.data[0];
    console.log(`PROMO_EXISTS  ${promo.code}  ${promo.id}  active=${promo.active}`);
  } else {
    promo = await stripe.promotionCodes.create({
      promotion: { type: "coupon", coupon: COUPON_ID },
      code: CODE,
      metadata: { source: "server-checkup" },
    });
    console.log(`PROMO_CREATED  ${promo.code}  ${promo.id}  active=${promo.active}`);
  }

  // 4) Verify by the same query the app uses (active lookup by code)
  const check = await stripe.promotionCodes.list({ code: CODE, active: true, limit: 1 });
  console.log(`VERIFY  ${check.data.length > 0 ? "FOUND_ACTIVE" : "NOT_FOUND"}  code=${CODE}`);
  console.log("RESULT " + JSON.stringify({ code: CODE, percentOff: PERCENT_OFF, couponId: COUPON_ID, promoId: promo.id, mode }));
}

main().catch((err) => {
  const e = err as { type?: string; code?: string; message?: string };
  console.error(`ERROR  ${e.type ?? e.code ?? "unknown"}  ${e.message ?? err}`);
  process.exit(1);
});

