import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { checkAuthRateLimit } from "@/lib/auth-rate-limit";
import { enterpriseRateLimitKey } from "@/lib/enterprise/request-context";
import { sendEmail } from "@/lib/email";
import { notifyOwner } from "@/lib/owner-alert";
import {
  getLeadEmailTemplate,
  checkupResultEmail,
  intakeRoadmapEmail,
  type CheckupTier,
  type IntakeRoadmapEmailStep,
} from "@/lib/lead-emails";
import { getLeadUnsubscribeUrl } from "@/lib/lead-unsubscribe";
import { submitContactLead, type PublicInquirySource } from "@/lib/contact/service";
import { requestHasAnalyticsConsent } from "@/lib/consent";
import { LOCALES, type Locale } from "@/i18n/config";
import {
  parseCheckupAnswers,
  resolveCheckupResult,
  type CheckupAnswers,
  type CheckupResult,
} from "@/lib/checkup-result";
import { localizedPath } from "@/lib/member-navigation";
import { PUBLIC_PLAN_PAGES } from "@/lib/offer-pages";
import { withPostgresAdvisoryTransactionLock } from "@/lib/postgres-advisory-lock";

// ─── Validation ──────────────────────────────────────────────

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const ARTICLE_SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const MAX_LEAD_BODY_BYTES = 32 * 1024;

class LeadRequestError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

async function readLeadJson(request: Request): Promise<unknown> {
  const contentType = request.headers.get("content-type")?.toLowerCase() ?? "";
  if (!contentType.startsWith("application/json")) {
    throw new LeadRequestError(415, "Content-Type must be application/json.");
  }

  const contentLength = request.headers.get("content-length");
  if (contentLength) {
    const parsedLength = Number(contentLength);
    if (Number.isFinite(parsedLength) && parsedLength > MAX_LEAD_BODY_BYTES) {
      throw new LeadRequestError(413, "Request body is too large.");
    }
  }

  if (!request.body) throw new LeadRequestError(400, "Invalid JSON.");
  const reader = request.body.getReader();
  const decoder = new TextDecoder();
  let total = 0;
  let text = "";

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > MAX_LEAD_BODY_BYTES) {
      await reader.cancel().catch(() => undefined);
      throw new LeadRequestError(413, "Request body is too large.");
    }
    text += decoder.decode(value, { stream: true });
  }
  text += decoder.decode();

  if (!text) throw new LeadRequestError(400, "Invalid JSON.");
  try {
    return JSON.parse(text) as unknown;
  } catch {
    throw new LeadRequestError(400, "Invalid JSON.");
  }
}

const VALID_SOURCES = new Set([
  "exit_intent", "time_popup", "footer_form", "quiz", "audit",
  "blog_newsletter", "lead_magnet", "intake",
  "contact_form", "audit_request", "server_checkup", "checkout_lead",
  "partner_inquiry", "talent_inquiry",
]);
// Sources where repeat submissions carry NEW information (a message, a
// different server) and must always be stored. Magnet-style sources stay
// deduped so refresh-spam doesn't multiply rows.
const ALWAYS_STORE_SOURCES = new Set(["footer_form", "contact_form", "audit_request", "server_checkup", "partner_inquiry", "talent_inquiry"]);
// Sources that must NEVER trigger the lead-magnet email drip (inbox messages
// and buyers already in checkout).
const NO_DRIP_SOURCES = new Set([...ALWAYS_STORE_SOURCES, "checkout_lead"]);
const VALID_TIERS = new Set<CheckupTier>(["pro", "elite", "enterprise"]);
const VALID_LOCALES = new Set<string>(LOCALES);

async function loadCheckupCopy(locale: Locale) {
  if (locale === "es") return (await import("@/messages/es.json")).default.checkup;
  if (locale === "fr") return (await import("@/messages/fr.json")).default.checkup;
  if (locale === "de") return (await import("@/messages/de.json")).default.checkup;
  if (locale === "pt-BR") return (await import("@/messages/pt-BR.json")).default.checkup;
  return (await import("@/messages/en.json")).default.checkup;
}

