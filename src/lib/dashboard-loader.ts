import "server-only";

import { randomBytes } from "node:crypto";
import type { Session } from "next-auth";
import { db } from "@/lib/db";
import { resolveBillingTier } from "@/lib/billing-tier";
import { resolveEntitlement, resolveEntitlementForSession, type ResolvedEntitlement } from "@/lib/access-control";
import { getAffiliateSummary } from "@/lib/referral";
import type { ReferralData } from "@/lib/affiliates";
import { getToolsForAudience } from "@/lib/tools-query";
import { normalizePath } from "@/lib/user-path";
import { loadContinueLearning, loadNextEvent } from "@/app/[locale]/dashboard/_components/serverLoaders";
import type {
  ActivitySummary,
  DashboardInitialData,
  DashboardNextAction,
  MilestonesResponse,
  PurchasedProduct,
} from "@/app/[locale]/dashboard/_components/types";

interface NextActionCandidate {
  title: string;
  description: string;
  href: string | null;
  completed: boolean;
}

async function safely<T>(load: () => Promise<T>, fallback: T): Promise<T> {
  try {
    return await load();
  } catch {
    return fallback;
  }
}

export function chooseDashboardNextAction(
  activation: readonly NextActionCandidate[],
  milestones: readonly NextActionCandidate[],
  roadmap: readonly NextActionCandidate[],
  goal: string | null,
): DashboardNextAction | null {
  const candidate = [...activation, ...milestones, ...roadmap].find((item) => !item.completed);
  if (candidate) {
    return {
      title: candidate.title,
      description: candidate.description,
      href: candidate.href || "/account#next-steps",
    };
  }
  return goal
    ? {
        title: "Keep your 90-day goal moving",
        description: goal,
        href: "/account#next-steps",
      }
    : null;
}

async function loadActivity(
  session: Session,
  counts: { milestonesCompleted: number; activationTasksDone: number; lessonsCompleted: number },
  viewerAccess?: { isAdmin: boolean; effectiveLevel: number; discordRoleIds: readonly string[] },
): Promise<{ activity: ActivitySummary; entitlement: ResolvedEntitlement }> {
  const billing = await resolveBillingTier(session.user.id);
  const entitlement = viewerAccess
    ? resolveEntitlement({
        permissionLevel: viewerAccess.effectiveLevel,
        isLifetime: Boolean(session.isLifetime),
        discordRoleIds: viewerAccess.discordRoleIds,
        isAdmin: viewerAccess.isAdmin,
        cadenceOverride: billing?.cadence ?? null,
      })
    : await resolveEntitlementForSession(session, billing?.cadence ?? null);
  return {
    entitlement,
    activity: {
      milestonesCompleted: counts.milestonesCompleted,
      activationTasksDone: counts.activationTasksDone,
      lessonsCompleted: counts.lessonsCompleted,
      subscriptionTier: billing?.tierName ?? null,
      subscriptionBilling: billing?.cadence ?? null,
      subscriptionStatus: billing?.status ?? null,
      nextBillingDate: billing?.nextBillingDate?.toISOString() ?? null,
      isLifetime: billing?.isLifetime ?? Boolean(session.isLifetime),
      tier: entitlement.tier,
      cadence: entitlement.cadence,
      isAdmin: entitlement.isAdmin,
      isMember: entitlement.isMember,
      planLabel: entitlement.planLabel,
      modules: entitlement.modules,
    },
  };
}

async function loadAffiliate(userId: string): Promise<ReferralData> {
  const [existingCode, summary] = await Promise.all([
    db.referral.findFirst({
      where: { referrerUserId: userId },
      orderBy: { createdAt: "asc" },
      select: { referralCode: true },
    }),
    getAffiliateSummary(userId, { includeHistory: false }),
  ]);
  let code = existingCode;
  if (!code) {
    code = await db.referral.create({
      data: { referrerUserId: userId, referralCode: randomBytes(4).toString("hex").toUpperCase() },
      select: { referralCode: true },
    });
  }
  const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL ?? "https://fivemcoach.com").replace(/\/$/, "");
  return {
    referralCode: code.referralCode,
    referralLink: `${siteUrl}/r/${code.referralCode}`,
    payoutEmail: null,
    stats: summary.stats,
    earnings: summary.earnings,
    history: [],
    payoutRequests: [],
  };
}

