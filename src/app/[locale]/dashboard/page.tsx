export const dynamic = "force-dynamic";

import { NextRequest } from "next/server";
import { redirect } from "next/navigation";
import { normalizePath, pathToToolAudience, type UserPath } from "@/lib/user-path";
import { getToolsForAudience } from "@/lib/tools-query";
import type { PublicTool } from "@/lib/tools-config";
// The dashboard's data logic lives in these route handlers. Calling them
// in-process (instead of fetch-over-HTTP from the client) gives the first
// paint real data with zero duplicated query logic — same auth (getSession,
// incl. the DEV_SESSION bypass), same payload shapes, one source of truth.
import { GET as getDiscordClaim } from "@/app/api/discord/claim-role/route";
import { GET as getEvents } from "@/app/api/events/route";
import { GET as getPurchases } from "@/app/api/me/purchases/route";
import { GET as getReferrals } from "@/app/api/referrals/route";
import { GET as getActivation } from "@/app/api/user/activation/route";
import { GET as getActivity } from "@/app/api/user/activity/route";
import { GET as getGoal } from "@/app/api/user/goal/route";
import { GET as getMilestones } from "@/app/api/user/milestones/route";
import { GET as getRoadmap } from "@/app/api/user/roadmap/route";
import type { DiscordClaimState } from "@/components/dashboard/DiscordRoleClaimCard";
import { db } from "@/lib/db";
import { getSession } from "@/lib/permissions";
import { memberGateWithSync, resolveEntitlementForSession } from "@/lib/access-control";
import DashboardClient from "./DashboardClient";
import {
  localizedHref,
  shapeEvents,
  shapePurchases,
} from "./_components/helpers";
import {
  loadContinueLearning,
  loadNextEvent,
} from "./_components/serverLoaders";
import type {
  ActivationResponse,
  ActivitySummary,
  DashboardInitialData,
  MilestonesResponse,
  NextEvent,
  ReferralData,
  RoadmapData,
} from "./_components/types";
import { localePathPrefix } from "@/i18n/config";

/**
 * Runs one route handler and unwraps its JSON. Any non-OK status or thrown
 * error becomes null — the exact semantics the client fetch path has for a
 * failed request, so a single flaky loader can never take down first paint.
 */
async function loadJson<T>(load: () => Promise<Response>): Promise<T | null> {
  try {
    const res = await load();
    if (!res.ok) return null;
    return (await res.json()) as T;
  } catch {
    return null;
  }
}

interface GoalPayload {
  ninetyDayGoal: string | null;
}

