import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/permissions";
import { sendPasswordResetEmail } from "@/lib/auth-emails";
import { recordAuthEvent } from "@/lib/auth-events";
import { issueAuthToken } from "@/lib/auth-tokens";
import { getStripeInstance } from "@/lib/stripe";

const VALID_ROLES = ["member", "moderator", "admin"] as const;

// PATCH /api/admin/clients/[id] — identity and access controls
export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const session = await requireAdmin();
  if (!session) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { id } = await params;
  const body = await req.json();
  const action = body.action as string | undefined;

  try {
    const target = await db.user.findUnique({
      where: { id },
      select: { id: true, email: true, role: true },
    });
    if (!target) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    if (!action && body.role) {
      const role = body.role as string;
      if (!VALID_ROLES.includes(role as (typeof VALID_ROLES)[number])) {
        return NextResponse.json(
          { error: `Invalid role. Must be one of: ${VALID_ROLES.join(", ")}` },
          { status: 400 },
        );
      }
      const user = await db.user.update({
        where: { id },
        data: { role },
        select: { id: true, displayName: true, username: true, role: true },
      });
      await recordAuthEvent({
        type: "admin.role_changed",
        userId: id,
        actorUserId: session.user.id,
        request: req,
        metadata: { role },
      });
      return NextResponse.json(user);
    }

    if (action === "disable") {
      const user = await db.user.update({
        where: { id },
        data: {
          disabledAt: new Date(),
          disabledReason: typeof body.reason === "string" ? body.reason.slice(0, 500) : null,
        },
        select: { id: true, disabledAt: true, disabledReason: true },
      });
      await db.session.deleteMany({ where: { userId: id } });
      await recordAuthEvent({
        type: "admin.user_disabled",
        userId: id,
        actorUserId: session.user.id,
        request: req,
        metadata: { reason: body.reason ?? null },
      });
      return NextResponse.json(user);
    }

    if (action === "enable") {
      const user = await db.user.update({
        where: { id },
        data: { disabledAt: null, disabledReason: null },
        select: { id: true, disabledAt: true, disabledReason: true },
      });
      await recordAuthEvent({
        type: "admin.user_enabled",
        userId: id,
        actorUserId: session.user.id,
        request: req,
      });
      return NextResponse.json(user);
    }

    if (action === "revoke_sessions") {
      const deleted = await db.session.deleteMany({ where: { userId: id } });
      await recordAuthEvent({
        type: "admin.sessions_revoked",
        userId: id,
        actorUserId: session.user.id,
        request: req,
        metadata: { count: deleted.count },
      });
      return NextResponse.json({ ok: true, revoked: deleted.count });
    }

    if (action === "set_access") {
      const permissionLevel = Number(body.permissionLevel);
      const data: { permissionLevel?: number; isLifetime?: boolean } = {};
      if (Number.isInteger(permissionLevel) && permissionLevel >= 0 && permissionLevel <= 5) {
        data.permissionLevel = permissionLevel;
      }
      if (typeof body.isLifetime === "boolean") {
        data.isLifetime = body.isLifetime;
      }
      if (Object.keys(data).length === 0) {
        return NextResponse.json({ error: "No valid access fields provided" }, { status: 400 });
      }
      const user = await db.user.update({
        where: { id },
        data,
        select: { id: true, permissionLevel: true, isLifetime: true },
      });
      await recordAuthEvent({
        type: "admin.access_changed",
        userId: id,
        actorUserId: session.user.id,
        request: req,
        metadata: data,
      });
      return NextResponse.json(user);
    }

    if (action === "send_reset") {
      if (target.email) {
        const token = await issueAuthToken(target.email, "password_reset");
        await sendPasswordResetEmail(target.email, token);
      }
      await recordAuthEvent({
        type: "admin.password_reset_sent",
        userId: id,
        actorUserId: session.user.id,
        request: req,
      });
      return NextResponse.json({ ok: true });
    }

    if (action === "mark_verified") {
      // Email verification is a typed 6-digit code with no standalone entry page,
      // so an admin can't "resend a link". Instead this is a trusted override:
      // flip the account to verified directly (e.g. after confirming the member
      // out-of-band). The member can still self-serve by re-running sign-up.
      const verifiedAt = new Date();
      await db.user.update({
        where: { id },
        data: { emailVerified: verifiedAt, emailVerifiedAt: verifiedAt },
      });
      await recordAuthEvent({
        type: "admin.email_verified",
        userId: id,
        actorUserId: session.user.id,
        request: req,
      });
      return NextResponse.json({ ok: true });
    }

    if (action === "cancel_subscription") {
      const atPeriodEnd = body.atPeriodEnd !== false; // default: graceful
      const activeSub = await db.subscription.findFirst({
        where: { userId: id, status: { in: ["active", "trialing", "past_due"] } },
        orderBy: { createdAt: "desc" },
      });
      if (!activeSub?.stripeSubscriptionId) {
        return NextResponse.json({ error: "No active subscription" }, { status: 404 });
      }
      const stripe = getStripeInstance();
      if (atPeriodEnd) {
        await stripe.subscriptions.update(activeSub.stripeSubscriptionId, {
          cancel_at_period_end: true,
        });
        await db.subscription.update({
          where: { id: activeSub.id },
          data: { cancelAtPeriodEnd: true },
        });
      } else {
        await stripe.subscriptions.cancel(activeSub.stripeSubscriptionId);
        await db.subscription.update({
          where: { id: activeSub.id },
          data: { status: "canceled", canceledAt: new Date() },
        });
      }
      await recordAuthEvent({
        type: "admin.subscription_canceled",
        userId: id,
        actorUserId: session.user.id,
        request: req,
        metadata: { atPeriodEnd, stripeSubscriptionId: activeSub.stripeSubscriptionId },
      });
      return NextResponse.json({ ok: true, atPeriodEnd });
    }

    if (action === "mute") {
      const days = Math.min(365, Math.max(1, Math.floor(Number(body.days)) || 7));
      const until = new Date(Date.now() + days * 86_400_000);
      await db.user.update({
        where: { id },
        data: { communityMutedUntil: until },
      });
      await recordAuthEvent({
        type: "admin.user_muted",
        userId: id,
        actorUserId: session.user.id,
        request: req,
        metadata: { days, until: until.toISOString() },
      });
      return NextResponse.json({ ok: true, mutedUntil: until.toISOString() });
    }

    if (action === "unmute") {
      await db.user.update({
        where: { id },
        data: { communityMutedUntil: null },
      });
      await recordAuthEvent({
        type: "admin.user_unmuted",
        userId: id,
        actorUserId: session.user.id,
        request: req,
      });
      return NextResponse.json({ ok: true });
    }

    return NextResponse.json({ error: "Unknown admin action" }, { status: 400 });
  } catch (error) {
    const msg = error instanceof Error ? error.message : "unknown";
    console.error("[admin/clients] update failed:", msg);
    return NextResponse.json(
      { error: "Failed to update client" },
      { status: 500 },
    );
  }
}

