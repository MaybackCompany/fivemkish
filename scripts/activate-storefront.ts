// Activate only storefront rows approved by the canonical public-product gate.
import { PrismaClient } from "../src/generated/prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { STOREFRONT } from "../src/lib/service-catalog";
import { isApprovedPublicProductSlug } from "../src/lib/public-product-catalog";

const db = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL! }),
});
const storefrontSlugs = Object.keys(STOREFRONT).filter(isApprovedPublicProductSlug);

async function main() {
  const res = await db.product.updateMany({
    where: { slug: { in: storefrontSlugs }, membershipRequired: false, type: "service" },
    data: { isActive: true },
  });
  console.log(`activated reviewed public-product rows: ${res.count}`);
  const rows = await db.product.findMany({ where: { slug: { in: storefrontSlugs } }, select: { slug: true, isActive: true, membershipRequired: true, price: true }, orderBy: { slug: "asc" } });
  console.log("\n=== final STOREFRONT state ===");
  for (const r of rows) console.log(`${r.slug.padEnd(26)} active=${r.isActive} memberReq=${r.membershipRequired}`);
  const publicActive = rows.filter((r) => r.isActive && !r.membershipRequired).length;
  console.log(`\n${publicActive}/${storefrontSlugs.length} active + public (render on /services)`);
  await db.$disconnect();
}
main().catch((e) => { console.error(e); process.exit(1); });
