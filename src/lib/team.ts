import { db } from "@/lib/db";
import { syncUserRoles } from "@/lib/discord-roles";
import { resolveBillingTier } from "@/lib/billing-tier";

// Team seats: an owner who bought >1 seat can invite teammates who inherit the
// owner's plan access + Discord roles while the seat is active AND the owner's
// membership is live. Owner holds seat 1; invites are capped at seats - 1.

export const SEAT_ROLES = [
  { id: "developer", label: "Developer" },
  { id: "manager", label: "Manager" },
  { id: "support", label: "Support" },
  { id: "viewer", label: "Viewer" },
] as const;

export const ACCESS_LEVELS = [
  { id: "full", label: "Full access" },
  { id: "content_only", label: "Content only" },
  { id: "project_only", label: "Project only" },
  { id: "viewer", label: "Viewer" },
] as const;

export interface SeatSummary {
  purchased: number; // total seats on the owner's active subscription (>=1)
  used: number; // active teammates
  pending: number; // outstanding invites
  available: number; // seats free to invite into
  canInvite: boolean;
}

/**
 * Included teammate seats by plan (the floor before anyone buys extra). Per the
 * Project CRM decision: Enterprise and Elite-LIFETIME owners get owner + 2
 * teammates by default; recurring Elite (and everyone else) start at owner-only
 * and purchase additional seats. Returned as a TOTAL seat floor (owner counts
 * as seat 1), so 3 = owner + 2 invitable teammates.
 */
async function includedSeatFloor(ownerId: string): Promise<number> {
  const tier = await resolveBillingTier(ownerId);
  if (!tier) return 1;
  const slug = tier.tierSlug.toLowerCase();
  if (slug === "enterprise") return 3;
  if (slug === "elite" && tier.isLifetime) return 3;
  return 1;
}

/** Total seats the owner's plan grants (owner counts as 1): the larger of the
 *  active subscription's seats and the tier's included floor, plus any
 *  admin-granted bonus seats on the user row. */
async function purchasedSeats(ownerId: string): Promise<number> {
  const [sub, user, floor] = await Promise.all([
    db.subscription.findFirst({
      where: { userId: ownerId, status: { in: ["active", "trialing"] } },
      orderBy: { createdAt: "desc" },
      select: { seats: true },
    }),
    db.user.findUnique({ where: { id: ownerId }, select: { bonusSeats: true } }),
    includedSeatFloor(ownerId),
  ]);
  return Math.max(1, sub?.seats ?? 1, floor) + Math.max(0, user?.bonusSeats ?? 0);
}

export async function seatSummary(ownerId: string): Promise<SeatSummary> {
  const [purchased, used, pending] = await Promise.all([
    purchasedSeats(ownerId),
    db.teamMembership.count({ where: { ownerUserId: ownerId, status: "active" } }),
    db.seatInvitation.count({ where: { ownerUserId: ownerId, status: "pending" } }),
  ]);
  // seats - 1 because the owner occupies the first seat.
  const inviteCap = Math.max(0, purchased - 1);
  const available = Math.max(0, inviteCap - used - pending);
  return { purchased, used, pending, available, canInvite: available > 0 };
}

/** The owner's current stored permission level (reflects their active subs/lifetime). */
async function ownerLevel(ownerId: string): Promise<number> {
  const owner = await db.user.findUnique({ where: { id: ownerId }, select: { permissionLevel: true } });
  return owner?.permissionLevel ?? 0;
}

/** A user's OWN base level from their own active subscriptions / lifetime (no team). */
async function ownBaseLevel(userId: string): Promise<number> {
  const user = await db.user.findUnique({
    where: { id: userId },
    select: { isLifetime: true, subscriptions: { where: { status: { in: ["active", "trialing"] } }, select: { tier: { select: { permissionLevel: true } } } } },
  });
  if (!user) return 0;
  const subMax = user.subscriptions.reduce((m, s) => Math.max(m, s.tier.permissionLevel), 0);
  // Lifetime members keep their own level regardless; subMax already excludes team.
  return user.isLifetime ? Math.max(subMax, 0) : subMax;
}

/**
 * Recompute a teammate's effective access = max(their own base, owner level if
 * their seat is active and the owner's membership is live), then sync Discord.
 */
export async function recomputeTeammateAccess(memberUserId: string): Promise<void> {
  const memberships = await db.teamMembership.findMany({
    where: { memberUserId, status: "active" },
    select: { id: true, ownerUserId: true },
  });

  let teamLevel = 0;
  for (const m of memberships) {
    const lvl = await ownerLevel(m.ownerUserId);
    if (lvl > teamLevel) teamLevel = lvl;
    // Keep grantedLevel in step for admin display.
    await db.teamMembership.update({ where: { id: m.id }, data: { grantedLevel: lvl } });
  }

  const base = await ownBaseLevel(memberUserId);
  const effective = Math.max(base, teamLevel);
  await db.user.update({ where: { id: memberUserId }, data: { permissionLevel: effective } });
  await syncUserRoles(memberUserId).catch(() => {});
}

/** Re-derive every active teammate of this owner. Call after owner sub changes. */
export async function syncTeamAccess(ownerId: string): Promise<void> {
  const team = await db.teamMembership.findMany({
    where: { ownerUserId: ownerId, status: "active" },
    select: { memberUserId: true },
  });
  for (const t of team) await recomputeTeammateAccess(t.memberUserId);
}

