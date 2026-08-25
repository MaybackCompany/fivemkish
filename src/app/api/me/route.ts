import { NextResponse } from "next/server";
import { getSession } from "@/lib/permissions";
import { updateUserActivity } from "@/lib/activity";
import { resolveBillingTier } from "@/lib/billing-tier";
import { isAdminSession, resolveEntitlement } from "@/lib/access-control";

// GET /api/me — return the server-validated session snapshot plus billing UI data.
export async function GET() {
  const session = await getSession();

  if (!session) {
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  }

  const userId = session.user?.id;
  if (!userId) {
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  }

  const [billing, isAdmin] = await Promise.all([
    resolveBillingTier(userId).catch(() => null),
    isAdminSession(session),
  ]);

  updateUserActivity(userId); // fire-and-forget

  // Resolve the canonical entitlement contract so nav + dashboard render with
  // no extra fetch: planLabel/tier/cadence/isAdmin/isMember/modules. The billing
  // cadence is passed as the override so the live label is accurate.
  const entitlement = resolveEntitlement({
    permissionLevel: session.permissionLevel ?? 0,
    isLifetime: billing?.isLifetime ?? Boolean(session.isLifetime),
    discordRoleIds: session.serverDiscordRoleIds ?? [],
    isAdmin,
    cadenceOverride: billing?.cadence ?? null,
  });

  return NextResponse.json({
    user: {
      id: userId,
      name: session.user.name ?? session.user.username ?? null,
      username: session.user.username ?? null,
      email: session.user.email ?? null,
      image: session.user.image ?? null,
      avatarUrl: session.user.avatarUrl ?? session.user.image ?? null,
    },
    role: session.role ?? "member",
    permissionLevel: session.permissionLevel ?? 0,
    // isAdmin is now the LIVE entitlement verdict (Director role or break-glass
    // email), not the stored DB role string — matches the access matrix.
    isAdmin: entitlement.isAdmin,
    isLifetime: billing?.isLifetime ?? Boolean(session.isLifetime),
    selectedPath: session.selectedPath ?? null,
    billingStatus: billing?.status ?? null,
    billingTierName: billing?.tierName ?? null,
    // Canonical entitlement contract (additive — existing consumers unaffected).
    planLabel: entitlement.planLabel,
    tier: entitlement.tier,
    cadence: entitlement.cadence,
    isMember: entitlement.isMember,
    is1to1: entitlement.is1to1,
    modules: entitlement.modules,
  });
}
