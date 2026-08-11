import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { checkRateLimit } from "@/lib/rate-limit";
import { sendEmail } from "@/lib/email";
import { notifyOwner } from "@/lib/owner-alert";
import {
  getLeadEmailTemplate,
  checkupResultEmail,
  intakeRoadmapEmail,
  type CheckupTier,
  type IntakeRoadmapEmailStep,
} from "@/lib/lead-emails";

// ─── Validation ──────────────────────────────────────────────

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const ARTICLE_SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

const VALID_SOURCES = new Set([
  "exit_intent", "time_popup", "footer_form", "quiz", "audit",
  "blog_newsletter", "lead_magnet", "intake",
  "contact_form", "audit_request", "server_checkup", "checkout_lead",
]);
// Sources where repeat submissions carry NEW information (a message, a
// different server) and must always be stored. Magnet-style sources stay
// deduped so refresh-spam doesn't multiply rows.
const ALWAYS_STORE_SOURCES = new Set(["footer_form", "contact_form", "audit_request", "server_checkup"]);
// Sources that must NEVER trigger the lead-magnet email drip (inbox messages
// and buyers already in checkout).
const NO_DRIP_SOURCES = new Set([...ALWAYS_STORE_SOURCES, "checkout_lead"]);
const VALID_TIERS = new Set<CheckupTier>(["pro", "elite", "enterprise"]);

interface LeadPayload {
  email: string;
  name?: string;
  phone?: string;
  message?: string;
  discordUsername?: string;
  source: string;
  leadMagnet?: string;
  articleSlug?: string;
  meta?: Record<string, unknown>;
  quizTier?: CheckupTier;
  quizScore?: number;
}

function validatePayload(
  body: unknown,
): { valid: true; data: LeadPayload } | { valid: false; error: string } {
  if (!body || typeof body !== "object") {
    return { valid: false, error: "Invalid request body." };
  }

  const { email, name, phone, message, discordUsername, source, leadMagnet, articleSlug, meta, quizTier, quizScore } =
    body as Record<string, unknown>;

  if (typeof email !== "string" || !EMAIL_RE.test(email.trim())) {
    return { valid: false, error: "Please provide a valid email address." };
  }

  if (name !== undefined && typeof name !== "string") {
    return { valid: false, error: "Name must be a string." };
  }
  if (phone !== undefined && typeof phone !== "string") {
    return { valid: false, error: "Phone must be a string." };
  }
  if (message !== undefined && typeof message !== "string") {
    return { valid: false, error: "Message must be a string." };
  }
  if (meta !== undefined && (typeof meta !== "object" || meta === null || Array.isArray(meta))) {
    return { valid: false, error: "Meta must be an object." };
  }

  if (discordUsername !== undefined && typeof discordUsername !== "string") {
    return { valid: false, error: "Discord username must be a string." };
  }

  if (typeof source !== "string" || !VALID_SOURCES.has(source)) {
    return { valid: false, error: "Invalid lead source." };
  }

  if (leadMagnet !== undefined && typeof leadMagnet !== "string") {
    return { valid: false, error: "Lead magnet must be a string." };
  }

  if (
    articleSlug !== undefined &&
    (typeof articleSlug !== "string" || articleSlug.length > 120 || !ARTICLE_SLUG_RE.test(articleSlug))
  ) {
    return { valid: false, error: "Invalid article slug." };
  }

  if (quizTier !== undefined && (typeof quizTier !== "string" || !VALID_TIERS.has(quizTier as CheckupTier))) {
    return { valid: false, error: "Invalid plan tier." };
  }

  if (quizScore !== undefined && (typeof quizScore !== "number" || !Number.isFinite(quizScore))) {
    return { valid: false, error: "Invalid score." };
  }

  return {
    valid: true,
    data: {
      email: email.trim().toLowerCase(),
      name: typeof name === "string" && name.trim() ? name.trim().slice(0, 120) : undefined,
      phone: typeof phone === "string" && phone.trim() ? phone.trim().slice(0, 40) : undefined,
      message:
        typeof message === "string" && message.trim() ? message.trim().slice(0, 4000) : undefined,
      discordUsername:
        typeof discordUsername === "string" && discordUsername.trim()
          ? discordUsername.trim()
          : undefined,
      source,
      leadMagnet:
        typeof leadMagnet === "string" && leadMagnet.trim()
          ? leadMagnet.trim().slice(0, 191) // Lead.leadMagnet is VARCHAR(191); >191 throws P2000
          : undefined,
      articleSlug: typeof articleSlug === "string" ? articleSlug : undefined,
      meta: meta as Record<string, unknown> | undefined,
      quizTier: typeof quizTier === "string" ? (quizTier as CheckupTier) : undefined,
      quizScore:
        typeof quizScore === "number" ? Math.max(0, Math.min(100, Math.round(quizScore))) : undefined,
    },
  };
}

