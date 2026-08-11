/**
 * One-time (and safely re-runnable) reconciliation of Discord roles for EVERY
 * linked member. Strips tier/cadence roles a member no longer earns and sets the
 * "membership expired" marker when fully revoked — closing the historical leak
 * where canceled / refunded / downgraded members kept their paid Discord roles
 * (the old removeStaleTierRoles read an unset env var and never deleted).
 *
 * Idempotent: active members in good standing resolve to exactly their earned
 * roles, so they are left unchanged. Throttled to stay under Discord rate limits.
 *
 * Run once after deploying the reconciling sync:
 *   npx tsx scripts/reconcile-discord-roles.ts
 */
import { db } from "@/lib/db";
import { reconcileUserRoles } from "@/lib/discord-roles";

async function main(): Promise<void> {
  const users = await db.user.findMany({
    where: { discordId: { not: null } },
    select: { id: true, email: true },
    orderBy: { createdAt: "asc" },
  });
  console.log(`[reconcile] ${users.length} Discord-linked members`);

  let ok = 0;
  let skipped = 0;
  for (const u of users) {
    const res = await reconcileUserRoles(u.id);
    if (res.ok) {
      ok += 1;
    } else {
      skipped += 1;
      console.warn(`[reconcile] skip ${u.email ?? u.id}: ${res.error ?? "unknown"}`);
    }
    // Stay comfortably under Discord's per-route rate limits.
    await new Promise((r) => setTimeout(r, 400));
  }

  console.log(`[reconcile] done — reconciled=${ok} skipped=${skipped}`);
  process.exit(0);
}

main().catch((err) => {
  console.error("[reconcile] fatal:", err);
  process.exit(1);
});

