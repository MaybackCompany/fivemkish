import { randomUUID } from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/permissions";
import { recordAuthEvent } from "@/lib/auth-events";
import { sendEmail } from "@/lib/email";

// Admin team management: list admins, grant or revoke the admin role by
// email. Granting an email with no account yet creates a pending invite and
// emails an accept link instead of failing. Self-demotion is blocked so the
// last admin can't lock everyone out by accident.

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? "https://fivemcoach.com";
const INVITE_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 days

function inviteEmailHtml(acceptUrl: string): string {
  return `<!DOCTYPE html>
<html lang="en">
<head><meta charset="UTF-8" /><meta name="viewport" content="width=device-width, initial-scale=1.0" /></head>
<body style="margin:0;padding:24px;background:#f9fafb;font-family:'Segoe UI',Roboto,Arial,sans-serif;color:#111827;">
  <h2 style="margin:0 0 16px;font-size:20px;font-weight:700;">You're invited to the FiveM Coach admin team</h2>
  <p style="margin:0 0 16px;font-size:15px;line-height:1.6;color:#374151;">
    An admin has invited you to join the FiveM Coach by Quasar admin team. Sign in with this email address,
    then open the link below to accept and unlock admin access.
  </p>
  <p style="margin:0 0 16px;">
    <a href="${acceptUrl}" style="display:inline-block;background:#0091FF;color:#ffffff;padding:12px 24px;border-radius:8px;text-decoration:none;font-weight:600;font-size:14px;">Accept invite</a>
  </p>
  <p style="margin:0;font-size:13px;line-height:1.6;color:#6b7280;">
    This invite expires in 7 days. If you did not expect it, you can ignore this email.
  </p>
</body>
</html>`;
}

export async function GET() {
  const session = await requireAdmin();
  if (!session) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const admins = await db.user.findMany({
    where: { role: "admin" },
    select: { id: true, email: true, displayName: true, avatar: true, createdAt: true },
    orderBy: { createdAt: "asc" },
  });

  const inviteRows = await db.adminInvite.findMany({
    where: { acceptedAt: null, expiresAt: { gt: new Date() } },
    select: { email: true, createdAt: true, expiresAt: true },
    orderBy: { createdAt: "desc" },
  });

  return NextResponse.json({ admins, invites: inviteRows });
}

interface TeamBody {
  email?: string;
  action?: "grant" | "revoke";
}

export async function POST(request: NextRequest) {
  const session = await requireAdmin();
  if (!session) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const body: TeamBody = await request.json().catch(() => ({}));
  const email = body.email?.trim().toLowerCase();
  const action = body.action === "revoke" ? "revoke" : "grant";

  if (!email || !email.includes("@")) {
    return NextResponse.json({ error: "Enter a valid email address." }, { status: 400 });
  }

  const user = await db.user.findFirst({
    where: { email },
    select: { id: true, email: true, role: true, displayName: true },
  });
  if (!user) {
    // Revoking a non-existent account is a no-op error; only grants can invite.
    if (action === "revoke") {
      return NextResponse.json(
        { error: "No account with that email." },
        { status: 404 },
      );
    }

    // No account yet — create or refresh a pending invite and email the link
    // instead of hard-failing. The invitee accepts after signing in with this
    // exact email; the email match in the accept route is the real gate.
    const token = randomUUID();
    const expiresAt = new Date(Date.now() + INVITE_TTL_MS);
    await db.adminInvite.upsert({
      where: { email },
      update: { token, expiresAt, invitedById: session.user.id, acceptedAt: null },
      create: { email, token, expiresAt, invitedById: session.user.id },
    });

    const acceptUrl = `${SITE_URL}/admin-invite?token=${encodeURIComponent(token)}`;
    await sendEmail(
      email,
      "You're invited to the FiveM Coach admin team",
      inviteEmailHtml(acceptUrl),
    ).catch(() => {});

    return NextResponse.json({ ok: true, invited: true, email });
  }

  if (action === "revoke" && user.id === session.user.id) {
    return NextResponse.json(
      { error: "You cannot remove your own admin access." },
      { status: 400 },
    );
  }

  const role = action === "grant" ? "admin" : "member";
  if (user.role !== role) {
    await db.user.update({ where: { id: user.id }, data: { role } });
    await recordAuthEvent({
      userId: user.id,
      actorUserId: session.user.id,
      type: action === "grant" ? "admin_granted" : "admin_revoked",
    }).catch(() => {});
  }

  return NextResponse.json({
    ok: true,
    user: { id: user.id, email: user.email, displayName: user.displayName, role },
  });
}

