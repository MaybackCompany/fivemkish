import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/permissions";
import { sendEmail, getUnsubscribeUrl } from "@/lib/email";

// Segment messaging: email a member segment from the admin. Deliberately
// conservative: opt-outs excluded, per-campaign EmailLog dedup (re-running a
// campaign never double-sends), hard cap per run, and a required test-send
// flow (the UI sends to the admin first).

interface SegmentBody {
  segment?: {
    tier?: "pro" | "elite" | "any";
    status?: "active_subs" | "lifetime" | "trial" | "all_members";
    path?: "server_owner" | "developer" | "any";
  };
  subject?: string;
  bodyHtml?: string;
  campaignKey?: string;
  mode?: "count" | "test" | "send";
  testEmail?: string;
}

const MAX_RECIPIENTS = 500;

function escapeHtml(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

async function segmentUserIds(segment: NonNullable<SegmentBody["segment"]>) {
  const status = segment.status ?? "all_members";

  // Base: members only (some access), never opted out, never disabled.
  const where: Record<string, unknown> = {
    emailOptOut: false,
    disabledAt: null,
    email: { not: "" },
  };

  if (segment.path && segment.path !== "any") {
    where.selectedPath = segment.path;
  }

  if (status === "lifetime") {
    where.isLifetime = true;
  } else if (status === "active_subs" || status === "trial") {
    where.subscriptions = {
      some: { status: status === "trial" ? "trialing" : "active" },
    };
  } else {
    // all_members: anyone holding access (sub, lifetime, or permission level)
    where.OR = [
      { permissionLevel: { gt: 0 } },
      { isLifetime: true },
      { subscriptions: { some: { status: { in: ["active", "trialing"] } } } },
    ];
  }

  if (segment.tier && segment.tier !== "any") {
    // Tier must NARROW the access (status) filter, not replace it. Derive the
    // subscription status from the chosen access, then AND the tier onto it.
    const tierSubStatus =
      status === "trial" ? "trialing" : status === "active_subs" ? "active" : null;
    where.subscriptions = {
      some: {
        status: tierSubStatus ? tierSubStatus : { in: ["active", "trialing"] },
        tier: { is: { slug: segment.tier } },
      },
    };
    // all_members built a broad OR (permission/lifetime/subs); once a tier is
    // chosen the segment means "members on that tier", so drop the OR.
    if (status !== "lifetime") delete where.OR;
  }

  return db.user.findMany({
    where,
    select: { id: true, email: true, displayName: true },
    take: MAX_RECIPIENTS + 1,
  });
}

export async function POST(req: NextRequest) {
  const session = await requireAdmin();
  if (!session) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const body = (await req.json().catch(() => ({}))) as SegmentBody;
  const segment = body.segment ?? {};
  const mode = body.mode ?? "count";

  const users = await segmentUserIds(segment);
  const capped = users.slice(0, MAX_RECIPIENTS);

  if (mode === "count") {
    return NextResponse.json({
      count: capped.length,
      truncated: users.length > MAX_RECIPIENTS,
    });
  }

  const subject = (body.subject ?? "").trim().slice(0, 120);
  const rawBody = (body.bodyHtml ?? "").trim().slice(0, 20_000);
  if (!subject || !rawBody) {
    return NextResponse.json({ error: "Subject and body are required" }, { status: 400 });
  }

  const wrap = (inner: string, unsubUrl: string) => `
    <div style="font-family:Inter,Arial,sans-serif;max-width:520px;margin:0 auto;color:#101317;line-height:1.6;font-size:14px">
      ${inner}
      <p style="margin:24px 0 0;font-size:12px;color:#9aa1ab">
        FiveM Coach by Quasar ·
        <a href="${unsubUrl}" style="color:#9aa1ab">Unsubscribe</a>
      </p>
    </div>`;

  if (mode === "test") {
    const to = (body.testEmail ?? "").trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(to)) {
      return NextResponse.json({ error: "Valid testEmail required" }, { status: 400 });
    }
    const result = await sendEmail(to, `[TEST] ${subject}`, wrap(rawBody, "#"));
    return NextResponse.json({ ok: result.success, test: true });
  }

  // mode === "send"
  const campaignKey = (body.campaignKey ?? "").trim().toLowerCase().replace(/[^a-z0-9-]/g, "-").slice(0, 60);
  if (!campaignKey) {
    return NextResponse.json(
      { error: "campaignKey required (used to prevent double-sends)" },
      { status: 400 },
    );
  }
  const template = `segment_${campaignKey}`;

  let sent = 0;
  let skipped = 0;
  for (const user of capped) {
    if (!user.email) continue;
    const already = await db.emailLog.findUnique({
      where: { userId_template: { userId: user.id, template } },
    });
    if (already) {
      skipped++;
      continue;
    }
    const unsub = await getUnsubscribeUrl(user.id);
    const greetName = user.displayName ? escapeHtml(user.displayName.split(" ")[0]) : "";
    const personalized = rawBody.replaceAll("{name}", greetName || "there");
    const result = await sendEmail(user.email, subject, wrap(personalized, unsub));
    if (result.success) {
      sent++;
      await db.emailLog.create({ data: { userId: user.id, template } }).catch(() => {});
    }
  }

  return NextResponse.json({
    ok: true,
    sent,
    skipped,
    total: capped.length,
    truncated: users.length > MAX_RECIPIENTS,
  });
}

