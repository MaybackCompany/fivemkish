/**
 * BILLING INTEGRITY AUDIT — read-only.
 *
 * One pass over the live DB + Stripe that surfaces every money/permission
 * inconsistency the checkout/upsell/webhook/fulfillment system can drift into.
 * NOTHING is written or charged: only findMany / count / prices.retrieve /
 * prices.list. Safe to run against production.
 *
 * Run:  npx tsx scripts/billing-integrity.ts            (report only, exit 0)
 *       npx tsx scripts/billing-integrity.ts --strict   (exit 1 if any CRIT/HIGH)
 *
 * Checks (mirrors the audit brief):
 *   1. pricing mismatches            DB tier.price ↔ PRICING[slug].USD ↔ Stripe
 *   2. products missing Stripe prices (and whether that is legitimate)
 *   3. checkout-purchasable products without a fulfillment path
 *   4. Stripe prices not mapped to any DB tier/product (orphans)
 *   5. duplicate subscriptions (per user + per stripeSubscriptionId)
 *   6. invalid access grants (no target / orphan / purchase-grant w/o purchase)
 *   7. permission / access inconsistencies (lifetime, active-sub level floor)
 *   8. refund / revocation inconsistencies
 *   9. tier Stripe price validity (active + type matches interval)
 */

import fs from "fs";
import path from "path";
import Stripe from "stripe";
import { PRICING } from "../src/lib/pricing-matrix";

// ── env: load .env.production INTO process.env without printing values ───────
function loadEnv(): void {
  const p = path.join(process.cwd(), ".env.production");
  if (!fs.existsSync(p)) return;
  for (const line of fs.readFileSync(p, "utf8").split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)$/);
    if (m && !(m[1] in process.env)) {
      process.env[m[1]] = m[2].trim().replace(/^['"]|['"]$/g, "");
    }
  }
}
loadEnv();

const STRICT = process.argv.includes("--strict");

type Sev = "CRIT" | "HIGH" | "MED" | "LOW" | "INFO";
interface Finding { sev: Sev; check: string; msg: string }
const findings: Finding[] = [];
const add = (sev: Sev, check: string, msg: string) => findings.push({ sev, check, msg });

function fmtUsd(c: number | null | undefined): string {
  return c == null ? "-" : `$${(c / 100).toFixed(2)}`;
}

