import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { checkRateLimit } from "@/lib/rate-limit";
import { sendEmail } from "@/lib/email";
import { verifyTurnstile } from "@/lib/turnstile";
import { mistakesReportEmail } from "@/lib/mistakes-email";
import { getLeadUnsubscribeUrl } from "@/lib/lead-unsubscribe";
import { MISTAKES_MAGNET_SLUG } from "@/app/[locale]/(marketing)/mistakes/mistakes-data";
import { notifyOwner } from "@/lib/owner-alert";
import { checkAuthRateLimit, authRateLimitKey } from "@/lib/auth-rate-limit";
import { enterpriseRateLimitKey } from "@/lib/enterprise/request-context";
import { requestHasAnalyticsConsent } from "@/lib/consent";

// POST /api/mistakes/submit — "7 Deadly FiveM Server Mistakes" lead magnet.
//
// Stores the requested report as a lead. Marketing nurture is separate and
// starts only after explicit opt-in.

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const KNOWN_SOURCES = new Set([
  "direct", "discord_dm", "discord_welcome", "youtube", "twitter", "partner", "website",
]);

interface SubmitPayload {
  email: string;
  mistakes: number[];
  locale: string;
  source: string;
  marketingConsent: boolean;
}

function validate(
  body: unknown,
): { valid: true; data: SubmitPayload } | { valid: false; error: string } {
  if (!body || typeof body !== "object") {
    return { valid: false, error: "Invalid request body." };
  }
  const { email, mistakes, locale, source, marketingConsent } = body as Record<string, unknown>;

  if (typeof email !== "string" || !EMAIL_RE.test(email.trim())) {
    return { valid: false, error: "Please provide a valid email address." };
  }
  if (!Array.isArray(mistakes)) {
    return { valid: false, error: "Mistakes must be an array." };
  }
  if (marketingConsent !== undefined && typeof marketingConsent !== "boolean") {
    return { valid: false, error: "Marketing consent must be a boolean." };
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
      marketingConsent: marketingConsent === true,
    },
  };
}

export async function POST(req: NextRequest) {
  let sharedRate: Awaited<ReturnType<typeof checkAuthRateLimit>>;
  try {
    sharedRate = await checkAuthRateLimit(
      "public_lead_submit",
      enterpriseRateLimitKey(req),
    );
  } catch {
    sharedRate = { allowed: false, unavailable: true, retryAfter: 60 };
  }
  if (!sharedRate.allowed) {
    return NextResponse.json(
      { error: sharedRate.unavailable ? "Submission protection is temporarily unavailable." : "Too many requests. Please try again later." },
      { status: sharedRate.unavailable ? 503 : 429, headers: { "Retry-After": String(sharedRate.retryAfter ?? 60) } },
    );
  }

  // Rate limit: 5 submissions per IP per hour (slightly higher than /api/leads
  // since the diagnostic invites a retry, but still spam-proof).
  const ip = authRateLimitKey(req);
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

  const { email, mistakes, locale, source, marketingConsent } = validation.data;
  const meta = {
    mistakes,
    mistakeCount: mistakes.length,
    locale,
    marketingConsent,
    ...(requestHasAnalyticsConsent(req) ? { utmSource: source } : {}),
  };

  try {
    const existing = await db.lead.findFirst({ where: { email } });

    if (existing) {
      // Don't multiply rows or re-trigger the drip on a retake, but keep the
      // newest diagnostic context on the lead.
      let prev: Record<string, unknown> = {};
      try { prev = JSON.parse(existing.metaJson); } catch { /* fresh */ }
      const storedConsent = prev.marketingConsent === true || marketingConsent;
      await db.lead.update({
        where: { id: existing.id },
        data: {
          metaJson: JSON.stringify({ ...prev, ...meta, marketingConsent: storedConsent }).slice(0, 8000),
          ...(marketingConsent ? { unsubscribedAt: null } : {}),
        },
      });
      // Still send the personalized report so a retake gets the updated result.
      try {
        const tmpl = mistakesReportEmail(
          mistakes,
          getLeadUnsubscribeUrl(existing.unsubscribeToken),
        );
        const delivery = await sendEmail(email, tmpl.subject, tmpl.html);
        if (!delivery.success) throw new Error(delivery.error ?? "Email delivery failed");
      } catch (emailErr) {
        console.error("[mistakes] Email send failed (existing lead):", emailErr);
        return NextResponse.json(
          { error: "Your request was saved, but we couldn't send the email. Please try again." },
          { status: 502 },
        );
      }
      return NextResponse.json({ success: true });
    }

    const lead = await db.lead.create({
      data: {
        email,
        source: "lead_magnet",
        leadMagnet: MISTAKES_MAGNET_SLUG,
        metaJson: JSON.stringify(meta).slice(0, 8000),
        unsubscribedAt: marketingConsent ? null : new Date(),
      },
    });

    if (marketingConsent) {
      // The requested report is the day-zero delivery for an opted-in lead.
      await db.leadEmail.create({
        data: { leadId: lead.id, template: "lead_magnet" },
      });
    }

    try {
      const tmpl = mistakesReportEmail(
        mistakes,
        getLeadUnsubscribeUrl(lead.unsubscribeToken),
      );
      const delivery = await sendEmail(email, tmpl.subject, tmpl.html);
      if (!delivery.success) throw new Error(delivery.error ?? "Email delivery failed");
    } catch (emailErr) {
      console.error("[mistakes] Email send failed:", emailErr);
      return NextResponse.json(
        { error: "Your request was saved, but we couldn't send the email. Please try again." },
        { status: 502 },
      );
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
