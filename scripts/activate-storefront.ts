// Activate the public storefront SKUs (the STOREFRONT slugs in service-catalog.ts)
// so they render on /services. Idempotent. Owner-directed activation (2026-07-13).
import { PrismaClient } from "../src/generated/prisma/client";
import { PrismaMariaDb } from "@prisma/adapter-mariadb";

const url = new URL(process.env.DATABASE_URL!);
const adapter = new PrismaMariaDb({
  host: url.hostname, port: url.port ? Number(url.port) : 3306,
  user: decodeURIComponent(url.username), password: decodeURIComponent(url.password),
  database: url.pathname.replace(/^\//, ""), connectionLimit: 5,
});
const db = new PrismaClient({ adapter });

const STOREFRONT = ["installation","anti-cheat-config","full-server-optimization","script-build-small","script-build-medium","script-build-large","dev-time-1","dev-time-5","dev-time-10","dev-time-20","dev-retainer","server-branding","discord-setup","launch-hype","website-basic","website-medium","website-full","server-audit","strategy-consultation","growth-plan","server-maintenance"];

async function main() {
  const res = await db.product.updateMany({
    where: { slug: { in: STOREFRONT }, membershipRequired: false, type: "service" },
    data: { isActive: true },
  });
  console.log(`activated (isActive=true) rows matched/updated: ${res.count}`);
  const rows = await db.product.findMany({ where: { slug: { in: STOREFRONT } }, select: { slug: true, isActive: true, membershipRequired: true, price: true }, orderBy: { slug: "asc" } });
  console.log("\n=== final STOREFRONT state ===");
  for (const r of rows) console.log(`${r.slug.padEnd(26)} active=${r.isActive} memberReq=${r.membershipRequired}`);
  const publicActive = rows.filter((r) => r.isActive && !r.membershipRequired).length;
  console.log(`\n${publicActive}/16 active + public (render on /services)`);
  await db.$disconnect();
}
main().catch((e) => { console.error(e); process.exit(1); });

