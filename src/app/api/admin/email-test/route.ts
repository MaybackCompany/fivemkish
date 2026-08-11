import { NextRequest } from "next/server";
import { Resend } from "resend";
import { requireAdmin } from "@/lib/permissions";

// ── GET /api/admin/email-test ────────────────────────────────
// Non-destructive: checks if the Resend API key is present and real
// without sending an email. Useful as a pre-Phase-4 health check.
export async function GET() {
  const admin = await requireAdmin();
  if (!admin) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  const key = process.env.RESEND_API_KEY;
  const report = {
    keyPresent: Boolean(key),
    keyIsRealFormat:
      Boolean(key) &&
      key !== "re_placeholder" &&
      (key as string).startsWith("re_") &&
      (key as string).length > "re_placeholder".length,
    keyPrefix: key ? `${key.slice(0, 6)}...` : null,
    fromAddress:
      "FiveM Coach by Quasar <hello@quasaruniversity.com>",
    siteUrl: process.env.NEXT_PUBLIC_SITE_URL ?? "(unset)",
  };

  if (!report.keyIsRealFormat) {
    return Response.json(
      {
        ok: false,
        reason: "RESEND_API_KEY missing or placeholder",
        report,
      },
      { status: 503 },
    );
  }

  return Response.json({
    ok: true,
    reason: "Resend API key looks valid. POST to this endpoint with { to: 'you@example.com' } to send a live test email.",
    report,
  });
}

// ── POST /api/admin/email-test ───────────────────────────────
// Sends a real test email to the provided address. Admin only.
// Body: { to: string }
export async function POST(req: NextRequest) {
  const admin = await requireAdmin();
  if (!admin) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  const key = process.env.RESEND_API_KEY;
  if (!key || key === "re_placeholder" || !key.startsWith("re_")) {
    return Response.json(
      {
        ok: false,
        stage: "config",
        error: "RESEND_API_KEY is not set or is the placeholder value.",
      },
      { status: 503 },
    );
  }

  let body: { to?: string };
  try {
    body = await req.json();
  } catch {
    return Response.json(
      { ok: false, stage: "parse", error: "Invalid JSON body" },
      { status: 400 },
    );
  }

  const to = typeof body?.to === "string" ? body.to.trim() : "";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(to)) {
    return Response.json(
      { ok: false, stage: "validate", error: "Invalid recipient address" },
      { status: 400 },
    );
  }

  const client = new Resend(key);
  const subject = "FiveM Coach by Quasar: email pipeline test";
  const html = `<!DOCTYPE html>
<html lang="en"><body style="font-family:system-ui,sans-serif;padding:24px;color:#111;">
<h2 style="margin:0 0 12px;font-size:20px;">Resend pipeline healthy</h2>
<p>This is a live test dispatched from the admin health-check endpoint.</p>
<p>Sent at <code>${new Date().toISOString()}</code></p>
<p style="color:#666;font-size:12px;">If you received this, the FiveM Coach by Quasar to Resend to inbox path is working end-to-end.</p>
</body></html>`;

  try {
    const { data, error } = await client.emails.send({
      from: "FiveM Coach by Quasar <hello@quasaruniversity.com>",
      to,
      subject,
      html,
    });

    if (error) {
      // Log the raw upstream message server-side only; never return it to the
      // client (it can echo internal config, addresses, or provider internals).
      console.error("[email-test] Resend send failed:", error.message);
      return Response.json(
        {
          ok: false,
          stage: "send",
          error: "The test email could not be sent.",
          // Resend returns a `name` on errors (e.g., "validation_error",
          // "missing_api_key", "not_authorized", "restricted_api_key"). The
          // category name is safe to surface; the free-text message is not.
          code: (error as { name?: string }).name ?? null,
          hint: hintForResendError(error.message),
        },
        { status: 502 },
      );
    }

    return Response.json({
      ok: true,
      stage: "sent",
      messageId: data?.id ?? null,
      to,
      subject,
    });
  } catch (err) {
    console.error(
      "[email-test] unexpected send exception:",
      err instanceof Error ? err.message : err,
    );
    return Response.json(
      {
        ok: false,
        stage: "exception",
        error: "An unexpected error occurred while sending the test email.",
      },
      { status: 500 },
    );
  }
}

function hintForResendError(message: string): string {
  const m = message.toLowerCase();
  if (m.includes("domain") && m.includes("verif")) {
    return "Verify the sending domain (quasaruniversity.com) in Resend → Domains.";
  }
  if (m.includes("api key") || m.includes("unauthorized")) {
    return "Check that RESEND_API_KEY is a live production key with send permissions.";
  }
  if (m.includes("rate limit")) {
    return "Hit Resend rate limits — retry after the cooldown.";
  }
  if (m.includes("from") || m.includes("sender")) {
    return "The From address domain is not verified on this Resend workspace.";
  }
  return "See Resend dashboard → Logs for the failed send's full details.";
}

