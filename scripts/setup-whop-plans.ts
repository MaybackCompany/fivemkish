import "dotenv/config";

// ─── Whop plans for FiveM Coach (PayPal / financing on yearly + lifetime) ────
// The Whop API key can CREATE PLANS but NOT products (product creation is 401 /
// dashboard-only). So: create 3 products in the Whop dashboard first
//   - "FiveM Coach — Builder", "FiveM Coach — Elite", "FiveM Coach — Enterprise"
// then run this. It finds them by title and creates a yearly + lifetime plan on
// each via POST /api/v2/plans, and prints the whop.com/checkout/{planId} links.
// Idempotent: tags each plan with internal_notes and skips if it already exists.
// Run: npx tsx scripts/setup-whop-plans.ts   (reads WHOP_API_KEY from .env)

const KEY = process.env.WHOP_API_KEY;
if (!KEY) {
  console.error("ERROR: WHOP_API_KEY not in .env");
  process.exit(1);
}
const BASE = "https://api.whop.com/api/v2";

interface Tier {
  tier: string;
  yearly: number;
  lifetime: number;
}
const TIERS: Tier[] = [
  { tier: "Builder", yearly: 274.99, lifetime: 384.99 },
  { tier: "Elite", yearly: 384.99, lifetime: 599.99 },
  { tier: "Enterprise", yearly: 4799.99, lifetime: 7099.99 },
];
// Accepts "FiveM Coach Builder", "FiveM Coach - Builder", "FiveM Coach — Builder", etc.
const productTitle = (tier: string) => `FiveM Coach ${tier}`;
const matchesTier = (title: string, tier: string) => {
  const t = title.toLowerCase();
  return t.includes("fivem coach") && t.includes(tier.toLowerCase());
};

async function api(path: string, method = "GET", body?: unknown) {
  const res = await fetch(`${BASE}${path}`, {
    method,
    headers: { Authorization: `Bearer ${KEY}`, "Content-Type": "application/json" },
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch {
    json = text;
  }
  return { ok: res.ok, status: res.status, json: json as Record<string, unknown> };
}

interface WhopProduct {
  id: string;
  title?: string;
}
interface WhopPlan {
  id: string;
  internal_notes?: string | null;
  direct_link?: string;
}

async function findProduct(tier: string): Promise<WhopProduct | null> {
  const r = await api("/products?per=50");
  const data = (r.json?.data as WhopProduct[] | undefined) ?? [];
  return data.find((p) => p.title && matchesTier(p.title, tier)) ?? null;
}

async function existingPlans(productId: string): Promise<WhopPlan[]> {
  const r = await api(`/plans?product_id=${productId}&per=50`);
  return (r.json?.data as WhopPlan[] | undefined) ?? [];
}

async function createPlan(productId: string, note: string, body: Record<string, unknown>) {
  const r = await api("/plans", "POST", {
    product_id: productId,
    base_currency: "usd",
    visibility: "visible",
    release_method: "buy_now",
    internal_notes: note,
    ...body,
  });
  if (r.ok && typeof r.json?.id === "string") {
    console.log(`  CREATED ${r.json.id}  (${note})  ${r.json.direct_link ?? `https://whop.com/checkout/${r.json.id}`}`);
  } else {
    console.log(`  FAILED  (${note})  ${r.status} ${JSON.stringify(r.json).slice(0, 200)}`);
  }
}

async function main() {
  let missing = 0;
  for (const t of TIERS) {
    const title = productTitle(t.tier);
    const product = await findProduct(t.tier);
    if (!product) {
      console.log(`MISSING product "${title}" — create it in the Whop dashboard first.`);
      missing++;
      continue;
    }
    console.log(`product ${product.id}  (${title})`);
    const have = await existingPlans(product.id);
    const noteYear = `fivem-coach:${t.tier.toLowerCase()}:yearly`;
    const noteLife = `fivem-coach:${t.tier.toLowerCase()}:lifetime`;

    if (have.some((p) => p.internal_notes === noteYear)) console.log(`  yearly EXISTS, skip`);
    else await createPlan(product.id, noteYear, { plan_type: "renewal", billing_period: 365, initial_price: t.yearly, renewal_price: t.yearly });

    if (have.some((p) => p.internal_notes === noteLife)) console.log(`  lifetime EXISTS, skip`);
    else await createPlan(product.id, noteLife, { plan_type: "one_time", initial_price: t.lifetime, renewal_price: 0 });
    console.log("");
  }

  if (missing) {
    console.log(`\n${missing} product(s) missing. Create them in the Whop dashboard, then re-run.`);
    process.exit(1);
  }
}

main().catch((e) => {
  console.error("ERROR", e instanceof Error ? e.message : e);
  process.exit(1);
});