// Fire-and-forget CRM webhook from Blog OS settings; never blocks capture.
async function fireLeadWebhook(payload: Record<string, unknown>): Promise<void> {
  try {
    const settings = await db.blogSettings.findUnique({ where: { id: "default" } });
    const url = settings?.webhookUrl?.trim();
    if (!url || !/^https:\/\//.test(url)) return;
    await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ type: "lead.created", ...payload }),
      signal: AbortSignal.timeout(4000),
    });
  } catch {
    // Webhook failures are the integrator's problem to observe, not the buyer's.
  }
}

// Resolve the day-0 email for a full-intake (quiz) lead: the actual
// personalized roadmap, pulled server-side by intakeId so we honor the gate's
// "we email you a copy" promise. Falls back to the generic lead-magnet email if
// the roadmap can't be found (e.g. meta missing the id, or a generation race).
async function resolveIntakeRoadmapEmail(
  meta: Record<string, unknown> | undefined,
): Promise<{ subject: string; html: string }> {
  const intakeId = meta && typeof meta.intakeId === "string" ? meta.intakeId : null;
  if (intakeId) {
    const roadmap = await db.personalizedRoadmap.findUnique({ where: { intakeId } });
    if (roadmap) {
      let steps: IntakeRoadmapEmailStep[] = [];
      let warnings: string[] = [];
      try { steps = JSON.parse(roadmap.stepsJson); } catch { /* empty */ }
      try { warnings = JSON.parse(roadmap.warningsJson); } catch { /* empty */ }
      return intakeRoadmapEmail({
        title: roadmap.title,
        summary: roadmap.summary,
        steps,
        warnings,
      });
    }
  }
  return getLeadEmailTemplate("lead_magnet");
}

// ─── POST /api/leads ─────────────────────────────────────────