function checkupCopyValue(copy: unknown, path: string): string {
  let value = copy;
  for (const part of path.split(".")) {
    if (!value || typeof value !== "object" || Array.isArray(value)) return "";
    value = (value as Record<string, unknown>)[part];
  }
  return typeof value === "string" ? value : "";
}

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
  marketingConsent?: boolean;
  locale?: Locale;
  checkupAnswers?: CheckupAnswers;
  quizTier?: CheckupTier;
  quizScore?: number;
}

const PUBLIC_INQUIRY_SOURCES = new Set<PublicInquirySource>([
  "contact_form",
  "partner_inquiry",
  "talent_inquiry",
]);

function isContactSubmission(body: unknown): body is Record<string, unknown> {
  return (
    !!body &&
    typeof body === "object" &&
    !Array.isArray(body) &&
    PUBLIC_INQUIRY_SOURCES.has(
      (body as Record<string, unknown>).source as PublicInquirySource,
    )
  );
}

function isOptionalAttributionKey(key: string): boolean {
  const normalized = key.replace(/[-_\s]/g, "").toLowerCase();
  return (
    normalized === "source" ||
    normalized === "referrer" ||
    normalized === "currentpath" ||
    normalized === "acquisitionsource" ||
    normalized === "landingpage" ||
    normalized === "landingpath" ||
    normalized.startsWith("firsttouch") ||
    normalized.startsWith("utm")
  );
}

function withoutOptionalAttribution(
  body: Record<string, unknown>,
): Record<string, unknown> {
  const rawMeta = body.meta;
  if (!rawMeta || typeof rawMeta !== "object" || Array.isArray(rawMeta)) {
    return body;
  }

  const meta = Object.fromEntries(
    Object.entries(rawMeta).filter(([key]) => !isOptionalAttributionKey(key)),
  );
  return { ...body, meta };
}

function validatePayload(
  body: unknown,
): { valid: true; data: LeadPayload } | { valid: false; error: string } {
  if (!body || typeof body !== "object") {
    return { valid: false, error: "Invalid request body." };
  }

  const { email, name, phone, message, discordUsername, source, leadMagnet, articleSlug, meta, marketingConsent, locale, checkupAnswers, quizTier, quizScore } =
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

  if (marketingConsent !== undefined && typeof marketingConsent !== "boolean") {
    return { valid: false, error: "Marketing consent must be a boolean." };
  }

  if (locale !== undefined && (typeof locale !== "string" || !VALID_LOCALES.has(locale))) {
    return { valid: false, error: "Invalid locale." };
  }

  const parsedCheckupAnswers = checkupAnswers === undefined
    ? undefined
    : parseCheckupAnswers(checkupAnswers);
  if (checkupAnswers !== undefined && !parsedCheckupAnswers) {
    return { valid: false, error: "Invalid checkup answers." };
  }
  if (source === "quiz" && leadMagnet === "server-checkup" && !parsedCheckupAnswers) {
    return { valid: false, error: "Complete checkup answers are required." };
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
      marketingConsent:
        typeof marketingConsent === "boolean" ? marketingConsent : undefined,
      locale: typeof locale === "string" ? (locale as Locale) : undefined,
      checkupAnswers: parsedCheckupAnswers ?? undefined,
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
  unsubscribeUrl: string,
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
        unsubscribeUrl,
      });
    }
  }
  return getLeadEmailTemplate("lead_magnet", undefined, unsubscribeUrl);
}

