import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { pullDiscordRoles } from "@/lib/discord";
import { syncUserRolesWithResult } from "@/lib/discord-roles";

export const dynamic = "force-dynamic";

// GET /api/cron/refresh-discord-roles
// Nightly re-pull of LIVE Discord roles for every linked user. This is the
// backstop for the login/gate refresh: it applies role UPGRADES and (the reason
// it matters) REVOCATIONS for members who never log back in — without it a
// removed Discord role would keep granting access forever via the stale cache.
//
// Revocation-safe: pullDiscordRoles writes only on a confirmed Discord response
// and never lowers the payment floor, so a transient Discord outage never wipes
// a member's access. Throttled to stay under Discord's rate limits.
export async function GET(req: NextRequest) {
  const authHeader = req.headers.get("authorization");
  const secret = authHeader?.startsWith("Bearer ") ? authHeader.slice(7) : null;
  if (secret !== process.env.CRON_SECRET) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const users = await db.user.findMany({
    where: { discordId: { not: null } },
    select: { id: true, discordId: true },
  });

  let synced = 0;
  let skipped = 0; // Discord unreachable for this user — cache left untouched
  for (const u of users) {
    if (!u.discordId) continue;
    const result = await pullDiscordRoles(u.id, u.discordId);
    if (result.synced) synced++;
    else skipped++;
    // Throttle: stay well under Discord's per-route rate limit.
    await new Promise((resolve) => setTimeout(resolve, 250));
  }

  // R6: re-PUSH earned roles for entitled members whose grant never fully landed
  // (Discord 429/5xx, bot missing Manage-Roles or ranked below the role, or an
  // outage at purchase time). The pull loop above only IMPORTS live roles — it
  // never re-grants a role that failed to attach. An entitled member with
  // discordRolesClaimed=false is exactly that stranded case, so re-run the
  // idempotent sync; it sets the claimed flag once every role finally attaches,
  // so a recovered bot self-heals on the next cron with no manual step.
  const unclaimed = await db.user.findMany({
    where: {
      discordId: { not: null },
      discordRolesClaimed: false,
      OR: [{ permissionLevel: { gte: 2 } }, { isLifetime: true }],
    },
    select: { id: true },
  });
  let repushed = 0;
  let repushFailed = 0;
  for (const u of unclaimed) {
    const r = await syncUserRolesWithResult(u.id);
    if (r.ok) repushed++;
    else repushFailed++;
    await new Promise((resolve) => setTimeout(resolve, 250));
  }

  return NextResponse.json({
    ok: true,
    total: users.length,
    synced,
    skipped,
    repushed,
    repushFailed,
  });
}