export async function POST(req: NextRequest) {
  // Rate limit: 3 submissions per IP per hour
  const forwarded = req.headers.get("x-forwarded-for");
  const ip = forwarded?.split(",")[0]?.trim() ?? req.headers.get("x-real-ip") ?? "unknown";
  const rateLimitKey = `lead:${ip}`;

  const rateCheck = checkRateLimit(rateLimitKey, 3, 60 * 60 * 1000);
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

  const validation = validatePayload(body);
  if (!validation.valid) {
    return NextResponse.json({ error: validation.error }, { status: 400 });
  }

  const { email, name, phone, message, discordUsername, source, leadMagnet, articleSlug, meta, quizTier, quizScore } =
    validation.data;
  const isCheckup = source === "quiz" && !!quizTier;
  const emailTemplateName = isCheckup ? "checkup_result" : "lead_magnet";
  // Inbox-style sources (contact, audit, checkup) store every submission and
  // never trigger the lead-magnet email drip.
  const isInboxSource = ALWAYS_STORE_SOURCES.has(source);
  const skipDrip = NO_DRIP_SOURCES.has(source);

  // T1.10: quizTier/quizScore arrive top-level from the Checkup and were used
  // to pick an email template and fill an owner DM, then dropped — Lead has no
  // column for them, so nothing about a Checkup lead's tier or readiness score
  // survived the request. That made "which score bands actually buy" a question
  // with no answer in the database.
  //
  // Folded into metaJson (already the capture-context bag, and already how the
  // deep quiz sends the same two fields) rather than adding columns, so this
  // stays a pure write-path change with no migration. Normalized here so the
  // stored score matches the clamped value the email and DM used.
  const quizMeta: Record<string, unknown> = {
    ...(meta ?? {}),
    ...(quizTier !== undefined ? { quizTier } : {}),
    ...(quizScore !== undefined
      ? { quizScore: Math.max(0, Math.min(100, Math.round(quizScore))) }
      : {}),
  };
  const hasQuizMeta = Object.keys(quizMeta).length > 0;

  try {
    // Check for existing lead with this email
    const existingLead = await db.lead.findFirst({
      where: { email },
    });

    if (existingLead && !isInboxSource) {
      // No duplicate row and no repeat email drip, but never throw away new
      // information: merge fresh context onto the existing lead.
      const merged: Record<string, unknown> = {};
      if (name && !existingLead.name) merged.name = name;
      if (phone && !existingLead.phone) merged.phone = phone;
      if (message) merged.message = message;
      if (hasQuizMeta) {
        let prev: Record<string, unknown> = {};
        try { prev = JSON.parse(existingLead.metaJson); } catch { /* fresh */ }
        merged.metaJson = JSON.stringify({ ...prev, ...quizMeta }).slice(0, 8000);
      }
      if (Object.keys(merged).length > 0) {
        await db.lead.update({ where: { id: existingLead.id }, data: merged });
      }
      return NextResponse.json({ success: true, message: "Lead captured." });
    }

    // Create lead record
    const lead = await db.lead.create({
      data: {
        email,
        name,
        phone,
        message,
        discordUsername,
        source,
        leadMagnet: leadMagnet ?? (isInboxSource ? "" : "server-launch-blueprint"),
        articleSlug,
        metaJson: hasQuizMeta ? JSON.stringify(quizMeta).slice(0, 8000) : "{}",
      },
    });

    if (!skipDrip) {
      // Create initial LeadEmail record for the delivery
      await db.leadEmail.create({
        data: {
          leadId: lead.id,
          template: emailTemplateName,
        },
      });

      // Send the right first email: branded Checkup result for Checkup leads
      // (source "quiz" WITH a quizTier), the personalized roadmap for the deep
      // intake (leadMagnet "full-intake"), otherwise the standard lead-magnet.
      // The LeadEmail record above stays "lead_magnet" so the nurture drip's
      // day-0 dedup is unaffected; only the email body differs.
      try {
        let tmpl: { subject: string; html: string };
        if (source === "quiz" && quizTier) {
          tmpl = checkupResultEmail({ tier: quizTier, score: quizScore ?? 0 });
        } else if (source === "intake") {
          tmpl = await resolveIntakeRoadmapEmail(meta);
        } else {
          tmpl = getLeadEmailTemplate("lead_magnet");
        }
        await sendEmail(email, tmpl.subject, tmpl.html);
      } catch (emailErr) {
        console.error("[leads] Email send failed:", emailErr);
        // Don't fail the request — lead is already saved
      }
    }

    void fireLeadWebhook({ email, name, source, articleSlug, createdAt: new Date().toISOString() });

    // Notify owner: high-intent leads DM via Astra, low-intent -> leads channel
    // (intent classified by source inside owner-alert.ts).
    void notifyOwner({
      kind: "lead",
      source,
      title: `New lead: ${leadMagnet || source}`,
      email,
      name,
      discordUsername,
      details: {
        Magnet: leadMagnet,
        Article: articleSlug,
        Tier: quizTier,
        Score: quizScore,
        Message: message,
      },
    });

    return NextResponse.json({ success: true, message: "Lead captured." }, { status: 201 });
  } catch (err) {
    console.error("[leads] Error creating lead:", err);
    return NextResponse.json(
      { error: "An unexpected error occurred. Please try again." },
      { status: 500 },
    );
  }
}

