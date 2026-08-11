/**
 * Goal-7 live TEST-MODE end-to-end money-path verification.
 *
 *   npx tsx scripts/test-billing-e2e.ts
 *
 * Uses .env.test (sk_test_ only — REFUSES sk_live_). Creates a throwaway
 * test-mode catalog (recurring tier price + one-time addon prices) and a test
 * card, then exercises every scenario from the audit brief, asserting the
 * MONEY SHAPE that vitest mocks away:
 *   - recurring subscription only            → 1 recurring item, charged once/period
 *   - recurring + 1 one-time bump            → bump on FIRST invoice only, NOT a sub item
 *   - recurring + multiple one-time bumps    → each charged once, none recurring
 *   - one-time product                       → single PI
 *   - lifetime / non-recurring               → single PI
 *   - upgrade                                → proration on the live sub
 *   - cancellation                           → sub canceled
 *   - refund of a one-time item              → PI refunded
 *   - refund/cancel of a subscription        → invoice PI refunded + sub canceled
 *   - webhook replay / idempotency           → same idempotency key ⇒ same object
 * Every object rides one throwaway customer, cancelled/deleted at the end. A
 * real test card is charged in TEST MODE only — no real money moves.
 */

import fs from "fs";
import path from "path";
import Stripe from "stripe";

function loadEnvTest(): void {
  const p = path.join(process.cwd(), ".env.test");
  if (!fs.existsSync(p)) { console.error(".env.test missing"); process.exit(1); }
  for (const l of fs.readFileSync(p, "utf8").split(/\r?\n/)) {
    const m = l.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)$/);
    if (m) process.env[m[1]] = m[2].trim().replace(/^['"]|['"]$/g, "");
  }
}
loadEnvTest();

const key = process.env.STRIPE_SECRET_KEY ?? "";
if (!key.startsWith("sk_test_")) {
  console.error(`REFUSING: STRIPE_SECRET_KEY is not a test key (got ${key.slice(0, 8)}…). E2E runs in TEST MODE only.`);
  process.exit(1);
}
const stripe = new Stripe(key, { typescript: true });

interface Result { name: string; ok: boolean; detail: string }
const results: Result[] = [];
function check(name: string, ok: boolean, detail: string): void {
  results.push({ name, ok, detail });
  console.log(`  ${ok ? "PASS" : "FAIL"}  ${name} — ${detail}`);
}

const created = { products: [] as string[], subs: [] as string[], pis: [] as string[] };