async function loadPurchases(userId: string): Promise<PurchasedProduct[]> {
  const select = {
    id: true,
    status: true,
    createdAt: true,
    product: { select: { title: true, slug: true, type: true, price: true, coverImage: true, deliveryChannel: true } },
    ticket: { select: { id: true, status: true } },
  } as const;
  const [recent, activeTickets] = await Promise.all([
    db.purchase.findMany({ where: { userId }, orderBy: { createdAt: "desc" }, take: 6, select }),
    db.purchase.findMany({
      where: { userId, ticket: { is: { status: { notIn: ["completed", "cancelled"] } } } },
      orderBy: { createdAt: "desc" },
      select,
    }),
  ]);
  const rows = [...new Map([...activeTickets, ...recent].map((row) => [row.id, row])).values()];
  return rows.flatMap((row) => row.product ? [{
    id: row.id,
    title: row.product.title,
    slug: row.product.slug,
    price: row.product.price,
    type: row.product.type,
    coverImage: row.product.coverImage,
    createdAt: row.createdAt.toISOString(),
    status: row.status,
    deliveryChannel: row.product.deliveryChannel,
    ticket: row.ticket,
  }] : []);
}

/** Dashboard-only SSR loader. Authentication and redirects remain in page.tsx. */
export async function loadDashboardData(
  session: Session,
  viewerAccess?: { isAdmin: boolean; effectiveLevel: number },
): Promise<{
  initialData: DashboardInitialData;
  onboardingCompletedAt: Date | null;
  milestonesLoaded: boolean;
  entitlement: ResolvedEntitlement;
}> {
  const userId = session.user.id;
  const user = await db.user.findUnique({
    where: { id: userId },
    select: {
      selectedPath: true,
      ninetyDayGoal: true,
      createdAt: true,
      onboardingCompletedAt: true,
      discordRolesClaimed: true,
      discordId: true,
      discordRolesJson: true,
      _count: {
        select: {
          milestoneProgress: { where: { completed: true } },
          activationProgress: true,
          progress: { where: { completed: true } },
        },
      },
    },
  });
  const selectedPath = normalizePath(user?.selectedPath);

  let discordRoleIds: string[] = [];
  try {
    const parsed: unknown = JSON.parse(user?.discordRolesJson ?? "[]");
    if (Array.isArray(parsed)) discordRoleIds = parsed.filter((role): role is string => typeof role === "string");
  } catch {
    discordRoleIds = [];
  }

  const activity = safely(
    () => loadActivity(
      session,
      {
        milestonesCompleted: user?._count?.milestoneProgress ?? 0,
        activationTasksDone: user?._count?.activationProgress ?? 0,
        lessonsCompleted: user?._count?.progress ?? 0,
      },
      viewerAccess ? { ...viewerAccess, discordRoleIds } : undefined,
    ),
    null,
  );
  const milestoneData = (async () => {
    try {
      const rows = await db.pathMilestone.findMany({
        where: { path: selectedPath },
        orderBy: { position: "asc" },
        select: {
          id: true, path: true, position: true, title: true, description: true, actionUrl: true,
          userProgress: { where: { userId }, select: { completed: true, completedAt: true }, take: 1 },
        },
      });
      const milestones = rows.map((row) => ({
        id: row.id,
        path: row.path,
        position: row.position,
        title: row.title,
        description: row.description,
        completed: row.userProgress[0]?.completed ?? false,
        completedAt: row.userProgress[0]?.completedAt?.toISOString() ?? null,
      }));
      return {
        loaded: true,
        payload: { selectedPath, milestones, currentStep: milestones.find((item) => !item.completed)?.position ?? milestones.length + 1 } satisfies MilestonesResponse,
        actions: rows.map((row) => ({ title: row.title, description: row.description, href: row.actionUrl, completed: row.userProgress[0]?.completed ?? false })),
      };
    } catch {
      return { loaded: false, payload: { selectedPath, milestones: [], currentStep: 1 }, actions: [] };
    }
  })();
  const activation = safely(async () => {
    if (!user?.createdAt || Date.now() - user.createdAt.getTime() >= 7 * 86_400_000) return [];
    const rows = await db.activationTask.findMany({
      where: { path: selectedPath },
      orderBy: { dayNumber: "asc" },
      select: { title: true, description: true, actionUrl: true, userProgress: { where: { userId }, select: { id: true }, take: 1 } },
    });
    return rows.map((row) => ({ title: row.title, description: row.description, href: row.actionUrl, completed: row.userProgress.length > 0 }));
  }, []);
  const roadmap = safely(async () => {
    const row = await db.personalizedRoadmap.findFirst({ where: { userId }, orderBy: { generatedAt: "desc" }, select: { stepsJson: true } });
    const parsed: unknown = row ? JSON.parse(row.stepsJson) : [];
    if (!Array.isArray(parsed)) return [];
    return parsed.flatMap((step): NextActionCandidate[] => {
      if (!step || typeof step !== "object") return [];
      const value = step as Record<string, unknown>;
      if (typeof value.title !== "string") return [];
      const course = typeof value.linkedCourseSlug === "string" ? value.linkedCourseSlug : null;
      const product = typeof value.linkedProductSlug === "string" ? value.linkedProductSlug : null;
      return [{
        title: value.title,
        description: typeof value.description === "string" ? value.description : "Continue your roadmap.",
        href: course ? `/classroom/${course}` : product ? `/services/${product}` : null,
        completed: value.status === "completed",
      }];
    });
  }, []);
  const tools = safely(() => getToolsForAudience(null, viewerAccess?.isAdmin), []);

  const [activityResult, milestones, activationActions, roadmapActions, referrals, purchases, continueLearning, nextEvent, toolEntries] = await Promise.all([
    activity,
    milestoneData,
    activation,
    roadmap,
    safely(() => loadAffiliate(userId), null),
    safely(() => loadPurchases(userId), []),
    safely(() => loadContinueLearning(userId), null),
    safely(() => loadNextEvent(userId), null),
    tools,
  ]);
  const entitlement = activityResult?.entitlement ?? (viewerAccess
    ? resolveEntitlement({
        permissionLevel: viewerAccess.effectiveLevel,
        isLifetime: Boolean(session.isLifetime),
        discordRoleIds,
        isAdmin: viewerAccess.isAdmin,
        cadenceOverride: null,
      })
    : await resolveEntitlementForSession(session));
  return {
    onboardingCompletedAt: user?.onboardingCompletedAt ?? null,
    milestonesLoaded: milestones.loaded,
    entitlement,
    initialData: {
      viewer: {
        name: session.user.name ?? null,
        username: session.user.username ?? null,
        image: session.user.avatarUrl ?? session.user.image ?? null,
      },
      milestones: milestones.payload,
      activity: activityResult?.activity ?? null,
      referrals,
      discordClaim: { claimed: Boolean(user?.discordRolesClaimed), hasDiscord: Boolean(user?.discordId) },
      purchases,
      continueLearning,
      nextEvent,
      nextAction: chooseDashboardNextAction(activationActions, milestones.actions, roadmapActions, user?.ninetyDayGoal ?? null),
      toolsByPersona: {
        server_owner: toolEntries.filter((tool) => tool.audience === "server_owner"),
        developer: toolEntries.filter((tool) => tool.audience === "developer"),
      },
    },
  };
}
