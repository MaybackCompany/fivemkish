import type { Session } from "next-auth";
import { db } from "@/lib/db";
import { isAdminSession } from "@/lib/access-control";

/** The minimal resource fields needed to make a gating decision. */
export interface ResourceGateFields {
  permissionLevel: number;
  productId: string | null;
  published: boolean;
}

/**
 * Synchronous access decision when the user's granted product IDs AND live admin
 * status are already known (avoids an N+1 when gating a whole list). `admin` is
 * the live verdict from isAdminSession (Director role OR break-glass owner) — the
 * cached session.role is never trusted here.
 *
 * Order: unpublished → admin only · public (level<=0) → everyone ·
 * tier (permissionLevel) · per-resource purchase (productId via AccessGrant).
 */
export function canAccessResourceSync(
  session: Session | null,
  resource: ResourceGateFields,
  admin: boolean,
  grantedProductIds: ReadonlySet<string>,
): boolean {
  if (!resource.published) return admin;
  if (resource.permissionLevel <= 0) return true; // public
  if (!session?.user?.id) return false;
  if (admin || session.isLifetime) return true;
  if (session.permissionLevel >= resource.permissionLevel) return true;
  if (resource.productId && grantedProductIds.has(resource.productId)) return true;
  return false;
}

/** Set of productIds the user currently holds an active (non-revoked, unexpired) grant for. */
export async function getGrantedProductIds(userId: string | undefined): Promise<Set<string>> {
  if (!userId) return new Set();
  const now = new Date();
  const grants = await db.accessGrant.findMany({
    where: {
      userId,
      productId: { not: null },
      revokedAt: null,
      OR: [{ expiresAt: null }, { expiresAt: { gt: now } }],
    },
    select: { productId: true },
  });
  return new Set(grants.map((g) => g.productId).filter((p): p is string => Boolean(p)));
}

/** Async single-resource check (convenience for the access route). */
export async function canAccessResource(
  session: Session | null,
  resource: ResourceGateFields,
): Promise<boolean> {
  const admin = await isAdminSession(session);
  const granted = resource.productId
    ? await getGrantedProductIds(session?.user?.id)
    : new Set<string>();
  return canAccessResourceSync(session, resource, admin, granted);
}

/** URL-safe slug from arbitrary text. */
export function slugify(input: string): string {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
}

