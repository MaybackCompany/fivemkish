import { PrismaClient } from "../src/generated/prisma/client";
import { PrismaMariaDb } from "@prisma/adapter-mariadb";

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

const STOREFRONT = ["installation","anti-cheat-config","full-server-optimization","script-build-small","script-build-medium","script-build-large","dev-time-5","dev-time-10","dev-time-20","server-branding","discord-setup","website-basic","website-medium","website-full","strategy-consultation","server-maintenance"];

async function main() {
const rows = await db.product.findMany({ where: { slug: { in: STOREFRONT } }, select: { slug:true, title:true, price:true, type:true, isActive:true, membershipRequired:true, sortOrder:true } });
const bySlug = Object.fromEntries(rows.map((r) => [r.slug, r]));
console.log("=== STOREFRONT slug -> DB state ===");
for (const s of STOREFRONT) {
  const r = bySlug[s];
  if (!r) console.log(`${s.padEnd(26)} MISSING (no DB row)`);
  else console.log(`${s.padEnd(26)} active=${r.isActive} memberReq=${r.membershipRequired} type=${r.type} price=${r.price} sort=${r.sortOrder} | ${r.title}`);
}
const active = rows.filter((r) => r.isActive && !r.membershipRequired && r.type === "service");
console.log(`\n=== ${rows.length}/16 have DB rows; ${active.length} render publicly ===`);
console.log("renders:", active.map((r) => r.slug).join(", ") || "(none)");
console.log("\n=== ALL type=service rows in DB (any slug) ===");
const allServices = await db.product.findMany({ where: { type: "service" }, select: { slug:true, isActive:true, membershipRequired:true, price:true }, orderBy: { slug: "asc" } });
console.log(allServices.map((r) => `${r.slug}(active=${r.isActive},mReq=${r.membershipRequired},€${(r.price/100).toFixed(2)})`).join("\n"));
await db.$disconnect();
}
main().catch((e) => { console.error(e); process.exit(1); });

