import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { checkAuthRateLimit } from "@/lib/auth-rate-limit";
import { enterpriseRateLimitKey } from "@/lib/enterprise/request-context";

// Receives a custom-build configuration from the private /build page. Stores it
// as a Lead (so it is never lost) and best-effort relays it to the ops Discord.
// No charge — the team confirms the price and sends a Stripe payment link.

interface BuildRequestItem {
  id: string;
  label: string;
  qty: number;
  each: number;
  kind: "from" | "fixed" | "month" | "hour";
}

interface BuildRequestBody {
  email?: string;
  contact?: string;
  message?: string;
  onceMin?: number;
  monthly?: number;
  items?: BuildRequestItem[];
  /** Honeypot. Rendered invisible on /build; any value = bot, drop silently. */
  company?: string;
}

const EMAIL_RE = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

function lineFor(i: BuildRequestItem): string {
  const amount =
    i.kind === "month"
      ? `€${i.each}/mo`
      : `${i.kind === "from" ? "from " : ""}€${i.each * (i.qty || 1)}`;
  return `${i.label}${i.qty > 1 ? ` x${i.qty}` : ""} (${amount})`;
}

export async function POST(req: NextRequest) {
  let sharedRate: Awaited<ReturnType<typeof checkAuthRateLimit>>;
  try {
    sharedRate = await checkAuthRateLimit(
      "public_build_request",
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

  let body: BuildRequestBody;
  try {
    body = (await req.json()) as BuildRequestBody;
  } catch {
    return NextResponse.json({ error: "bad_json" }, { status: 400 });
  }

  // /build is public since 2026-07-10 (DECISIONS "Services + add-ons"): the old
  // BUILD_CONFIG_KEY gate is gone. Honeypot instead: the page renders an
  // invisible "company" field, so a filled value means a bot. Respond ok so the
  // bot moves on, store nothing. Same public-exposure class as /api/leads.
  if (typeof body.company === "string" && body.company.trim() !== "") {
    return NextResponse.json({ ok: true });
  }

  const email = typeof body.email === "string" ? body.email.trim() : "";
  if (!EMAIL_RE.test(email)) {
    return NextResponse.json({ error: "invalid_email" }, { status: 400 });
  }

  const items = Array.isArray(body.items) ? body.items.slice(0, 30) : [];
  if (items.length === 0) {
    return NextResponse.json({ error: "empty" }, { status: 400 });
  }

  const contact = typeof body.contact === "string" ? body.contact.trim().slice(0, 100) : "";
  const message = typeof body.message === "string" ? body.message.trim().slice(0, 2000) : "";
  const onceMin = Number(body.onceMin) || 0;
  const monthly = Number(body.monthly) || 0;

  try {
    await db.lead.create({
      data: {
        email: email.slice(0, 200),
        discordUsername: contact || null,
        message: message || null,
        source: "build_configurator",
        leadMagnet: "custom_build",
        metaJson: JSON.stringify({ items, onceMin, monthly }).slice(0, 6000),
      },
    });
  } catch (err) {
    // Don't lose the request over a DB hiccup — still try the relay below.
    console.error("[build-request] lead create failed:", err);
  }

  const url = process.env.DISCORD_OPS_WEBHOOK_URL;
  if (url) {
    const content = [
      "**New custom build request**",
      `Email: ${email}`,
      `Contact: ${contact || "-"}`,
      `Estimate: from €${onceMin}${monthly ? ` + €${monthly}/mo` : ""}`,
      "",
      items.map(lineFor).join("\n"),
      message ? `\n"${message}"` : "",
    ]
      .join("\n")
      .slice(0, 1900);
    try {
      await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content }),
        signal: AbortSignal.timeout(4000),
      });
    } catch {
      // Best-effort relay; the Lead row is the durable record.
    }
  }

  return NextResponse.json({ ok: true });
}