async function deliverLeadEmail(args: {
  leadId: string;
  email: string;
  source: string;
  template: string;
  locale?: Locale;
  checkupResult?: CheckupResult;
  quizTier?: CheckupTier;
  quizScore?: number;
  meta?: Record<string, unknown>;
  unsubscribeToken: string;
}): Promise<boolean> {
  const unsubscribeUrl = getLeadUnsubscribeUrl(args.unsubscribeToken);
  let message: { subject: string; html: string };
  if (args.source === "quiz" && args.checkupResult) {
    const locale = args.locale ?? "en";
    const copy = await loadCheckupCopy(locale);
    const copyAt = (path: string) => checkupCopyValue(copy, path);
    const route = args.checkupResult.route;
    const plan = route === "compare" ? null : PUBLIC_PLAN_PAGES[route];
    message = checkupResultEmail({
      subject: copyAt("email.subject"),
      heading: copyAt("email.heading"),
      routeName: plan?.publicName ?? copyAt("results.routes.compare.name"),
      description: copyAt(`results.routes.${route}.description`),
      reasons: args.checkupResult.reasonKeys.map((reason) => copyAt(`results.reasons.${reason}`)),
      why: copyAt("results.why"),
      cta: copyAt(`results.routes.${route}.cta`),
      destination: localizedPath(locale, args.checkupResult.destination),
      boundary: copyAt("results.boundary"),
      unsubscribeUrl,
    });
  } else if (args.source === "quiz" && args.quizTier) {
    message = getLeadEmailTemplate("lead_magnet", undefined, unsubscribeUrl);
  } else if (args.source === "intake") {
    message = await resolveIntakeRoadmapEmail(args.meta, unsubscribeUrl);
  } else {
    message = getLeadEmailTemplate("lead_magnet", undefined, unsubscribeUrl);
  }

  return withPostgresAdvisoryTransactionLock(
    `lead-email:${args.leadId}:${args.template}`,
    async () => {
      const delivered = await db.leadEmail.findUnique({
        where: {
          leadId_template: {
            leadId: args.leadId,
            template: args.template,
          },
        },
        select: { id: true },
      });
      if (delivered) return true;

      // Claim before transport so concurrent requests cannot both send. A
      // provider failure releases the claim, preserving retry behavior.
      await db.leadEmail.create({
        data: {
          leadId: args.leadId,
          template: args.template,
        },
      });

      const result = await sendEmail(args.email, message.subject, message.html);
      if (result.success) return true;

      await db.leadEmail.deleteMany({
        where: {
          leadId: args.leadId,
          template: args.template,
        },
      });
      console.warn(
        `[leads] Email delivery failed for lead ${args.leadId}: ${result.error ?? "unknown error"}`,
      );
      return false;
    },
  );
}

// ─── POST /api/leads ─────────────────────────────────────────

