import { db } from "@/lib/db";

const MAX_PERMISSION_LEVEL = 5;
export const ENTERPRISE_HOURS_PERMISSION_LEVEL = 5;

interface StoredAccessGrant {
  type?: unknown;
  value?: unknown;
}

export interface OwnedPaymentAccess {
  permissionLevel: number;
  isLifetime: boolean;
}

function validPermissionLevel(value: unknown): number {
  if (typeof value !== "number" || !Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(MAX_PERMISSION_LEVEL, Math.trunc(value)));
}

function parseAccessGrants(raw: string): StoredAccessGrant[] {
  try {
    const parsed: unknown = JSON.parse(raw || "[]");
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is StoredAccessGrant =>
        typeof item === "object" && item !== null && !Array.isArray(item),
    );
  } catch {
    return [];
  }
}

/**
 * Resolve only the access a user owns through active payments. Team access is
 * deliberately excluded and folded in by recomputeTeammateAccess.
 *
 * This is the single source of truth for subscription cancellation, product
 * refunds, lifetime revocation, and team membership changes. Keeping those
 * writers on one resolver prevents one payment source from erasing another.
 */
export async function resolveOwnedPaymentAccess(
  userId: string,
): Promise<OwnedPaymentAccess> {
  const [user, subscriptions, purchases] = await Promise.all([
    db.user.findUnique({
      where: { id: userId },
      select: { isLifetime: true, permissionLevel: true },
    }),
    db.subscription.findMany({
      where: { userId, status: { in: ["active", "trialing"] } },
      select: { tier: { select: { permissionLevel: true } } },
    }),
    db.purchase.findMany({
      where: { userId, status: "completed" },
      select: {
        grantedAccessJson: true,
        tier: { select: { permissionLevel: true } },
      },
    }),
  ]);

  let permissionLevel = subscriptions.reduce(
    (highest, subscription) =>
      Math.max(
        highest,
        validPermissionLevel(subscription.tier.permissionLevel),
      ),
    0,
  );
  let isLifetime = false;

  for (const purchase of purchases) {
    const grants = parseAccessGrants(purchase.grantedAccessJson);
    for (const grant of grants) {
      if (grant.type === "lifetime") {
        isLifetime = true;
        permissionLevel = Math.max(
          permissionLevel,
          validPermissionLevel(purchase.tier?.permissionLevel),
        );
      } else if (grant.type === "permissionLevel") {
        permissionLevel = Math.max(
          permissionLevel,
          validPermissionLevel(grant.value),
        );
      } else if (grant.type === "enterprise_hours") {
        permissionLevel = Math.max(
          permissionLevel,
          ENTERPRISE_HOURS_PERMISSION_LEVEL,
        );
      }
    }
  }

  // Older lifetime grants may predate Purchase rows. Preserve their stored
  // payment floor until they are explicitly revoked. Current purchases always
  // win through the branch above.
  if (!isLifetime && user?.isLifetime) {
    isLifetime = true;
    permissionLevel = Math.max(
      permissionLevel,
      validPermissionLevel(user.permissionLevel),
    );
  }

  return { permissionLevel, isLifetime };
}