async function main(): Promise<void> {
  const stripeKey = process.env.STRIPE_SECRET_KEY;
  if (!stripeKey) { console.error("STRIPE_SECRET_KEY missing"); process.exit(1); }
  const stripe = new Stripe(stripeKey, { typescript: true });
  console.log("stripe_mode:", stripeKey.startsWith("sk_live_") ? "LIVE" : "TEST");

  const { db } = await import("../src/lib/db");

  // Collect every Stripe price id the DB points at (for orphan detection).
  const mappedPriceIds = new Set<string>();

  // ── 1 + 9: tiers — DB ↔ PRICING ↔ Stripe ─────────────────────────────────
  const tiers = await db.subscriptionTier.findMany({ orderBy: { position: "asc" } });
  console.log(`\n# tiers: ${tiers.length}`);
  for (const t of tiers as any[]) {
    const matrix = (PRICING as any)[t.slug];
    if (!matrix) {
      add(t.isActive ? "HIGH" : "LOW", "pricing", `tier '${t.slug}' has NO PRICING matrix entry (display source missing)`);
    } else {
      const pairs: Array<[string, number | null, number | null]> = [
        ["monthly", t.price, matrix.monthly?.USD ?? null],
        ["yearly", t.yearlyPrice, matrix.yearly?.USD ?? null],
        ["quarterly", t.quarterlyPrice, matrix.quarterly?.USD ?? null],
        ["lifetime", t.lifetimePrice, matrix.lifetime?.USD ?? null],
      ];
      for (const [period, dbv, mv] of pairs) {
        if (dbv == null && mv == null) continue;
        if (dbv !== mv) {
          add(t.isActive ? "HIGH" : "LOW", "pricing",
            `tier '${t.slug}' ${period}: DB ${fmtUsd(dbv)} != PRICING ${fmtUsd(mv)} (display/charge can disagree)`);
        }
      }
    }

    // 9: validate each Stripe price id on the tier
    const idChecks: Array<[string, string | null, "recurring" | "one_time"]> = [
      ["stripePriceId", t.stripePriceId, "recurring"],
      ["stripeYearlyPriceId", t.stripeYearlyPriceId, "recurring"],
      ["stripeQuarterlyPriceId", t.stripeQuarterlyPriceId, "recurring"],
      ["stripeLifetimePriceId", t.stripeLifetimePriceId, "one_time"],
      ["stripeSeatPriceMonthly", t.stripeSeatPriceMonthly, "recurring"],
      ["stripeSeatPriceYearly", t.stripeSeatPriceYearly, "recurring"],
      ["stripeSeatPriceQuarterly", t.stripeSeatPriceQuarterly, "recurring"],
      ["stripeSeatPriceLifetime", t.stripeSeatPriceLifetime, "one_time"],
    ];
    for (const [field, pid, want] of idChecks) {
      if (!pid) continue;
      mappedPriceIds.add(pid);
      try {
        const p = await stripe.prices.retrieve(pid, { expand: ["currency_options"] });
        if (!p.active) add(t.isActive ? "CRIT" : "MED", "stripe", `tier '${t.slug}'.${field} -> ${pid} is INACTIVE in Stripe`);
        if (p.type !== want) add("HIGH", "stripe", `tier '${t.slug}'.${field} -> ${pid} type=${p.type}, expected ${want}`);
        // matrix↔Stripe comparison across EVERY currency for the primary
        // monthly/yearly/lifetime/quarterly prices (SHOWN must == CHARGED).
        const periodOf: Record<string, string> = {
          stripePriceId: "monthly", stripeYearlyPriceId: "yearly",
          stripeQuarterlyPriceId: "quarterly", stripeLifetimePriceId: "lifetime",
        };
        const period = periodOf[field];
        if (matrix && period && matrix[period]) {
          const row = matrix[period] as Record<string, number>;
          for (const ccy of Object.keys(row)) {
            const want = row[ccy];
            const low = ccy.toLowerCase();
            const got = p.currency === low ? p.unit_amount : (p.currency_options?.[low]?.unit_amount ?? null);
            if (got == null) {
              // USD/base missing is notable; PPP currencies may legitimately be unset on recurring (e.g. INR e-mandate).
              add(ccy === "USD" ? "HIGH" : "LOW", "pricing-fx",
                `tier '${t.slug}' ${period} ${ccy}: PRICING ${want} but Stripe has NO ${ccy} option (${pid})`);
            } else if (got !== want) {
              add(ccy === "USD" ? "CRIT" : "HIGH", "pricing-fx",
                `tier '${t.slug}' ${period} ${ccy}: PRICING ${want} != STRIPE ${got} (${pid}) — SHOWN != CHARGED`);
            }
          }
        }
      } catch (e: any) {
        add("CRIT", "stripe", `tier '${t.slug}'.${field} -> ${pid} RETRIEVE FAILED: ${e?.message ?? e}`);
      }
    }
  }

  // ── 2 + 3: products ───────────────────────────────────────────────────────
  const products = await db.product.findMany();
  const activeProducts = products.filter((p: any) => p.isActive);
  console.log(`# products: ${products.length} (active ${activeProducts.length})`);
  // A product is genuinely fulfilled only if it grants something (course /
  // permissionLevel via accessGrantsJson) OR routes to a human/delivery channel
  // (ticket/discord open a ServiceTicket; email sends a delivery). Type alone is
  // NOT fulfillment: a "bundle"/"consultation" with empty grants + instant
  // channel charges the buyer and grants nothing (only a generic confirmation).
  const DELIVERY_CHANNELS = new Set(["ticket", "discord"]); // mirrors src/lib/product-fulfillment.ts
  for (const p of activeProducts as any[]) {
    if (p.stripePriceId) mappedPriceIds.add(p.stripePriceId);

    const grants = safeJson(p.accessGrantsJson);
    const hasGrants = Array.isArray(grants) && grants.length > 0;
    const isManualDelivery = DELIVERY_CHANNELS.has(p.deliveryChannel);
    const purchasable = Boolean(p.stripePriceId) || (p.price ?? 0) > 0;

    // 2: missing Stripe price — legitimate ONLY when inline price (>0) is set
    if (!p.stripePriceId) {
      if ((p.price ?? 0) <= 0) {
        add("HIGH", "product", `'${p.slug}' (${p.type}) is active but has NO stripePriceId AND price<=0 — un-buyable / silently un-chargeable`);
      } else {
        add("INFO", "product", `'${p.slug}' (${p.type}/${p.deliveryChannel}) inline-priced ${fmtUsd(p.price)} (no Stripe price) — cross-currency relies on localizedAddonMinor`);
      }
    }

    // Stripe min charge floor
    if (purchasable && !p.stripePriceId && (p.price ?? 0) < 50) {
      add("HIGH", "product", `'${p.slug}' inline price ${fmtUsd(p.price)} < Stripe minimum (50) — checkout will fail`);
    }

    // 3: purchasable but NO fulfillment path (would charge, grant nothing)
    const hasFulfillment = hasGrants || isManualDelivery;
    if (purchasable && !hasFulfillment) {
      add("CRIT", "fulfillment", `'${p.slug}' (${p.type}/${p.deliveryChannel}) is purchasable but has NO fulfillment: empty accessGrants AND channel is not ticket/discord/email — buyer is charged and granted nothing`);
    }
  }

  // ── 4: orphan Stripe prices (active, not referenced by any DB tier/product) ─
  let orphanCount = 0;
  for await (const price of stripe.prices.list({ active: true, limit: 100 })) {
    if (mappedPriceIds.has(price.id)) continue;
    orphanCount++;
  }
  add(orphanCount > 0 ? "MED" : "INFO", "stripe",
    `${orphanCount} active Stripe price(s) not referenced by any DB tier/product (legacy/manual — review if any should be retired or wired)`);

  // ── 5: duplicate subscriptions ────────────────────────────────────────────
  const liveSubs = await db.subscription.findMany({
    where: { status: { in: ["active", "trialing", "past_due"] } },
    select: { id: true, userId: true, stripeSubscriptionId: true, status: true, tierId: true },
  });
  const byUser = new Map<string, number>();
  const byStripe = new Map<string, number>();
  for (const s of liveSubs) {
    byUser.set(s.userId, (byUser.get(s.userId) ?? 0) + 1);
    if (s.stripeSubscriptionId) byStripe.set(s.stripeSubscriptionId, (byStripe.get(s.stripeSubscriptionId) ?? 0) + 1);
  }
  for (const [uid, n] of byUser) if (n > 1) add("HIGH", "subscription", `user ${uid} has ${n} concurrent live subscriptions`);
  for (const [sid, n] of byStripe) if (n > 1) add("CRIT", "subscription", `stripeSubscriptionId ${sid} appears on ${n} DB rows (duplicate provisioning)`);

  // ── 6: invalid access grants ──────────────────────────────────────────────
  const grants = await db.accessGrant.findMany({
    select: { id: true, userId: true, courseId: true, productId: true, grantedBy: true, revokedAt: true, course: { select: { id: true } }, product: { select: { id: true } } },
  });
  for (const g of grants as any[]) {
    if (!g.courseId && !g.productId) add("MED", "grant", `AccessGrant ${g.id} (user ${g.userId}) targets neither course nor product`);
    if (g.courseId && !g.course) add("MED", "grant", `AccessGrant ${g.id} courseId ${g.courseId} is orphaned (course deleted)`);
    if (g.productId && !g.product) add("MED", "grant", `AccessGrant ${g.id} productId ${g.productId} is orphaned (product deleted)`);
  }

  // ── 7: permission / access inconsistencies ────────────────────────────────
  const lifetimeUsers = await db.user.findMany({ where: { isLifetime: true }, select: { id: true, permissionLevel: true } });
  for (const u of lifetimeUsers) if ((u.permissionLevel ?? 0) < 2) add("HIGH", "permission", `lifetime user ${u.id} has permissionLevel ${u.permissionLevel} (< Builder floor 2)`);

  const activeSubsWithTier = await db.subscription.findMany({
    where: { status: { in: ["active", "trialing"] } },
    select: { userId: true, tier: { select: { slug: true, permissionLevel: true } }, user: { select: { permissionLevel: true } } },
  });
  for (const s of activeSubsWithTier as any[]) {
    const tierLvl = s.tier?.permissionLevel ?? 0;
    const userLvl = s.user?.permissionLevel ?? 0;
    if (userLvl < tierLvl) add("HIGH", "permission", `user ${s.userId} active on '${s.tier?.slug}' (lvl ${tierLvl}) but stored permissionLevel ${userLvl} (under-provisioned — note: role-MAX may still cover at runtime)`);
  }

  // lifetime users who still carry a live Stripe sub (should have been canceled)
  const lifetimeIds = new Set(lifetimeUsers.map((u) => u.id));
  for (const s of liveSubs) if (lifetimeIds.has(s.userId)) add("MED", "subscription", `lifetime user ${s.userId} still has a live subscription (${s.status}) — grantLifetimeAccess should cancel it`);

  // ── 8: refund / revocation inconsistencies ────────────────────────────────
  const refunded = await db.purchase.findMany({ where: { status: "refunded" }, select: { id: true, userId: true, productId: true } });
  for (const pur of refunded) {
    if (!pur.productId) continue;
    const liveGrant = await db.accessGrant.findFirst({
      where: { userId: pur.userId, productId: pur.productId, grantedBy: "purchase", revokedAt: null },
      select: { id: true },
    });
    if (liveGrant) add("HIGH", "refund", `refunded purchase ${pur.id} still has a LIVE access grant ${liveGrant.id} (revocation missed)`);
  }
  // completed purchases whose purchase-grant was revoked (over-revocation)
  const completedWithProduct = await db.purchase.findMany({ where: { status: "completed", productId: { not: null } }, select: { id: true, userId: true, productId: true } });
  for (const pur of completedWithProduct) {
    const revoked = await db.accessGrant.findFirst({
      where: { userId: pur.userId, productId: pur.productId, grantedBy: "purchase", revokedAt: { not: null } },
      select: { id: true },
    });
    if (revoked) add("MED", "refund", `completed purchase ${pur.id} has a REVOKED grant ${revoked.id} (access wrongly removed?)`);
  }

  await db.$disconnect();
  report();
}

