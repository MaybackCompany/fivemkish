export const dynamic = "force-dynamic";

import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { getSession } from "@/lib/permissions";
import { memberGateWithSync } from "@/lib/access-control";
import DashboardClient from "./DashboardClient";
import { localizedHref } from "./_components/helpers";
import { localePathPrefix } from "@/i18n/config";
import { loadDashboardData } from "@/lib/dashboard-loader";

export default async function DashboardPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;

  // Continue-watching: most recently viewed, not-yet-completed lesson, enriched
  // with course position/progress. Next event rides alongside so the hero and
  // the two-card row paint with real data in one pass.
  const session = await getSession();
  // Two gates before any data loads: a logged-out visitor goes to login; a
  // logged-in NON-member goes to /plans (see the entitlement check below). The
  // dashboard is a paid-only surface, so by the time the per-module data loads
  // run, the viewer is guaranteed to be a member.
  if (!session?.user?.id) {
    redirect(`${localePathPrefix(locale)}/login?next=${localePathPrefix(locale)}/dashboard`);
  }
  const userId = session.user.id;
  // Entitlements gate the dashboard: it is a PAID-ONLY surface. A logged-in
  // non-member is sent to /plans BEFORE any of the heavy per-module data loads
  // below, so free accounts never render (or pay the query cost of) the member
  // dashboard. Members continue; the onboarding redirect further down is layered
  // on top for the post-purchase flow.
  // Self-healing gate: a member who logged in by email, or whose Discord role
  // landed after their last login, has an empty role cache and would otherwise
  // be bounced to /plans. memberGateWithSync does a one-time live Discord pull
  // before deciding, so existing Discord members reach their dashboard without a
  // re-login. Revocation-safe (a Discord outage never creates a NEW lockout).
  const gate = await memberGateWithSync(session);
  if (!gate.isMember) {
    // A guest who bought a one-time product (not a membership) still earned a
    // Discord role but can't reach this paid-only dashboard to claim it. Route
    // those buyers to /claim-access instead of the plans page so the earned
    // role surfaces; everyone else without a purchase still lands on plans.
    const [guestUser, hasCompletedPurchase] = await Promise.all([
      db.user.findUnique({
        where: { id: userId },
        select: { passwordHash: true, discordRolesClaimed: true },
      }),
      db.purchase
        .count({ where: { userId, status: "completed" } })
        .then((n) => n > 0),
    ]);
    const unclaimedGuestPurchase =
      hasCompletedPurchase &&
      (guestUser?.passwordHash == null || !guestUser?.discordRolesClaimed);
    redirect(
      unclaimedGuestPurchase
        ? `${localePathPrefix(locale)}/claim-access`
        : `${localePathPrefix(locale)}/plans`,
    );
  }

  // Enterprise members start new scoped work through the same qualified intake
  // used by the public offer. Historical service checkouts remain untouched.
  const dashboard = await loadDashboardData(session, {
    isAdmin: gate.isAdmin,
    effectiveLevel: gate.effectiveLevel,
  });
  const buildLink =
    dashboard.entitlement.tier === "enterprise"
      ? localizedHref(locale, "/apply?offer=enterprise&source=dashboard")
      : null;

  // Onboarding is a POST-PURCHASE flow, so the redirect is members-only. A
  // logged-in non-member is never sent to onboarding (decision 2) — they stay on
  // this dashboard with everything locked + upsells. For a member, the
  // completion flag is the source of truth (re-running is blocked once set), but
  // we still require a SUCCESSFUL milestones response so a failed loader cannot
  // exile an established member to onboarding.
  if (gate.isMember) {
    if (dashboard.milestonesLoaded && !dashboard.onboardingCompletedAt) {
      redirect(localizedHref(locale, "/onboarding"));
    }
  }

  return <DashboardClient initialData={dashboard.initialData} buildLink={buildLink} />;
}
