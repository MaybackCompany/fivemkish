// Reprice ONE product to an owner-approved EUR target, inverse-solving the USD
// base so pppPrice(usd,"EUR") == target exactly (same method as the seeds).
// Usage: tsx --env-file=.env.production scripts/reprice-one.ts <slug> <eurMinor>
import { createPrismaClient } from "./lib/prisma.js";
import { pppPrice } from "../src/lib/pricing-matrix";

const db = createPrismaClient();

function deriveUsdBase(eurTargetMinor: number): number {
  const hi = Math.ceil(eurTargetMinor * 1.5);
  let over: number | null = null;
  for (let usd = eurTargetMinor; usd <= hi; usd++) {
    const eur = pppPrice(usd, "EUR");
    if (eur === eurTargetMinor) return usd;
    if (eur > eurTargetMinor && over === null) over = usd;
  }
  return over ?? eurTargetMinor;
}

async function main() {
  const slug = process.argv[2];
  const eurMinor = Number(process.argv[3]);
  if (!slug || !eurMinor) { console.error("usage: reprice-one.ts <slug> <eurMinor>"); process.exit(1); }
  const usdBase = deriveUsdBase(eurMinor);
  const res = await db.product.update({ where: { slug }, data: { price: usdBase } });
  console.log(`repriced ${slug} -> €${(eurMinor/100).toFixed(2)} (usd base $${(usdBase/100).toFixed(2)}); active=${res.isActive}`);
  await db.$disconnect();
}
main().catch((e) => { console.error(e); process.exit(1); });
