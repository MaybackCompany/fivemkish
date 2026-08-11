import "dotenv/config";
import Stripe from "stripe";

// ─── Mystery-wheel coupons ───────────────────────────────────────────────────
// Provisions (idempotently) the Stripe COUPONS the wheel discounts to. At win
// time the app mints a UNIQUE, time-limited, single-use promotion code per win
// from these coupons (see /api/wheel/claim). Coupons are server-only objects —
// they are never shipped to the browser and carry no guessable code.
// Run: npx tsx scripts/create-wheel-promos.ts
// Reads STRIPE_SECRET_KEY from .env via dotenv — key never passed on the CLI.
//
// SECURITY: this script intentionally NO LONGER creates the shared, human-typeable
// promo codes (ROADMAP10 / BUILD15 / STACK20 / CLARITY30 / MYTHIC80 / JACKPOT100 /
// FIRST5). Those were shipped to the client and leaked via View-Source, so anyone
// could redeem MYTHIC80 (80%) or JACKPOT100 (100%). The app never uses them now.
// ACTION FOR OWNER: deactivate those existing promo codes in the Stripe dashboard
// (they are compromised — they were posted publicly). Deactivating a promotion
// code disables the CODE only; the underlying coupon (wheelNN) stays intact so
// per-win minting keeps working.
const COUPONS: Array<{ couponId: string; percentOff: number }> = [
  { couponId: "wheel10", percentOff: 10 },
  { couponId: "wheel15", percentOff: 15 },
  { couponId: "wheel20", percentOff: 20 },
  { couponId: "wheel30", percentOff: 30 },
  { couponId: "wheel80", percentOff: 80 },
  { couponId: "wheel100", percentOff: 100 },
];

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

async function ensureCoupon(couponId: string, percentOff: number): Promise<void> {
  try {
    const c = await stripe.coupons.retrieve(couponId);
    console.log(`  coupon EXISTS  ${c.id}  ${c.percent_off}%  duration=${c.duration}`);
  } catch (err) {
    if (!isMissing(err)) throw err;
    const c = await stripe.coupons.create({
      id: couponId,
      percent_off: percentOff,
      duration: "once",
      name: `Mystery wheel ${percentOff}% off`,
      metadata: { source: "mystery-wheel" },
    });
    console.log(`  coupon CREATED  ${c.id}  ${c.percent_off}%`);
  }
}

async function main() {
  const acct = await stripe.accounts.retrieve();
  console.log(`AUTH_OK  account=${acct.id}  mode=${mode}`);
  for (const { couponId, percentOff } of COUPONS) {
    console.log(`[${couponId}] ${percentOff}% off`);
    await ensureCoupon(couponId, percentOff);
  }
  // Verify each coupon the app mints from exists.
  for (const { couponId } of COUPONS) {
    try {
      await stripe.coupons.retrieve(couponId);
      console.log(`VERIFY ${couponId} FOUND`);
    } catch (err) {
      console.log(`VERIFY ${couponId} ${isMissing(err) ? "MISSING" : "ERROR"}`);
    }
  }
}

main().catch((err) => {
  const e = err as { type?: string; code?: string; message?: string };
  console.error(`ERROR  ${e.type ?? e.code ?? "unknown"}  ${e.message ?? err}`);
  process.exit(1);
});