// GET /api/admin/clients/[id] — full client 360 data
export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const session = await requireAdmin();
  if (!session) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { id } = await params;

  try {
    const user = await db.user.findUnique({
      where: { id },
      include: {
        // Subscription info
        accounts: {
          orderBy: { createdAt: "desc" },
          select: {
            id: true,
            provider: true,
            providerAccountId: true,
            createdAt: true,
          },
        },
        sessions: {
          orderBy: { createdAt: "desc" },
          take: 10,
          select: {
            id: true,
            expires: true,
            createdAt: true,
            revokedAt: true,
            ipAddress: true,
            userAgent: true,
          },
        },
        authEvents: {
          orderBy: { createdAt: "desc" },
          take: 30,
          select: {
            id: true,
            type: true,
            createdAt: true,
            actorUserId: true,
            ipAddress: true,
            metadataJson: true,
          },
        },
        subscriptions: {
          orderBy: { createdAt: "desc" },
          include: {
            tier: {
              select: { name: true, slug: true, price: true, yearlyPrice: true },
            },
            cancelFeedback: {
              orderBy: { createdAt: "desc" },
              take: 3,
            },
          },
        },

        // Progress
        progress: {
          where: { completed: true },
          select: { id: true, lessonId: true, completedAt: true },
        },
        milestoneProgress: {
          include: {
            milestone: {
              select: { title: true, position: true, path: true },
            },
          },
          orderBy: { createdAt: "desc" },
        },
        activationProgress: {
          include: {
            task: {
              select: { title: true, dayNumber: true, path: true },
            },
          },
        },

        // Revenue
        purchases: {
          orderBy: { createdAt: "desc" },
          include: {
            product: { select: { title: true, slug: true } },
          },
        },

        // Communication
        emailLogs: {
          orderBy: { sentAt: "desc" },
          take: 20,
        },

        // Feedback
        feedback: {
          orderBy: { createdAt: "desc" },
        },
        testimonials: {
          orderBy: { createdAt: "desc" },
        },

        // Admin notes
        adminNotes: {
          orderBy: { createdAt: "desc" },
          take: 50,
        },

        // Community
        posts: {
          select: { id: true },
        },
        comments: {
          select: { id: true },
        },

        // Events
        eventRsvps: {
          where: { status: "going" },
          select: { id: true },
        },

        // Referrals
        referralsMade: {
          select: {
            id: true,
            status: true,
            referredEmail: true,
            convertedAt: true,
          },
        },

        // Intake & Roadmap
        intakeResponses: {
          orderBy: { completedAt: "desc" },
          take: 1,
          select: {
            id: true,
            derivedPath: true,
            derivedTier: true,
            derivedFramework: true,
            derivedExperience: true,
            completedAt: true,
            roadmap: {
              select: {
                id: true,
                title: true,
                summary: true,
                stepsJson: true,
                warningsJson: true,
                generatedAt: true,
              },
            },
          },
        },
      },
    });

    if (!user) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    // Account activity / audit log
    const activityLog = await db.activityLog.findMany({
      where: { userId: id },
      orderBy: { createdAt: "desc" },
      take: 30,
      select: {
        type: true, title: true, createdAt: true,
        actor: { select: { displayName: true, email: true } },
      },
    });

    // Customer-editable server profile (1:1, optional)
    const serverProfile = await db.customerProfile.findUnique({
      where: { userId: id },
      select: {
        serverName: true, serverStage: true, serverType: true, bio: true,
        goals: true, blockers: true, discordUrl: true, websiteUrl: true,
        storeUrl: true, updatedAt: true,
      },
    });

    // Team seats: people this user invited onto their membership
    const teamMembers = await db.teamMembership.findMany({
      where: { ownerUserId: id, status: "active" },
      orderBy: { createdAt: "asc" },
      select: {
        seatRole: true,
        member: { select: { displayName: true, email: true } },
      },
    });

    // Compute derived stats
    const activeSub = user.subscriptions.find((s) =>
      ["active", "trialing"].includes(s.status),
    );
    const purchaseLtv = user.purchases.reduce((sum, p) => sum + p.amount, 0);
    const totalMilestones = user.milestoneProgress.filter(
      (m) => m.completed,
    ).length;
    const activationComplete = user.activationProgress.length;
    const activationTotal = 7; // 7-day onboarding tasks per path

    const client = {
      // The signed-in admin viewing this record (for workspace chat replies).
      viewerId: session.user.id,
      // Identity
      id: user.id,
      displayName: user.displayName,
      username: user.username,
      email: user.email,
      avatar: user.avatar,
      discordId: user.discordId,
      stripeCustomerId: user.stripeCustomerId,
      selectedPath: user.selectedPath,
      role: user.role,
      permissionLevel: user.permissionLevel,
      isLifetime: user.isLifetime,
      emailVerifiedAt: user.emailVerifiedAt ?? user.emailVerified,
      disabledAt: user.disabledAt,
      disabledReason: user.disabledReason,
      communityMutedUntil: user.communityMutedUntil,
      lastLoginAt: user.lastLoginAt,
      emailOptOut: user.emailOptOut,
      createdAt: user.createdAt,
      lastActiveAt: user.lastActiveAt,
      healthScore: user.healthScore,
      accounts: user.accounts,
      sessions: user.sessions,
      authEvents: user.authEvents,

      // Subscription
      subscription: activeSub
        ? {
            id: activeSub.id,
            tierName: activeSub.tier.name,
            tierSlug: activeSub.tier.slug,
            status: activeSub.status,
            interval: activeSub.interval,
            cancelAtPeriodEnd: activeSub.cancelAtPeriodEnd,
            currentPeriodEnd: activeSub.currentPeriodEnd,
            createdAt: activeSub.createdAt,
            cancelFeedback: activeSub.cancelFeedback,
          }
        : null,
      allSubscriptions: user.subscriptions.map((s) => ({
        id: s.id,
        tierName: s.tier.name,
        status: s.status,
        interval: s.interval,
        createdAt: s.createdAt,
        canceledAt: s.canceledAt,
      })),

      // Progress
      lessonsCompleted: user.progress.length,
      milestonesCompleted: totalMilestones,
      milestoneProgress: user.milestoneProgress,
      activationComplete,
      activationTotal,
      activationProgress: user.activationProgress,

      // Engagement
      postsCount: user.posts.length,
      commentsCount: user.comments.length,
      eventsAttended: user.eventRsvps.length,

      // Revenue
      purchases: user.purchases,
      ltv: purchaseLtv,

      // Communication
      emailLogs: user.emailLogs,

      // Feedback & testimonials
      feedback: user.feedback,
      testimonials: user.testimonials,

      // Admin notes
      adminNotes: user.adminNotes,

      // Referrals
      referrals: user.referralsMade,

      // Intake & Roadmap
      intake: user.intakeResponses[0] ?? null,

      // Customer-editable server profile
      serverProfile: serverProfile
        ? { ...serverProfile, updatedAt: serverProfile.updatedAt.toISOString() }
        : null,

      // Account activity / audit log
      activityLog: activityLog.map((a) => ({
        type: a.type,
        title: a.title,
        actor: a.actor ? a.actor.displayName || a.actor.email : null,
        at: a.createdAt.toISOString(),
      })),

      // Team seats (people this user invited)
      teamMembers: teamMembers.map((t) => ({
        name: t.member.displayName || t.member.email,
        email: t.member.email,
        seatRole: t.seatRole,
      })),
    };

    return NextResponse.json(client);
  } catch (error) {
    const msg = error instanceof Error ? error.message : "unknown";
    console.error("[admin/clients] fetch failed:", msg);
    return NextResponse.json(
      { error: "Failed to fetch client data" },
      { status: 500 },
    );
  }
}

