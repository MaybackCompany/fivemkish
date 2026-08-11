import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { checkRateLimit } from "@/lib/rate-limit";
import { sendEmail } from "@/lib/email";
import { verifyTurnstile } from "@/lib/turnstile";
import { serverCostReportEmail } from "@/lib/server-cost-email";
import {
  COST_ITEMS, SERVER_COST_MAGNET_SLUG,
} from "@/app/[locale]/(marketing)/fivem-server-cost/server-cost-data";
import { notifyOwner } from "@/lib/owner-alert";

// POST /api/server-cost/submit — "FiveM server cost" lead magnet.
//
// Mirrors /api/mistakes/submit: stores a lead with source "lead_magnet",
// records the day-0 LeadEmail so the standard nurture drip picks up, and sends
// a personalized cost breakdown email based on the selected pieces.

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const KNOWN_SOURCES = new Set([
  "direct", "discord_dm", "discord_welcome", "youtube", "twitter", "partner", "website",
]);
const MAX_ITEM_ID = COST_ITEMS.length;

interface SubmitPayload {
  email: string;
  items: number[];
  locale: string;
  source: string;
}

function validate(
  body: unknown,
): { valid: true; data: SubmitPayload } | { valid: false; error: string } {
  if (!body || typeof body !== "object") {
    return { valid: false, error: "Invalid request body." };
  }
  const { email, items, locale, source } = body as Record<string, unknown>;

  if (typeof email !== "string" || !EMAIL_RE.test(email.trim())) {
    return { valid: false, error: "Please provide a valid email address." };
  }
  if (!Array.isArray(items)) {
    return { valid: false, error: "Items must be an array." };
  }
  // Normalize to a unique, in-range (1..MAX_ITEM_ID), integer set.
  const cleaned = Array.from(
    new Set(
      items
        .filter((n): n is number => typeof n === "number" && Number.isInteger(n))
        .filter((n) => n >= 1 && n <= MAX_ITEM_ID),
    ),
  ).sort((a, b) => a - b);

  const localeStr = typeof locale === "string" && locale.trim() ? locale.trim().slice(0, 12) : "en";
  const sourceStr =
    typeof source === "string" && KNOWN_SOURCES.has(source) ? source : "direct";

  return {
    valid: true,
    data: { email: email.trim().toLowerCase(), items: cleaned, locale: localeStr, source: sourceStr },
  };
}

export async function POST(req: NextRequest) {
  const forwarded = req.headers.get("x-forwarded-for");
  const ip = forwarded?.split(",")[0]?.trim() ?? req.headers.get("x-real-ip") ?? "unknown";
  const rateCheck = checkRateLimit(`server-cost:${ip}`, 5, 60 * 60 * 1000);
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

  // Bot protection. Skipped automatically when TURNSTILE_SECRET_KEY is unset.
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

  const { email, items, locale, source } = validation.data;
  const meta = { items, itemCount: items.length, locale, utmSource: source };

  try {
    const existing = await db.lead.findFirst({ where: { email } });

    if (existing) {
      let prev: Record<string, unknown> = {};
      try { prev = JSON.parse(existing.metaJson); } catch { /* fresh */ }
      await db.lead.update({
        where: { id: existing.id },
        data: { metaJson: JSON.stringify({ ...prev, ...meta }).slice(0, 8000) },
      });
      try {
        const tmpl = serverCostReportEmail(items);
        await sendEmail(email, tmpl.subject, tmpl.html);
      } catch (emailErr) {
        console.error("[server-cost] Email send failed (existing lead):", emailErr);
      }
      return NextResponse.json({ success: true });
    }

    const lead = await db.lead.create({
      data: {
        email,
        source: "lead_magnet",
        leadMagnet: SERVER_COST_MAGNET_SLUG,
        metaJson: JSON.stringify(meta).slice(0, 8000),
      },
    });

    await db.leadEmail.create({
      data: { leadId: lead.id, template: "lead_magnet" },
    });

    try {
      const tmpl = serverCostReportEmail(items);
      await sendEmail(email, tmpl.subject, tmpl.html);
    } catch (emailErr) {
      console.error("[server-cost] Email send failed:", emailErr);
    }

    void notifyOwner({
      kind: "lead",
      source: "server_cost",
      intent: "low",
      title: "New lead: server-cost calculator",
      email,
      details: { Magnet: SERVER_COST_MAGNET_SLUG },
    });

    return NextResponse.json({ success: true }, { status: 201 });
  } catch (err) {
    console.error("[server-cost] Error:", err);
    return NextResponse.json(
      { error: "An unexpected error occurred. Please try again." },
      { status: 500 },
    );
  }
}

