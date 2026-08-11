import type { NextRequest } from "next/server";
import crypto from "node:crypto";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { localePathPrefix, LOCALES } from "@/i18n/config";

// ---------------------------------------------------------------------------
// POST /api/webhooks/opinly — Opinly publish/update notifications (via Svix).
//
// Opinly signs each delivery with the Svix webhook signature scheme. We verify
// it with node:crypto (no svix dependency — matches the Cal webhook's manual
// HMAC pattern; the scheme is implemented against Svix's published test
// vector, see scripts/__ad-hoc probes or the docs):
//   signedContent = "{svix-id}.{svix-timestamp}.{rawBody}"
//   expected      = base64(HMAC-SHA256(base64decode(secret minus "whsec_"),
//                                      signedContent))
//   header svix-signature = space-separated "v1,<base64>" entries; any match
//   passes. Timestamp must be within tolerance (replay protection).
//
// Payload: { type: "content.paths-invalidated", data: { paths: string[] } }.
// Each path is revalidated for every locale prefix ("/blog/x" -> "/blog/x"
// ...), "/sitemap" maps to "/sitemap.xml", and /rss.xml refreshes on every
// content event. Fail closed: no secret -> 503; bad signature/payload -> 400.
// ---------------------------------------------------------------------------

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const TIMESTAMP_TOLERANCE_SECONDS = 5 * 60;
const MAX_PATHS = 100;

const payloadSchema = z.object({
  type: z.string(),
  data: z.object({ paths: z.array(z.string()).max(MAX_PATHS) }),
});

function timingSafeEqual(a: Buffer, b: Buffer): boolean {
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

function verifySvixSignature(
  secret: string,
  id: string,
  timestamp: string,
  signatureHeader: string,
  rawBody: string,
): boolean {
  const ts = Number(timestamp);
  if (!Number.isFinite(ts)) return false;
  if (Math.abs(Date.now() / 1000 - ts) > TIMESTAMP_TOLERANCE_SECONDS) return false;

  const key = Buffer.from(secret.replace(/^whsec_/, ""), "base64");
  if (key.length === 0) return false;

  const expected = crypto
    .createHmac("sha256", key)
    .update(`${id}.${timestamp}.${rawBody}`, "utf8")
    .digest();

  // The header may carry several space-separated versioned signatures
  // (e.g. after a secret rotation); any valid v1 entry passes.
  return signatureHeader.split(" ").some((entry) => {
    const [version, sig] = entry.split(",", 2);
    if (version !== "v1" || !sig) return false;
    let candidate: Buffer;
    try {
      candidate = Buffer.from(sig, "base64");
    } catch {
      return false;
    }
    return timingSafeEqual(expected, candidate);
  });
}

/** Only plain absolute site paths are accepted for revalidation. */
function isSafePath(path: string): boolean {
  return (
    path.startsWith("/") &&
    !path.startsWith("//") &&
    path.length <= 200 &&
    !path.includes("..")
  );
}

export async function POST(req: NextRequest): Promise<Response> {
  const secret = process.env.SVIX_WEBHOOK_SECRET;
  if (!secret || secret.startsWith("REPLACE_")) {
    console.error("[opinly-webhook] SVIX_WEBHOOK_SECRET not configured");
    return new Response("not configured", { status: 503 });
  }

  const id = req.headers.get("svix-id");
  const timestamp = req.headers.get("svix-timestamp");
  const signature = req.headers.get("svix-signature");
  const raw = await req.text();

  if (
    !id ||
    !timestamp ||
    !signature ||
    !verifySvixSignature(secret, id, timestamp, signature, raw)
  ) {
    return new Response("invalid signature", { status: 400 });
  }

  let payload: z.infer<typeof payloadSchema>;
  try {
    payload = payloadSchema.parse(JSON.parse(raw));
  } catch {
    return new Response("invalid payload", { status: 400 });
  }

  // Unknown event types are acked without action (mirrors the Cal webhook).
  if (payload.type !== "content.paths-invalidated") {
    return Response.json({ ok: true, skipped: payload.type });
  }

  const revalidated: string[] = [];
  for (const path of payload.data.paths) {
    if (!isSafePath(path)) continue;
    if (path === "/sitemap" || path === "/sitemap.xml") {
      revalidatePath("/sitemap.xml");
      revalidated.push("/sitemap.xml");
      continue;
    }
    // Site pages are locale-prefixed (/en/blog/..., /es/blog/...); revalidate
    // every locale variant of the logical path.
    for (const locale of LOCALES) {
      revalidatePath(`${localePathPrefix(locale)}${path}`);
      revalidated.push(`${localePathPrefix(locale)}${path}`);
    }
  }

  // Any content change can reorder/extend the feed.
  revalidatePath("/rss.xml");
  revalidated.push("/rss.xml");

  return Response.json({ ok: true, revalidated: revalidated.length });
}

