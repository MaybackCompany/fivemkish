import "dotenv/config";
import Stripe from "stripe";
import { PrismaClient } from "../src/generated/prisma/client.js";
import { PrismaMariaDb } from "@prisma/adapter-mariadb";

// Live, no-charge purchasability audit. For EVERY active membership SKU
// (tier × billing period) and EVERY active product, run the exact Stripe leg
// the checkout routes run:
//   • memberships → embedded Checkout Session (subscription | payment)
//   • products    → PaymentIntent (amount from Stripe price or product.price)
// Assert a client_secret comes back, then expire/cancel it. All objects ride a
// single throwaway customer that is deleted at the end. No card is entered, so
// no money moves. Exits non-zero if anything is not purchasable.

const url = new URL(process.env.DATABASE_URL!);
const adapter = new PrismaMariaDb({
  host: url.hostname,
  port: url.port ? Number(url.port) : 3306,
  user: decodeURIComponent(url.username),
  password: decodeURIComponent(url.password),
  database: url.pathname.replace(/^\//, ""),
  connectionLimit: 5,
});
const db = new PrismaClient({ adapter });

const stripeKey = process.env.STRIPE_SECRET_KEY;
if (!stripeKey) {
  console.error("STRIPE_SECRET_KEY missing");
  process.exit(1);
}
const stripe = new Stripe(stripeKey, { typescript: true });
const RETURN_URL =
  "https://fivemcoach.com/api/billing/checkout/return?session_id={CHECKOUT_SESSION_ID}";

interface Row {
  kind: "membership" | "product";
  label: string;
  ok: boolean;
  detail: string;
}
const rows: Row[] = [];
const sessionIds: string[] = [];
const paymentIntentIds: string[] = [];

async function checkSession(
  label: string,
  customer: string,
  priceId: string,
  mode: "subscription" | "payment",
) {
  try {
    const price = await stripe.prices.retrieve(priceId);
    if (!price.active) {
      rows.push({ kind: "membership", label, ok: false, detail: `price ${priceId} INACTIVE` });
      return;
    }
    const session = await stripe.checkout.sessions.create({
      ui_mode: "embedded",
      mode,
      customer,
      line_items: [{ price: priceId, quantity: 1 }],
      return_url: RETURN_URL,
      ...(mode === "subscription"
        ? { subscription_data: { metadata: { source: "purchasable-audit" } } }
        : {}),
    });
    sessionIds.push(session.id);
    rows.push({
      kind: "membership",
      label,
      ok: Boolean(session.client_secret),
      detail: `${mode} · ${price.currency} ${price.unit_amount} · ${session.client_secret ? "client_secret ok" : "NO client_secret"}`,
    });
  } catch (e: any) {
    rows.push({ kind: "membership", label, ok: false, detail: `ERROR: ${e?.message ?? e}` });
  }
}

async function checkProduct(
  label: string,
  customer: string,
  stripePriceId: string | null,
  fallbackPriceCents: number,
) {
  try {
    let amount: number;
    let currency: string;
    if (stripePriceId) {
      const price = await stripe.prices.retrieve(stripePriceId);
      if (!price.active) {
        rows.push({ kind: "product", label, ok: false, detail: `price ${stripePriceId} INACTIVE` });
        return;
      }
      amount = price.unit_amount ?? 0;
      currency = price.currency;
    } else {
      amount = fallbackPriceCents;
      currency = "usd";
    }
    if (amount < 50) {
      rows.push({ kind: "product", label, ok: false, detail: `amount ${amount} < 50 (Stripe min) — no price configured` });
      return;
    }
    const pi = await stripe.paymentIntents.create({
      customer,
      amount,
      currency,
      automatic_payment_methods: { enabled: true },
      metadata: { source: "purchasable-audit" },
    });
    paymentIntentIds.push(pi.id);
    rows.push({
      kind: "product",
      label,
      ok: Boolean(pi.client_secret),
      detail: `${currency} ${amount} · ${stripePriceId ? "stripe price" : "product.price"} · ${pi.client_secret ? "client_secret ok" : "NO client_secret"}`,
    });
  } catch (e: any) {
    rows.push({ kind: "product", label, ok: false, detail: `ERROR: ${e?.message ?? e}` });
  }
}

async function main() {
  console.log("stripe_mode:", stripeKey!.startsWith("sk_live_") ? "LIVE" : "TEST");

  const customer = await stripe.customers.create({
    email: `purchasable-audit+${Date.now()}@quasaruniversity.com`,
    name: "Purchasable Audit (delete me)",
    metadata: { purpose: "purchasable-audit" },
  });
  console.log("throwaway customer:", customer.id, "\n");

  try {
    // ---- Memberships: every active tier × every configured billing period ----
    const tiers = await db.subscriptionTier.findMany({ orderBy: { position: "asc" } });
    for (const t of tiers as any[]) {
      if (!t.isActive) continue;
      const periods: Array<[string, string | null, "subscription" | "payment"]> = [
        ["monthly", t.stripePriceId, "subscription"],
        ["quarterly", t.stripeQuarterlyPriceId, "subscription"],
        ["yearly", t.stripeYearlyPriceId, "subscription"],
        ["lifetime", t.stripeLifetimePriceId, "payment"],
      ];
      for (const [period, priceId, mode] of periods) {
        if (!priceId) continue; // period not offered for this tier — skip, not a failure
        await checkSession(`${t.slug} · ${period}${t.visible ? "" : " (hidden)"}`, customer.id, priceId, mode);
      }
    }

    // ---- Products: every active product ----
    const products = await db.product.findMany({
      where: { isActive: true },
      orderBy: { sortOrder: "asc" },
      select: { slug: true, title: true, price: true, stripePriceId: true, type: true },
    });
    for (const p of products) {
      await checkProduct(`${p.slug} (${p.type})`, customer.id, p.stripePriceId, p.price);
    }
  } finally {
    // Clean up every object we created.
    for (const id of sessionIds) {
      try {
        await stripe.checkout.sessions.expire(id);
      } catch {}
    }
    for (const id of paymentIntentIds) {
      try {
        await stripe.paymentIntents.cancel(id);
      } catch {}
    }
    try {
      await stripe.customers.del(customer.id);
    } catch {}
    await db.$disconnect();
  }

  // ---- Report ----
  const fails = rows.filter((r) => !r.ok);
  console.log("===== MEMBERSHIPS =====");
  for (const r of rows.filter((r) => r.kind === "membership")) {
    console.log(`  ${r.ok ? "PASS" : "FAIL"}  ${r.label.padEnd(28)} ${r.detail}`);
  }
  console.log("\n===== PRODUCTS =====");
  for (const r of rows.filter((r) => r.kind === "product")) {
    console.log(`  ${r.ok ? "PASS" : "FAIL"}  ${r.label.padEnd(34)} ${r.detail}`);
  }
  console.log(
    `\nSUMMARY: ${rows.length - fails.length}/${rows.length} purchasable · cleaned up ${sessionIds.length} sessions + ${paymentIntentIds.length} payment intents + 1 customer`,
  );
  if (fails.length) {
    console.log(`\nNOT PURCHASABLE (${fails.length}):`);
    for (const r of fails) console.log(`  - [${r.kind}] ${r.label}: ${r.detail}`);
    process.exit(1);
  }
  console.log("\nRESULT: PASS — every active membership SKU and product is purchasable through Stripe.");
}

main().catch((e) => {
  console.error("FATAL:", e?.message ?? e);
  process.exit(1);
});