interface DiscordClaimPayload {
  claimed: boolean;
  hasDiscord: boolean;
}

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
  // logged-in NON-member goes to /store (see the entitlement check below). The
  // dashboard is a paid-only surface, so by the time the per-module data loads
  // run, the viewer is guaranteed to be a member.
  if (!session?.user?.id) {
    redirect(`${localePathPrefix(locale)}/login?next=${localePathPrefix(locale)}/dashboard`);
  }
  const userId = session.user.id;
  // Entitlements gate the dashboard: it is a PAID-ONLY surface. A logged-in
  // non-member is sent to /store BEFORE any of the heavy per-module data loads
  // below, so free accounts never render (or pay the query cost of) the member
  // dashboard. Members continue; the onboarding redirect further down is layered
  // on top for the post-purchase flow.
  // Self-healing gate: a member who logged in by email, or whose Discord role
  // landed after their last login, has an empty role cache and would otherwise
  // be bounced to /store. memberGateWithSync does a one-time live Discord pull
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
        : `${localePathPrefix(locale)}/store#memberships`,
    );
  }

  // Enterprise-only: the custom-build configurator link. /build was DE-GATED
  // 2026-07-10 (docs/DECISIONS.md "Marketplace") — it's a public, indexable
  // page now, so no ?k= key belongs on this link (that leaked BUILD_CONFIG_KEY
  // into rendered dashboard HTML for a page that no longer checks it).
  const entitlement = await resolveEntitlementForSession(session);
  const buildLink =
    entitlement.tier === "enterprise" ? localizedHref(locale, "/services#packages") : null;
  const [continueLearning, nextEvent]: [
    DashboardInitialData["continueLearning"],
    NextEvent | null,
  ] = await Promise.all([
    userId ? loadContinueLearning(userId) : Promise.resolve(null),
    loadNextEvent(userId),
  ]);

  // Saved lessons (bookmarks), most recent first.
  let savedLessons: { lessonId: string; lessonTitle: string; courseSlug: string; courseTitle: string }[] = [];
  if (session?.user?.id) {
    const rows = await db.savedLesson.findMany({
      where: { userId: session.user.id },
      orderBy: { createdAt: "desc" },
      take: 5,
      select: {
        lessonId: true,
        lesson: { select: { title: true, module: { select: { course: { select: { slug: true, title: true } } } } } },
      },
    });
    savedLessons = rows.map((r) => ({
      lessonId: r.lessonId,
      lessonTitle: r.lesson.title,
      courseSlug: r.lesson.module.course.slug,
      courseTitle: r.lesson.module.course.title,
    }));
  }

  const [
    milestonesJson,
    activation,
    activity,
    eventsJson,
    referrals,
    roadmap,
    goalJson,
    claimJson,
    purchasesJson,
  ] = await Promise.all([
    loadJson<MilestonesResponse>(() => getMilestones()),
    loadJson<ActivationResponse>(() => getActivation()),
    loadJson<ActivitySummary>(() => getActivity()),
    loadJson<unknown>(() =>
      getEvents(new NextRequest("http://internal/api/events?upcoming=true")),
    ),
    loadJson<ReferralData>(() => getReferrals()),
    loadJson<RoadmapData>(() => getRoadmap()),
    loadJson<GoalPayload>(() => getGoal()),
    loadJson<DiscordClaimPayload>(() => getDiscordClaim()),
    loadJson<unknown>(() => getPurchases()),
  ]);

  // Onboarding is a POST-PURCHASE flow, so the redirect is members-only. A
  // logged-in non-member is never sent to onboarding (decision 2) — they stay on
  // this dashboard with everything locked + upsells. For a member, the
  // completion flag is the source of truth (re-running is blocked once set), but
  // we still require a SUCCESSFUL milestones response so a failed loader cannot
  // exile an established member to onboarding.
  if (gate.isMember) {
    const onboardingState = await db.user.findUnique({
      where: { id: userId },
      select: { onboardingCompletedAt: true },
    });
    if (milestonesJson && !onboardingState?.onboardingCompletedAt) {
      redirect(localizedHref(locale, "/onboarding"));
    }
  }

  // Normalize legacy "entrepreneur" rows to "developer".
  const milestones: MilestonesResponse | null = milestonesJson
    ? { ...milestonesJson, selectedPath: normalizePath(milestonesJson.selectedPath) }
    : null;

  // Tools strip: pull the curated tools for BOTH personas' resolved audiences,
  // so the client can swap the grid on persona toggle with zero round trip.
  // The Tool.kind/downloadUrl migration is UNAPPLIED on the live DB, so a query
  // failure must degrade to an empty strip (rendered as nothing), never a 500.
  const personas: UserPath[] = ["server_owner", "developer"];
  const toolsByPersonaEntries = await Promise.all(
    personas.map(async (persona): Promise<[UserPath, PublicTool[]]> => {
      try {
        return [persona, await getToolsForAudience(pathToToolAudience(persona))];
      } catch {
        return [persona, []];
      }
    }),
  );
  const toolsByPersona = Object.fromEntries(toolsByPersonaEntries) as Record<
    UserPath,
    PublicTool[]
  >;

  const discordClaim: DiscordClaimState | null = claimJson
    ? { claimed: claimJson.claimed === true, hasDiscord: claimJson.hasDiscord === true }
    : null;

  const initialData: DashboardInitialData = {
    milestones,
    activation,
    activity,
    events: shapeEvents(eventsJson),
    referrals,
    roadmap,
    ninetyDayGoal: goalJson?.ninetyDayGoal ?? null,
    discordClaim,
    purchases: shapePurchases(purchasesJson),
    continueLearning,
    savedLessons,
    nextEvent,
    toolsByPersona,
  };

  return <DashboardClient initialData={initialData} buildLink={buildLink} />;
}

