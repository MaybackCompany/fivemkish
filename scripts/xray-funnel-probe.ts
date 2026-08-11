/**
 * X-Ray funnel probe — READ-ONLY. Nothing here mutates.
 *
 * The numbers behind docs/ops/xray-funnel-baseline-2026-08-09.md. Run it again
 * at window close (2026-08-23) and at every Phase-1 read; same probes, so the
 * baseline and the read-back are comparable by construction.
 *
 * Run: npx tsx scripts/xray-funnel-probe.ts
 *
 * The ascension zero at the end is only believable because the join mechanics
 * are proven on a known positive in the same run (a user with >=2 purchases
 * must register the 2nd as later than the 1st). If joinShapePositives is 0,
 * the probe is broken, not the business.
 */
import fs from "fs";
import path from "path";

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

async function main(): Promise<void> {
  const { db } = await import("../src/lib/db");
  const now = new Date();
  const d30 = new Date(now.getTime() - 30 * 864e5);

  const [
    intakesAll,
    intakes30,
    xrayTickets,
    purchases30,
    purchasesAttributed30,
    subsByStatus,
    outbound,
  ] = await Promise.all([
    db.intakeResponse.count(),
    db.intakeResponse.count({ where: { createdAt: { gte: d30 } } }),
    db.serviceTicket.count({ where: { product: { slug: "server-audit" } } }),
    db.purchase.count({ where: { createdAt: { gte: d30 } } }),
    db.purchase.count({ where: { createdAt: { gte: d30 }, utmJson: { not: null } } }),
    db.subscription.groupBy({ by: ["status"], _count: { _all: true } }),
    db.outboundClick.groupBy({ by: ["target"], _count: { _all: true } }),
  ]);

  console.log(JSON.stringify({
    asOf: now.toISOString(),
    intakesAll, intakes30, xrayTickets, purchases30, purchasesAttributed30,
    subsByStatus, outbound,
  }, null, 1));

  // Ascension, canonical shape: buyers whose X-Ray ticket precedes a LATER
  // paying event (subscription or another purchase).
  const xrayBuyers = await db.serviceTicket.findMany({
    where: { product: { slug: "server-audit" }, status: { not: "cancelled" } },
    select: { userId: true, openedAt: true },
  });
  let ascended = 0;
  for (const t of xrayBuyers) {
    const later = await db.purchase.count({
      where: { userId: t.userId, createdAt: { gt: t.openedAt } },
    });
    const laterSub = await db.subscription.count({
      where: { userId: t.userId, createdAt: { gt: t.openedAt }, status: { in: ["active", "past_due"] } },
    });
    if (later + laterSub > 0) ascended++;
  }
  console.log(JSON.stringify({ xrayBuyers: xrayBuyers.length, ascended }));

  // KNOWN-POSITIVE proof of the join mechanics ("later paying event by the
  // same user"): a user with >=2 purchases must register their 2nd as "later
  // than the 1st". If this prints 0 the probe is broken, not the business.
  const multi = await db.purchase.groupBy({
    by: ["userId"],
    _count: { _all: true },
    having: { userId: { _count: { gt: 1 } } },
  });
  let positive = 0;
  for (const m of multi.slice(0, 20)) {
    if (!m.userId) continue;
    const first = await db.purchase.findFirst({
      where: { userId: m.userId },
      orderBy: { createdAt: "asc" },
      select: { createdAt: true },
    });
    if (!first) continue;
    const later = await db.purchase.count({
      where: { userId: m.userId, createdAt: { gt: first.createdAt } },
    });
    if (later > 0) positive++;
  }
  console.log(JSON.stringify({ multiPurchaseUsers: multi.length, joinShapePositives: positive }));

  await db.$disconnect();
}

main().catch((e) => { console.error(e); process.exit(1); });