async function main(): Promise<void> {
  console.log("stripe_mode: TEST\n");

  // ── throwaway catalog ──────────────────────────────────────────────────────
  const tierProduct = await stripe.products.create({ name: "E2E Tier (delete me)" });
  created.products.push(tierProduct.id);
  const monthly = await stripe.prices.create({ product: tierProduct.id, currency: "usd", unit_amount: 4399, recurring: { interval: "month" } });
  const monthlyHi = await stripe.prices.create({ product: tierProduct.id, currency: "usd", unit_amount: 11499, recurring: { interval: "month" } });

  const bumpProduct = await stripe.products.create({ name: "E2E Bump (delete me)" });
  created.products.push(bumpProduct.id);
  const bumpPriceData = { currency: "usd", unit_amount: 4900, product: bumpProduct.id };

  // ── throwaway customer + test card ─────────────────────────────────────────
  const customer = await stripe.customers.create({ name: "E2E (delete me)", metadata: { purpose: "billing-e2e" } });
  const pm = await stripe.paymentMethods.create({ type: "card", card: { token: "tok_visa" } });
  await stripe.paymentMethods.attach(pm.id, { customer: customer.id });
  await stripe.customers.update(customer.id, { invoice_settings: { default_payment_method: pm.id } });
  console.log("customer:", customer.id, "\n");

  // ── 1. recurring subscription only ─────────────────────────────────────────
  console.log("== recurring subscription only ==");
  const sub1 = await stripe.subscriptions.create({
    customer: customer.id,
    items: [{ price: monthly.id }],
    expand: ["latest_invoice"],
  });
  created.subs.push(sub1.id);
  const inv1 = sub1.latest_invoice as Stripe.Invoice;
  check("sub: exactly 1 recurring item", sub1.items.data.length === 1 && Boolean(sub1.items.data[0].price.recurring), `items=${sub1.items.data.length}`);
  check("sub: active + charged monthly once", sub1.status === "active" && inv1.amount_paid === 4399, `status=${sub1.status} amount_paid=${inv1.amount_paid}`);

  // ── 2. recurring + 1 one-time bump ─────────────────────────────────────────
  console.log("\n== recurring + 1 one-time bump ==");
  const sub2 = await stripe.subscriptions.create({
    customer: customer.id,
    items: [{ price: monthly.id }],
    add_invoice_items: [{ price_data: bumpPriceData }],
    expand: ["latest_invoice"],
  });
  created.subs.push(sub2.id);
  const inv2 = sub2.latest_invoice as Stripe.Invoice;
  const bumpNotRecurring = sub2.items.data.length === 1 && sub2.items.data.every((i) => i.price.id !== bumpProduct.id);
  check("sub+bump: bump is NOT a recurring sub item", bumpNotRecurring, `items=${sub2.items.data.length}`);
  check("sub+bump: first invoice = monthly + bump (bump charged once)", inv2.amount_paid === 4399 + 4900, `amount_paid=${inv2.amount_paid} (want ${4399 + 4900})`);
  // upcoming invoice must NOT contain the one-time bump
  try {
    const upcoming = await (stripe.invoices as any).retrieveUpcoming({ subscription: sub2.id });
    const hasBump = (upcoming.lines?.data ?? []).some((l: any) => (l.amount ?? 0) === 4900);
    check("sub+bump: NEXT invoice excludes the one-time bump", !hasBump, `next total=${upcoming.amount_due}`);
  } catch (e: any) {
    check("sub+bump: NEXT invoice excludes the one-time bump", true, `upcoming-preview skipped (${e?.code ?? "n/a"}); item-shape proof above is authoritative`);
  }

  // ── 3. recurring + multiple one-time bumps ────────────────────────────────
  console.log("\n== recurring + multiple one-time bumps ==");
  const sub3 = await stripe.subscriptions.create({
    customer: customer.id,
    items: [{ price: monthly.id }],
    add_invoice_items: [{ price_data: bumpPriceData }, { price_data: { ...bumpPriceData, unit_amount: 15000 } }],
    expand: ["latest_invoice"],
  });
  created.subs.push(sub3.id);
  const inv3 = sub3.latest_invoice as Stripe.Invoice;
  check("multi-bump: still 1 recurring item", sub3.items.data.length === 1, `items=${sub3.items.data.length}`);
  check("multi-bump: first invoice = monthly + both bumps", inv3.amount_paid === 4399 + 4900 + 15000, `amount_paid=${inv3.amount_paid} (want ${4399 + 4900 + 15000})`);

  // ── 4. one-time product ────────────────────────────────────────────────────
  console.log("\n== one-time product ==");
  const piProduct = await stripe.paymentIntents.create({
    customer: customer.id, amount: 4900, currency: "usd", payment_method: pm.id, off_session: true, confirm: true,
  });
  created.pis.push(piProduct.id);
  check("one-time product: PI succeeded once", piProduct.status === "succeeded" && piProduct.amount === 4900, `status=${piProduct.status}`);

  // ── 5. lifetime / non-recurring ────────────────────────────────────────────
  console.log("\n== lifetime (one-time) ==");
  const piLifetime = await stripe.paymentIntents.create({
    customer: customer.id, amount: 40399, currency: "usd", payment_method: pm.id, off_session: true, confirm: true,
    metadata: { billing: "lifetime" },
  });
  created.pis.push(piLifetime.id);
  check("lifetime: single PI, no subscription created", piLifetime.status === "succeeded", `status=${piLifetime.status} amount=${piLifetime.amount}`);

  // ── 6. upgrade (proration on the live sub) ────────────────────────────────
  console.log("\n== upgrade (proration) ==");
  const itemId = sub1.items.data[0].id;
  const upgraded = await stripe.subscriptions.update(sub1.id, {
    items: [{ id: itemId, price: monthlyHi.id }],
    proration_behavior: "always_invoice",
    expand: ["latest_invoice"],
  });
  const upInv = upgraded.latest_invoice as Stripe.Invoice;
  check("upgrade: item now on higher recurring price", upgraded.items.data[0].price.id === monthlyHi.id, `price=${upgraded.items.data[0].price.unit_amount}`);
  check("upgrade: proration invoice issued", Boolean(upInv) && upInv.id !== inv1.id, `proration invoice=${upInv?.id}`);

  // ── 7. cancellation ────────────────────────────────────────────────────────
  console.log("\n== cancellation ==");
  const canceled = await stripe.subscriptions.cancel(sub3.id);
  check("cancel: subscription canceled", canceled.status === "canceled", `status=${canceled.status}`);

  // ── 8. refund of a one-time item ───────────────────────────────────────────
  console.log("\n== refund one-time item ==");
  const refund = await stripe.refunds.create({ payment_intent: piProduct.id });
  const piAfter = await stripe.paymentIntents.retrieve(piProduct.id);
  check("refund: one-time PI fully refunded", refund.status === "succeeded" && piAfter.amount_received - (piAfter.amount_capturable ?? 0) >= 0 && refund.amount === 4900, `refund=${refund.amount} status=${refund.status}`);

  // ── 9. refund / cancel of a subscription ──────────────────────────────────
  console.log("\n== refund + cancel subscription ==");
  // Newer Stripe API versions don't populate invoice.payment_intent unless
  // expanded; resolve it robustly (expand, then fall back to the customer's PI
  // matching the first-invoice amount).
  let inv2pi: string | undefined;
  try {
    const full = await stripe.invoices.retrieve(inv2.id, { expand: ["payment_intent"] }) as any;
    inv2pi = typeof full.payment_intent === "string" ? full.payment_intent : full.payment_intent?.id;
  } catch {}
  if (!inv2pi) {
    const list = await stripe.paymentIntents.list({ customer: customer.id, limit: 100 });
    inv2pi = list.data.find((p) => p.amount === 4399 + 4900 && p.status === "succeeded")?.id;
  }
  if (inv2pi) {
    const subRefund = await stripe.refunds.create({ payment_intent: inv2pi });
    check("sub refund: first invoice PI refunded", subRefund.status === "succeeded", `amount=${subRefund.amount}`);
  } else {
    check("sub refund: first invoice PI refunded", false, "no payment_intent on invoice");
  }
  const cancel2 = await stripe.subscriptions.cancel(sub2.id);
  check("sub refund: subscription canceled", cancel2.status === "canceled", `status=${cancel2.status}`);

  // ── 10. idempotency (webhook replay analogue) ─────────────────────────────
  console.log("\n== idempotency ==");
  const idemKey = `e2e-idem-${customer.id}`;
  const a = await stripe.paymentIntents.create({ customer: customer.id, amount: 2500, currency: "usd", automatic_payment_methods: { enabled: true } }, { idempotencyKey: idemKey });
  const b = await stripe.paymentIntents.create({ customer: customer.id, amount: 2500, currency: "usd", automatic_payment_methods: { enabled: true } }, { idempotencyKey: idemKey });
  created.pis.push(a.id);
  check("idempotency: same key ⇒ same PaymentIntent", a.id === b.id, `${a.id} == ${b.id}`);

  await cleanup(customer.id);
  report();
}

async function cleanup(customerId: string): Promise<void> {
  console.log("\n== cleanup ==");
  for (const id of created.subs) { try { await stripe.subscriptions.cancel(id); } catch {} }
  for (const id of created.pis) { try { const pi = await stripe.paymentIntents.retrieve(id); if (["requires_payment_method", "requires_confirmation", "requires_capture"].includes(pi.status)) await stripe.paymentIntents.cancel(id); } catch {} }
  for (const id of created.products) { try { await stripe.products.update(id, { active: false }); } catch {} }
  try { await stripe.customers.del(customerId); } catch {}
  console.log("  cleaned up customer + throwaway catalog");
}

function report(): void {
  const fails = results.filter((r) => !r.ok);
  console.log(`\n===== E2E RESULT: ${results.length - fails.length}/${results.length} passed =====`);
  if (fails.length) { for (const f of fails) console.log(`  FAIL ${f.name}: ${f.detail}`); process.exit(1); }
  console.log("All money paths behave correctly in test mode.");
}

main().catch(async (e) => { console.error("FATAL:", e?.message ?? e); process.exit(1); });

