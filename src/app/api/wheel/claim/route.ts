import { randomBytes } from "crypto";
import { NextRequest, NextResponse } from "next/server";
import Stripe from "stripe";
import { getStripeInstance } from "@/lib/stripe";
import { checkRateLimit } from "@/lib/rate-limit";
import { pickWeightedPrize, WHEEL_PRIZES, type WheelPrize } from "@/lib/wheel-prizes";

// ---------------------------------------------------------------------------
// POST /api/wheel/claim
//
// The SERVER rolls the mystery wheel and, for a discount win, mints a UNIQUE,
// time-limited, single-use Stripe promotion code. The client sends nothing that
// influences the outcome — it just animates to whatever the server returns.
//
// Why server-authoritative: the previous design shipped the real promo codes to
// the browser (readable via View-Source) AND let the client name the prize it
// "won", so a crafted `POST {prizeId:"qa100"}` minted a free-plan code on demand.
// Now the codes never reach the client and the percentage is chosen server-side.
// ---------------------------------------------------------------------------

// How long a won code stays valid. Real expiry, drives the UI countdown.
const CLAIM_WINDOW_MINUTES = 30;

// Server-only: prizeId -> Stripe coupon. Coupon ids and percentages are NEVER
// sent to the client; they are resolved here after the server picks the prize.
const WHEEL_COUPONS: Record<string, { couponId: string; percentOff: number }> = {
  qa10: { couponId: "wheel10", percentOff: 10 },
  qa15: { couponId: "wheel15", percentOff: 15 },
  qa20: { couponId: "wheel20", percentOff: 20 },
  qa30: { couponId: "wheel30", percentOff: 30 },
  qa80: { couponId: "wheel80", percentOff: 80 },
  qa100: { couponId: "wheel100", percentOff: 100 },
};

// ── Free-plan jackpot backstop ───────────────────────────────────────────────
// qa100 mints a 100%-off ("first plan on us") code — real money. The wheel copy
// promises it is "Limited number available"; this enforces that promise AND caps
// how many free plans a scripted caller can farm in a day, independent of IP (so
// it holds even if the per-IP limit is evaded). When the daily cap is reached a
// qa100 roll is downgraded to the top everyday discount, so the user still wins.
// NOTE: this counter is in-memory (per pm2 process) — a best-effort backstop, not
// a hard ledger. Tune WHEEL_JACKPOT_DAILY_CAP; for a hard cap, back it with the DB.
const JACKPOT_PRIZE_ID = "qa100";
const JACKPOT_FALLBACK_ID = "qa20";
const JACKPOT_DAILY_CAP = Math.max(0, Number(process.env.WHEEL_JACKPOT_DAILY_CAP ?? 5));

let jackpotDay = "";
let jackpotCount = 0;

function jackpotAvailable(): boolean {
  const today = new Date().toISOString().slice(0, 10); // UTC day
  if (today !== jackpotDay) {
    jackpotDay = today;
    jackpotCount = 0;
  }
  return jackpotCount < JACKPOT_DAILY_CAP;
}

// Trusted client IP. Behind Cloudflare -> cloudflared tunnel -> pm2, Cloudflare
// sets CF-Connecting-IP and overwrites any client-supplied value, so it is the
// non-spoofable hop. x-real-ip / x-forwarded-for are only fallbacks for non-CF
// paths; the leftmost x-forwarded-for is client-controllable, so it is last.
function clientIp(request: NextRequest): string {
  const cf = request.headers.get("cf-connecting-ip")?.trim();
  if (cf) return cf;
  const real = request.headers.get("x-real-ip")?.trim();
  if (real) return real;
  const forwarded = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  return forwarded || "unknown";
}

export async function POST(request: NextRequest) {
  // Rate limit per IP. Legit users spin once; this bounds scripted farming of
  // codes (including repeated attempts at the rare high-value rolls).
  const rate = checkRateLimit(`wheel:${clientIp(request)}`, 5, 60 * 60 * 1000);
  if (!rate.allowed) {
    return NextResponse.json(
      { ok: false, error: "Too many spins. Please try again later.", retryAfter: rate.retryAfter },
      { status: 429 },
    );
  }

  // The server rolls the wheel. The client cannot choose or influence the prize.
  let prize: WheelPrize = pickWeightedPrize();

  // Enforce the "limited" free-plan jackpot: past the daily cap, downgrade to the
  // top everyday discount instead of minting another 100%-off code.
  if (prize.id === JACKPOT_PRIZE_ID && !jackpotAvailable()) {
    const fallback = WHEEL_PRIZES.find((p) => p.id === JACKPOT_FALLBACK_ID);
    if (fallback) prize = fallback;
  }

  const cfg = WHEEL_COUPONS[prize.id];

  // Guide (non-discount) win, or any prize without a coupon mapping: nothing to
  // mint. The guide itself is delivered by the lead-magnet email flow.
  if (prize.kind !== "discount" || !cfg) {
    return NextResponse.json({ ok: true, prizeId: prize.id, kind: "guide" });
  }

  try {
    const stripe = getStripeInstance();
    const expiresAtSec = Math.floor(Date.now() / 1000) + CLAIM_WINDOW_MINUTES * 60;
    // Unique, unguessable, human-typeable, single-use code: e.g. SPIN20-7QK2M9.
    const code = `SPIN${cfg.percentOff}-${randomBytes(3).toString("hex").toUpperCase()}`;

    const promo = await stripe.promotionCodes.create({
      promotion: { type: "coupon", coupon: cfg.couponId },
      code,
      expires_at: expiresAtSec,
      max_redemptions: 1, // a per-win code is single-use; a leaked one dies after one redemption
      metadata: { source: "mystery-wheel-claim", prizeId: prize.id },
    });

    // Count this toward the daily free-plan cap only once the code actually minted.
    if (prize.id === JACKPOT_PRIZE_ID) jackpotCount += 1;

    return NextResponse.json({
      ok: true,
      prizeId: prize.id,
      kind: "discount",
      code: promo.code,
      percentOff: cfg.percentOff,
      expiresAt: expiresAtSec * 1000,
    });
  } catch (err) {
    console.error("POST /api/wheel/claim error:", err);
    // No static-code fallback on purpose — falling back to a shared code is what
    // leaked codes in the first place. A rare mint failure just asks for a retry.
    const status = err instanceof Stripe.errors.StripeError ? 502 : 500;
    return NextResponse.json({ ok: false, error: "Could not issue the code right now." }, { status });
  }
}