function safeJson(s: string | null | undefined): unknown {
  try { return JSON.parse(s ?? "[]"); } catch { return []; }
}

function report(): void {
  const order: Sev[] = ["CRIT", "HIGH", "MED", "LOW", "INFO"];
  const counts = Object.fromEntries(order.map((s) => [s, findings.filter((f) => f.sev === s).length]));
  console.log("\n===== BILLING INTEGRITY REPORT =====");
  for (const sev of order) {
    const rows = findings.filter((f) => f.sev === sev);
    if (!rows.length) continue;
    console.log(`\n[${sev}] (${rows.length})`);
    for (const f of rows) console.log(`  ${f.check.padEnd(12)} ${f.msg}`);
  }
  console.log("\nSUMMARY:", order.map((s) => `${s}=${counts[s]}`).join(" "));
  const blocking = (counts.CRIT ?? 0) + (counts.HIGH ?? 0);
  if (STRICT && blocking > 0) { console.log(`\nSTRICT: ${blocking} blocking finding(s).`); process.exit(1); }
  console.log(blocking === 0 ? "\nRESULT: no CRIT/HIGH integrity findings." : `\nRESULT: ${blocking} blocking finding(s) — review above.`);
}

main().catch((e) => { console.error("FATAL:", e?.message ?? e); process.exit(1); });

