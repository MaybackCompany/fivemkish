import { NextResponse } from "next/server";
import { getSession } from "@/lib/permissions";
import { db } from "@/lib/db";
import { updateUserActivity } from "@/lib/activity";
import { resolveBillingTier } from "@/lib/billing-tier";
import { resolveEntitlementForSession } from "@/lib/access-control";

// GET /api/me — return current user session info
// Fetches fresh user data from DB, falls back to JWT session data on failure
export async function GET() {
  const session = await getSession();

  if (!session) {
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  }

  const userId = session.user?.id;
  if (!userId) {
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  }

  // Try to fetch fresh data from DB — fall back to session if DB fails
  let dbUser: {
    username: string | null;
    displayName: string | null;
    avatar: string | null;
    email: string | null;
    selectedPath: string | null;
    role: string;
    isLifetime: boolean;
  } | null = null;

  try {
    dbUser = await db.user.findUnique({
      where: { id: userId },
      select: {
        username: true,
        displayName: true,
        avatar: true,
        email: true,
        selectedPath: true,
        role: true,
        isLifetime: true,
      },
    });
  } catch {
    // DB connection failed — fall through to session fallback
  }

  updateUserActivity(userId); // fire-and-forget

  // Resolve the canonical entitlement contract so nav + dashboard render with
  // no extra fetch: planLabel/tier/cadence/isAdmin/isMember/modules. The billing
  // cadence is passed as the override so the live label is accurate.
  const billing = await resolveBillingTier(userId);
  const entitlement = await resolveEntitlementForSession(
    session,
    billing?.cadence ?? null,
  );

  // Use DB data if available, otherwise fall back to JWT session data
  return NextResponse.json({
    user: {
      id: userId,
      name: dbUser?.displayName ?? session.user.name ?? session.user.username ?? null,
      username: dbUser?.username ?? session.user.username ?? null,
      email: dbUser?.email ?? session.user.email ?? null,
      image: dbUser?.avatar ?? session.user.image ?? null,
      avatarUrl: dbUser?.avatar ?? session.user.avatarUrl ?? session.user.image ?? null,
    },
    role: dbUser?.role ?? session.role ?? "member",
    permissionLevel: session.permissionLevel ?? 0,
    // isAdmin is now the LIVE entitlement verdict (Director role or break-glass
    // email), not the stored DB role string — matches the access matrix.
    isAdmin: entitlement.isAdmin,
    isLifetime: billing?.isLifetime ?? dbUser?.isLifetime ?? false,
    selectedPath: dbUser?.selectedPath ?? null,
    // Canonical entitlement contract (additive — existing consumers unaffected).
    planLabel: entitlement.planLabel,
    tier: entitlement.tier,
    cadence: entitlement.cadence,
    isMember: entitlement.isMember,
    is1to1: entitlement.is1to1,
    modules: entitlement.modules,
  });
}