export async function POST(req: NextRequest) {
  // Durable, shared boundary: 3 submissions per client per hour. Production
  // fails closed when Redis is unavailable so multi-instance deploys cannot
  // silently lose abuse protection.
  let rateCheck: Awaited<ReturnType<typeof checkAuthRateLimit>>;
  try {
    rateCheck = await checkAuthRateLimit(
      "public_lead_submit",
      enterpriseRateLimitKey(req),
    );
  } catch {
    rateCheck = { allowed: false, unavailable: true, retryAfter: 60 };
  }
  if (!rateCheck.allowed) {
    return NextResponse.json(
      {
        error: rateCheck.unavailable
          ? "Submission protection is temporarily unavailable."
          : "Too many requests. Please try again later.",
        retryAfter: rateCheck.retryAfter,
      },
      {
        status: rateCheck.unavailable ? 503 : 429,
        headers: {
          "Retry-After": String(
            Math.max(1, Math.min(86_400, Math.ceil(rateCheck.retryAfter ?? 60))),
          ),
        },
      },
    );
  }

  let body: unknown;
  try {
    body = await readLeadJson(req);
  } catch (error) {
    if (error instanceof LeadRequestError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    return NextResponse.json({ error: "Invalid JSON." }, { status: 400 });
  }

  if (
    !requestHasAnalyticsConsent(req) &&
    body &&
    typeof body === "object" &&
    !Array.isArray(body)
  ) {
    body = withoutOptionalAttribution(body as Record<string, unknown>);
  }

  if (isContactSubmission(body)) {
    try {
      const result = await submitContactLead(body);
      if (!result.ok) {
        return NextResponse.json({ error: result.error }, { status: 400 });
      }

      if (!result.spam) {
        void fireLeadWebhook({
          email: result.contact.email,
          name: result.contact.name,
          source: result.contact.source,
          articleSlug: result.contact.articleSlug,
          createdAt: new Date().toISOString(),
        });
      }

      return NextResponse.json(
        { success: true, message: "Lead captured." },
        { status: 201 },
      );
    } catch {
      console.error("[leads] Contact pipeline failed safely");
      return NextResponse.json(
        { error: "An unexpected error occurred. Please try again." },
        { status: 500 },
      );
    }
  }

  const validation = validatePayload(body);
  if (!validation.valid) {
    return NextResponse.json({ error: validation.error }, { status: 400 });
  }

  const { email, name, phone, message, discordUsername, source, leadMagnet, articleSlug, meta, marketingConsent, locale, checkupAnswers, quizTier, quizScore } =
    validation.data;
  const checkupResult = checkupAnswers ? resolveCheckupResult(checkupAnswers) : undefined;
  const isCheckup = source === "quiz" && !!checkupResult;
  const emailTemplateName = isCheckup && checkupAnswers
    ? `checkup_result:${checkupAnswers.role}:${checkupAnswers.stage}:${checkupAnswers.framework}:${checkupAnswers.blocker}:${checkupAnswers.support}:${checkupAnswers.goal}`
    : "lead_magnet";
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
  const captureMeta: Record<string, unknown> = {
    ...(meta ?? {}),
    marketingConsent: marketingConsent === true,
    ...(checkupAnswers ? { checkupAnswers } : {}),
    ...(checkupResult
      ? {
          checkupRoute: checkupResult.route,
          selectedAudiencePath: checkupResult.audiencePath,
        }
      : {}),
    ...(quizTier !== undefined ? { quizTier } : {}),
    ...(quizScore !== undefined
      ? { quizScore: Math.max(0, Math.min(100, Math.round(quizScore))) }
      : {}),
  };
  const hasCaptureMeta = Object.keys(captureMeta).length > 0;

  try {
    // Check for existing lead with this email
    const existingLead = await db.lead.findFirst({
      where: { email },
    });

    if (existingLead && !isInboxSource) {
      // Keep one CRM row, but preserve the latest conversion attribution and
      // actually redeliver the requested email. Returning success without a
      // send left returning visitors waiting for an asset that never arrived.
      const merged: Record<string, unknown> = {};
      if (name && !existingLead.name) merged.name = name;
      if (phone && !existingLead.phone) merged.phone = phone;
      if (message) merged.message = message;
      if (leadMagnet) merged.leadMagnet = leadMagnet;
      if (articleSlug) merged.articleSlug = articleSlug;
      if (hasCaptureMeta) {
        let prev: Record<string, unknown> = {};
        try { prev = JSON.parse(existingLead.metaJson); } catch { /* fresh */ }
        merged.metaJson = JSON.stringify({
          ...prev,
          ...captureMeta,
          marketingConsent:
            prev.marketingConsent === true || marketingConsent === true,
        }).slice(0, 8000);
      }
      if (marketingConsent === true) merged.unsubscribedAt = null;
      if (Object.keys(merged).length > 0) {
        await db.lead.update({ where: { id: existingLead.id }, data: merged });
      }

      if (
        !skipDrip &&
        !(await deliverLeadEmail({
          leadId: existingLead.id,
          email,
          source,
          template: emailTemplateName,
          locale,
          checkupResult,
          quizTier,
          quizScore,
          meta,
          unsubscribeToken: existingLead.unsubscribeToken,
        }))
      ) {
        return NextResponse.json(
          {
            error:
              "Your request was saved, but we couldn't send the email. Please try again.",
          },
          { status: 502 },
        );
      }

      return NextResponse.json({
        success: true,
        message: skipDrip ? "Lead captured." : "Email sent.",
      });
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
        metaJson: hasCaptureMeta ? JSON.stringify(captureMeta).slice(0, 8000) : "{}",
        unsubscribedAt: marketingConsent === true ? null : new Date(),
      },
    });

    if (
      !skipDrip &&
      !(await deliverLeadEmail({
        leadId: lead.id,
        email,
        source,
        template: emailTemplateName,
        locale,
        checkupResult,
        quizTier,
        quizScore,
        meta,
        unsubscribeToken: lead.unsubscribeToken,
      }))
    ) {
      return NextResponse.json(
        {
          error:
            "Your request was saved, but we couldn't send the email. Please try again.",
        },
        { status: 502 },
      );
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
        Route: checkupResult?.route ?? quizTier,
        Audience: checkupResult?.audiencePath,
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
