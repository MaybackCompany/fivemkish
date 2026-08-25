import type { Prisma } from "@/generated/prisma/client";

export interface TransactionalSeatSummary {
  purchased: number;
  used: number;
  pending: number;
  available: number;
  canInvite: boolean;
}

/**
 * Serialize invitation and acceptance mutations for one team. Every caller
 * must take this lock before reading seat usage inside the same transaction.
 */
export async function lockTeamOwner(
  tx: Prisma.TransactionClient,
  ownerUserId: string,
): Promise<boolean> {
  const rows = await tx.$queryRaw<Array<{ id: string }>>`
    SELECT id FROM "User" WHERE id = ${ownerUserId} FOR UPDATE
  `;
  return rows.length === 1;
}

/**
 * Transaction-scoped mirror of seatSummary. Keeping every capacity input on
 * the locked transaction prevents concurrent invites or accepts from both
 * observing the same final seat.
 */
export async function transactionalSeatSummary(
  tx: Prisma.TransactionClient,
  ownerUserId: string,
): Promise<TransactionalSeatSummary> {
  const [owner, seatSubscription, billingSubscription, used, pending] =
    await Promise.all([
      tx.user.findUnique({
        where: { id: ownerUserId },
        select: { bonusSeats: true },
      }),
      tx.subscription.findFirst({
        where: {
          userId: ownerUserId,
          status: { in: ["active", "trialing"] },
        },
        orderBy: { createdAt: "desc" },
        select: { seats: true },
      }),
      tx.subscription.findFirst({
        where: {
          userId: ownerUserId,
          status: { in: ["active", "trialing", "past_due"] },
        },
        orderBy: { createdAt: "desc" },
        select: { tier: { select: { slug: true } } },
      }),
      tx.teamMembership.count({
        where: { ownerUserId, status: "active" },
      }),
      tx.seatInvitation.count({
        where: { ownerUserId, status: "pending" },
      }),
    ]);

  let includedFloor = 1;
  if (billingSubscription?.tier.slug.toLowerCase() === "enterprise") {
    includedFloor = 3;
  } else if (!billingSubscription) {
    const lifetimePurchases = await tx.purchase.findMany({
      where: {
        userId: ownerUserId,
        status: "completed",
        grantedAccessJson: { contains: '"lifetime"' },
        tierId: { not: null },
      },
      select: {
        tier: { select: { slug: true, permissionLevel: true } },
      },
    });
    const bestLifetimeTier = lifetimePurchases.reduce<
      { slug: string; permissionLevel: number } | undefined
    >((best, purchase) => {
      if (!purchase.tier) return best;
      if (!best || purchase.tier.permissionLevel > best.permissionLevel) {
        return purchase.tier;
      }
      return best;
    }, undefined);
    if (
      bestLifetimeTier?.slug.toLowerCase() === "enterprise" ||
      bestLifetimeTier?.slug.toLowerCase() === "elite"
    ) {
      includedFloor = 3;
    }
  }

  const purchased =
    Math.max(1, seatSubscription?.seats ?? 1, includedFloor) +
    Math.max(0, owner?.bonusSeats ?? 0);
  const inviteCap = Math.max(0, purchased - 1);
  const available = Math.max(0, inviteCap - used - pending);

  return {
    purchased,
    used,
    pending,
    available,
    canInvite: available > 0,
  };
}

export function escapeInviteHtml(value: string): string {
  return value.replace(/[&<>"']/g, (character) => {
    switch (character) {
      case "&":
        return "&amp;";
      case "<":
        return "&lt;";
      case ">":
        return "&gt;";
      case '"':
        return "&quot;";
      default:
        return "&#39;";
    }
  });
}

interface InviteEmailHtmlOptions {
  ownerName: string;
  seatRole: string;
  acceptUrl: string;
  reminder?: boolean;
}

export function inviteEmailHtml({
  ownerName,
  seatRole,
  acceptUrl,
  reminder = false,
}: InviteEmailHtmlOptions): string {
  const safeOwnerName = escapeInviteHtml(ownerName);
  const safeSeatRole = escapeInviteHtml(seatRole);
  const safeAcceptUrl = escapeInviteHtml(acceptUrl);

  if (reminder) {
    return `<p>${safeOwnerName} added you as <strong>${safeSeatRole}</strong> on their FiveM Coach membership.</p>
     <p><a href="${safeAcceptUrl}">Accept your team seat</a></p>`;
  }

  return `<p>${safeOwnerName} added you to their FiveM Coach membership as <strong>${safeSeatRole}</strong>.</p>
     <p>Accept your seat to unlock the same access:</p>
     <p><a href="${safeAcceptUrl}">Accept your team seat</a></p>
     <p>This invite expires in 14 days.</p>`;
}
