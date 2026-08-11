import { NextResponse } from "next/server";
import { getSession } from "@/lib/permissions";
import { db } from "@/lib/db";
import { resolveBillingTier } from "@/lib/billing-tier";
import { resolveEntitlementForSession } from "@/lib/access-control";

// GET /api/user/activity — return activity summary for current user.
//
// Membership-bug fix: the old version queried ONLY the Subscription table, so
// lifetime buyers (no Subscription row) reported subscriptionTier: null and the
// dashboard showed "Free account". We now resolve the real tier via
// resolveBillingTier (active sub → lifetime Purchase fallback) and layer the
// canonical entitlement resolver on top for the live planLabel + modules map.
export async function GET() {
  const session = await getSession();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  }

  const userId = session.user.id;

  const [
    milestonesCompleted,
    activationTasksDone,
    lessonsCompleted,
    billing,
  ] = await Promise.all([
    db.userMilestoneProgress.count({ where: { userId, completed: true } }),
    db.userActivationProgress.count({ where: { userId } }),
    db.lessonProgress.count({ where: { userId, completed: true } }),
    resolveBillingTier(userId),
  ]);

  // Canonical entitlement = MAX(Discord roles, payment). Pass the billing
  // cadence as the override so the live label is accurate even before Discord
  // cadence roles land.
  const entitlement = await resolveEntitlementForSession(
    session,
    billing?.cadence ?? null,
  );

  return NextResponse.json({
    milestonesCompleted,
    activationTasksDone,
    lessonsCompleted,
    // Real tier name from the billing source of truth (null for true non-members).
    subscriptionTier: billing?.tierName ?? null,
    subscriptionBilling: billing?.cadence ?? null,
    subscriptionStatus: billing?.status ?? null,
    nextBillingDate: billing?.nextBillingDate ?? null,
    isLifetime: billing?.isLifetime ?? Boolean(session.isLifetime),
    // Canonical entitlement contract for the dashboard.
    tier: entitlement.tier,
    cadence: entitlement.cadence,
    isAdmin: entitlement.isAdmin,
    isMember: entitlement.isMember,
    planLabel: entitlement.planLabel,
    modules: entitlement.modules,
  });
}

