import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { checkRateLimit } from "@/lib/rate-limit";
import { sendEmail } from "@/lib/email";
import { verifyTurnstile } from "@/lib/turnstile";
import { mistakesReportEmail } from "@/lib/mistakes-email";
import { MISTAKES_MAGNET_SLUG } from "@/app/[locale]/(marketing)/mistakes/mistakes-data";
import { notifyOwner } from "@/lib/owner-alert";

// POST /api/mistakes/submit — "7 Deadly FiveM Server Mistakes" lead magnet.
//
// Reuses the existing Lead + LeadEmail infrastructure: stores a lead with
// source "lead_magnet", records the day-0 LeadEmail so the standard nurture
// drip (day 1/3/5/7, src/lib/lead-nurture.ts) picks up automatically, and
// sends a PERSONALIZED report email immediately based on the flagged mistakes.

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const KNOWN_SOURCES = new Set([
  "direct", "discord_dm", "discord_welcome", "youtube", "twitter", "partner", "website",
]);

interface SubmitPayload {
  email: string;
  mistakes: number[];
  locale: string;
  source: string;
}

function validate(
  body: unknown,
): { valid: true; data: SubmitPayload } | { valid: false; error: string } {
  if (!body || typeof body !== "object") {
    return { valid: false, error: "Invalid request body." };
  }
  const { email, mistakes, locale, source } = body as Record<string, unknown>;

  if (typeof email !== "string" || !EMAIL_RE.test(email.trim())) {
    return { valid: false, error: "Please provide a valid email address." };
  }
  if (!Array.isArray(mistakes)) {
    return { valid: false, error: "Mistakes must be an array." };
  }
  // Normalize to a unique, in-range (1-7), integer set.
  const cleaned = Array.from(
    new Set(
      mistakes
        .filter((n): n is number => typeof n === "number" && Number.isInteger(n))
        .filter((n) => n >= 1 && n <= 7),
    ),
  ).sort((a, b) => a - b);

  const localeStr = typeof locale === "string" && locale.trim() ? locale.trim().slice(0, 12) : "en";
  const sourceStr =
    typeof source === "string" && KNOWN_SOURCES.has(source) ? source : "direct";

  return {
    valid: true,
    data: {
      email: email.trim().toLowerCase(),
      mistakes: cleaned,
      locale: localeStr,
      source: sourceStr,
    },
  };
}

export async function POST(req: NextRequest) {
  // Rate limit: 5 submissions per IP per hour (slightly higher than /api/leads
  // since the diagnostic invites a retry, but still spam-proof).
  const forwarded = req.headers.get("x-forwarded-for");
  const ip = forwarded?.split(",")[0]?.trim() ?? req.headers.get("x-real-ip") ?? "unknown";
  const rateCheck = checkRateLimit(`mistakes:${ip}`, 5, 60 * 60 * 1000);
  if (!rateCheck.allowed) {
    return NextResponse.json(
      { error: "Too many requests. Please try again later.", retryAfter: rateCheck.retryAfter },
      { status: 429 },
    );
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON." }, { status: 400 });
  }

  const validation = validate(body);
  if (!validation.valid) {
    return NextResponse.json({ error: validation.error }, { status: 400 });
  }

  // Bot protection. Skipped automatically when TURNSTILE_SECRET_KEY is unset
  // (see src/lib/turnstile.ts) so the form works before keys are provisioned.
  const raw = body as Record<string, unknown>;
  const token =
    typeof raw.turnstileToken === "string"
      ? raw.turnstileToken
      : typeof raw["cf-turnstile-response"] === "string"
        ? raw["cf-turnstile-response"]
        : undefined;
  if (!(await verifyTurnstile(token, ip))) {
    return NextResponse.json(
      { error: "Verification failed. Please complete the challenge and try again." },
      { status: 400 },
    );
  }

  const { email, mistakes, locale, source } = validation.data;
  const meta = { mistakes, mistakeCount: mistakes.length, locale, utmSource: source };

  try {
    const existing = await db.lead.findFirst({ where: { email } });

    if (existing) {
      // Don't multiply rows or re-trigger the drip on a retake, but keep the
      // newest diagnostic context on the lead.
      let prev: Record<string, unknown> = {};
      try { prev = JSON.parse(existing.metaJson); } catch { /* fresh */ }
      await db.lead.update({
        where: { id: existing.id },
        data: { metaJson: JSON.stringify({ ...prev, ...meta }).slice(0, 8000) },
      });
      // Still send the personalized report so a retake gets the updated result.
      try {
        const tmpl = mistakesReportEmail(mistakes);
        await sendEmail(email, tmpl.subject, tmpl.html);
      } catch (emailErr) {
        console.error("[mistakes] Email send failed (existing lead):", emailErr);
      }
      return NextResponse.json({ success: true });
    }

    const lead = await db.lead.create({
      data: {
        email,
        source: "lead_magnet",
        leadMagnet: MISTAKES_MAGNET_SLUG,
        metaJson: JSON.stringify(meta).slice(0, 8000),
      },
    });

    // Record the day-0 send so the nurture cron resumes at day 1 instead of
    // re-sending the generic lead_magnet email.
    await db.leadEmail.create({
      data: { leadId: lead.id, template: "lead_magnet" },
    });

    try {
      const tmpl = mistakesReportEmail(mistakes);
      await sendEmail(email, tmpl.subject, tmpl.html);
    } catch (emailErr) {
      console.error("[mistakes] Email send failed:", emailErr);
      // Lead is saved; don't fail the request.
    }

    void notifyOwner({
      kind: "lead",
      source: "mistakes",
      intent: "high",
      title: "New lead: 7 Deadly Mistakes diagnostic",
      email,
      details: { Magnet: MISTAKES_MAGNET_SLUG, "Flagged mistakes": mistakes.join(", ") },
    });

    return NextResponse.json({ success: true }, { status: 201 });
  } catch (err) {
    console.error("[mistakes] Error:", err);
    return NextResponse.json(
      { error: "An unexpected error occurred. Please try again." },
      { status: 500 },
    );
  }
}

