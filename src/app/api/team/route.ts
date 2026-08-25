import { NextRequest, NextResponse } from "next/server";
import { randomBytes } from "crypto";
import { getSession } from "@/lib/permissions";
import { db } from "@/lib/db";
import { sendEmail } from "@/lib/email";
import { siteUrl } from "@/lib/blog-public";
import { seatSummary, SEAT_ROLES, ACCESS_LEVELS } from "@/lib/team";
import { seatBilling } from "@/lib/seats";
import { logActivity } from "@/lib/activity-log";
import {
  inviteEmailHtml,
  lockTeamOwner,
  transactionalSeatSummary,
} from "@/lib/team-invitations";
import { publicOfferLabelForLegacyPlanLabel } from "@/lib/offer-pages";

export const dynamic = "force-dynamic";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const ROLE_IDS = new Set<string>(SEAT_ROLES.map((r) => r.id));
const ACCESS_IDS = new Set<string>(ACCESS_LEVELS.map((a) => a.id));

// GET /api/team — owner's seat usage, active teammates, pending invites.
export async function GET() {
  const session = await getSession();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const ownerId = session.user.id;
  const [summary, members, invites] = await Promise.all([
    seatSummary(ownerId),
    db.teamMembership.findMany({
      where: { ownerUserId: ownerId, status: "active" },
      orderBy: { createdAt: "asc" },
      select: {
        id: true, memberUserId: true, seatRole: true, accessLevel: true, createdAt: true,
        member: { select: { displayName: true, email: true, avatar: true } },
      },
    }),
    db.seatInvitation.findMany({
      where: { ownerUserId: ownerId, status: "pending" },
      orderBy: { createdAt: "desc" },
      select: { id: true, email: true, seatRole: true, accessLevel: true, expiresAt: true },
    }),
  ]);

  return NextResponse.json({
    summary,
    members: members.map((m) => ({
      id: m.id, userId: m.memberUserId, seatRole: m.seatRole, accessLevel: m.accessLevel,
      name: m.member.displayName || m.member.email, email: m.member.email,
      avatar: m.member.avatar, since: m.createdAt.toISOString(),
    })),
    invites: invites.map((i) => ({ ...i, expiresAt: i.expiresAt.toISOString() })),
  });
}

// POST /api/team — invite a teammate to a seat.
export async function POST(req: NextRequest) {
  const session = await getSession();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const ownerId = session.user.id;

  const body = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  const email = String(body?.email ?? "").trim().toLowerCase().slice(0, 254);
  const seatRole = String(body?.seatRole ?? "developer");
  const accessLevel = String(body?.accessLevel ?? "full");
  if (!EMAIL_RE.test(email)) return NextResponse.json({ error: "Enter a valid email." }, { status: 400 });
  if (!ROLE_IDS.has(seatRole) || !ACCESS_IDS.has(accessLevel)) {
    return NextResponse.json({ error: "Invalid role or access level." }, { status: 400 });
  }

  const token = randomBytes(24).toString("base64url");
  const expiresAt = new Date(Date.now() + 14 * 24 * 60 * 60 * 1000); // 14 days
  const result = await db.$transaction(async (tx) => {
    await lockTeamOwner(tx, ownerId);
    const summary = await transactionalSeatSummary(tx, ownerId);
    if (!summary.canInvite) {
      return { kind: "insufficient_seats", summary } as const;
    }

    // Already a teammate?
    const existingUser = await tx.user.findUnique({
      where: { email },
      select: { id: true },
    });
    if (existingUser) {
      const already = await tx.teamMembership.findFirst({
        where: {
          ownerUserId: ownerId,
          memberUserId: existingUser.id,
          status: "active",
        },
        select: { id: true },
      });
      if (already) return { kind: "already_member" } as const;
      if (existingUser.id === ownerId) return { kind: "self" } as const;
    }

    // The owner lock also serializes same-address duplicate checks, since the
    // schema cannot express uniqueness for only pending invitation rows.
    const dupeInvite = await tx.seatInvitation.findFirst({
      where: { ownerUserId: ownerId, email, status: "pending" },
      select: { id: true },
    });
    if (dupeInvite) return { kind: "duplicate" } as const;

    await tx.seatInvitation.create({
      data: {
        ownerUserId: ownerId,
        email,
        token,
        seatRole,
        accessLevel,
        expiresAt,
      },
    });
    return { kind: "created" } as const;
  });

  if (result.kind === "insufficient_seats") {
    // 403 Insufficient Seats + everything the client needs to render an upsell.
    const billing = await seatBilling(ownerId);
    return NextResponse.json(
      {
        error: "No seats available. Add seats to invite more teammates.",
        code: "insufficient_seats",
        upsell: {
          seatsPurchased: result.summary.purchased,
          seatsUsed: result.summary.used + result.summary.pending,
          seatPriceMinor: billing?.seatPriceMinor ?? null,
          currency: billing?.currency ?? "USD",
          interval: billing?.interval ?? null,
          // tierName drives the non-purchasable copy: a plan with no self-serve
          // seat price (Enterprise) routes to contact-sales, not a broken buy.
          tierName: billing?.tierName
            ? publicOfferLabelForLegacyPlanLabel(billing.tierName)
            : null,
          purchasable: Boolean(billing?.stripeSubscriptionId && billing?.stripeSeatPriceId),
          purchaseEndpoint: "/api/team/seats",
        },
      },
      { status: 403 },
    );
  }
  if (result.kind === "already_member") {
    return NextResponse.json({ error: "Already on your team." }, { status: 409 });
  }
  if (result.kind === "self") {
    return NextResponse.json({ error: "That is you." }, { status: 400 });
  }
  if (result.kind === "duplicate") {
    return NextResponse.json({ error: "An invite is already pending for this email." }, { status: 409 });
  }

  const owner = await db.user.findUnique({ where: { id: ownerId }, select: { displayName: true, email: true } });
  const ownerName = owner?.displayName || owner?.email || "A FiveM Coach member";
  const acceptUrl = `${siteUrl()}/team/accept?token=${token}`;
  await sendEmail(
    email,
    `${ownerName} invited you to their FiveM Coach team`,
    inviteEmailHtml({ ownerName, seatRole, acceptUrl }),
  ).catch(() => {});

  await logActivity({ userId: ownerId, actorUserId: ownerId, type: "seat_invite", title: `Invited ${email} as ${seatRole}`, meta: { email, seatRole } });
  return NextResponse.json({ ok: true, summary: await seatSummary(ownerId) }, { status: 201 });
}
