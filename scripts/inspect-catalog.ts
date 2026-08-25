import { PrismaClient } from "../src/generated/prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { STOREFRONT } from "../src/lib/service-catalog";

const db = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL! }),
});
const storefrontSlugs = Object.keys(STOREFRONT);

async function main() {
const rows = await db.product.findMany({ where: { slug: { in: storefrontSlugs } }, select: { slug:true, title:true, price:true, type:true, isActive:true, membershipRequired:true, sortOrder:true } });
const bySlug = Object.fromEntries(rows.map((r) => [r.slug, r]));
console.log("=== STOREFRONT slug -> DB state ===");
for (const s of storefrontSlugs) {
  const r = bySlug[s];
  if (!r) console.log(`${s.padEnd(26)} MISSING (no DB row)`);
  else console.log(`${s.padEnd(26)} active=${r.isActive} memberReq=${r.membershipRequired} type=${r.type} price=${r.price} sort=${r.sortOrder} | ${r.title}`);
}
const active = rows.filter((r) => r.isActive && !r.membershipRequired && r.type === "service");
console.log(`\n=== ${rows.length}/${storefrontSlugs.length} have DB rows; ${active.length} render publicly ===`);
console.log("renders:", active.map((r) => r.slug).join(", ") || "(none)");
console.log("\n=== ALL type=service rows in DB (any slug) ===");
const allServices = await db.product.findMany({ where: { type: "service" }, select: { slug:true, isActive:true, membershipRequired:true, price:true }, orderBy: { slug: "asc" } });
console.log(allServices.map((r) => `${r.slug}(active=${r.isActive},mReq=${r.membershipRequired},€${(r.price/100).toFixed(2)})`).join("\n"));
await db.$disconnect();
}
main().catch((e) => { console.error(e); process.exit(1); });
