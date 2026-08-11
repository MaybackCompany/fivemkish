import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSession } from "@/lib/permissions";
import { activeTierFor, activeCadenceFor, assignTierRoles } from "@/lib/discord-roles";
import { pullDiscordRoles } from "@/lib/discord";
import { postOpsEvent } from "@/lib/discord-ops-webhook";

// POST /api/discord/claim-role
// Authenticated. Reads the user's discordId (already linked at NextAuth signup),
// looks up their active subscription tier, calls Discord bot API to assign the
// base Academy Member role + any tier role, and marks the user as claimed.
//
// Idempotent: re-calling on an already-claimed user re-runs the role PUT
// (Discord PUT is idempotent itself) and refreshes the timestamp.
export async function POST() {
  const session = await getSession();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const user = await db.user.findUnique({
    where: { id: session.user.id },
    select: { id: true, discordId: true, discordRolesClaimed: true, discordRolesJson: true },
  });

  if (!user?.discordId) {
    return NextResponse.json(
      { error: "No Discord account linked on this user" },
      { status: 400 }
    );
  }

  const tier = await activeTierFor(user.id);
  const cadence = await activeCadenceFor(user.id);
  // PUSH: grant the roles this user has EARNED through payment (site → Discord).
  const result = await assignTierRoles(user.discordId, tier, cadence);

  // PULL: import the user's LIVE Discord roles back into the cache (Discord →
  // site). This is what lets an EXISTING Discord member (e.g. someone manually
  // given Elite in the server, with no purchase) claim app access — the push
  // above grants them nothing, but the pull reflects the role they already hold.
  // Revocation-safe: pullDiscordRoles writes only on a confirmed Discord
  // response. If Discord is unreachable, fall back to the additive merge of the
  // just-assigned roles so a transient outage never drops the grant.
  const pulled = await pullDiscordRoles(user.id, user.discordId);
  let fallbackRolesJson: string | null = null;
  if (!pulled.synced && result.assigned.length > 0) {
    let existing: string[] = [];
    try {
      const parsed: unknown = JSON.parse(user.discordRolesJson ?? "[]");
      if (Array.isArray(parsed)) existing = parsed.filter((r): r is string => typeof r === "string");
    } catch {
      existing = [];
    }
    fallbackRolesJson = JSON.stringify([...new Set([...existing, ...result.assigned])]);
  }

  // Only mark CLAIMED when at least one role actually landed. A 100%-failed
  // attempt (e.g. the member is not in the guild → every PUT 404s) must NOT set
  // the flag — otherwise the widget later shows "Open Discord" and masks that
  // zero roles were granted. Staying unclaimed preserves the retry path.
  const anyAssigned = result.assigned.length > 0;
  if (anyAssigned) {
    await db.user.update({
      where: { id: user.id },
      data: {
        discordRolesClaimed: true,
        discordRolesClaimedAt: new Date(),
        // When the pull succeeded it already wrote the authoritative live roles;
        // only write the fallback merge when the pull could not reach Discord.
        ...(fallbackRolesJson ? { discordRolesJson: fallbackRolesJson } : {}),
      },
    });
    // Ops feed signal — fire-and-forget, no PII (userId + a count only).
    void postOpsEvent("claim_completed", { userId: user.id, roles: result.assigned.length });
  }

  // Nothing assigned but roles WERE attempted ⇒ the member is almost certainly
  // not in the Discord server yet (every role PUT 404s). Signal the client to
  // show the "join the server first" invite instead of a dead "open a ticket".
  const needsJoin = !anyAssigned && result.failed.length > 0;

  return NextResponse.json({
    ok: anyAssigned && result.failed.length === 0,
    tier,
    assigned: result.assigned,
    failed: result.failed,
    needsJoin,
  });
}

// GET /api/discord/claim-role — returns claim status (used by dashboard widget)
export async function GET() {
  const session = await getSession();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const user = await db.user.findUnique({
    where: { id: session.user.id },
    select: { discordRolesClaimed: true, discordRolesClaimedAt: true, discordId: true },
  });
  return NextResponse.json({
    claimed: !!user?.discordRolesClaimed,
    claimedAt: user?.discordRolesClaimedAt ?? null,
    hasDiscord: !!user?.discordId,
  });
}

