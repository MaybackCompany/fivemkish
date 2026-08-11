/**
 * Central owner-notification helper. ONE entry point, notifyOwner(event), fans
 * every meaningful signup event to the owner:
 *   - HIGH intent -> Astra bot DM  (POST {ASTRA_DM_API_URL}/api/admin/dm/{id}/send)
 *   - LOW  intent -> quiet leads channel (DISCORD_LEAD_WEBHOOK_URL)
 *
 * A failed HIGH-intent DM (bot offline, owner DMs closed -> 403) falls back to the
 * SAME leads-channel webhook, tagged "[DM FAILED]", so a high-intent alert is never
 * silently dropped even though the owner chose DM-only delivery.
 *
 * Fire-and-forget contract: notifyOwner NEVER throws into the caller's request path
 * and is best-effort with a short timeout. It no-ops (with one console.warn) when its
 * transport isn't configured. Callers may `await` it (adds <=~2.5s worst case) or
 * `void` it to avoid any latency on the response.
 *
 * PII: both sinks intentionally carry PII (email/name/Discord) — they are private,
 * owner-only surfaces. Keep the leads channel + the owner DM locked down.
 * Emoji are allowed here (the site no-emoji rule is user-facing-copy only).
 */

export type OwnerAlertIntent = "high" | "low";

/** High-level event family. `source` carries the specific sub-type for labeling/intent. */
export type OwnerAlertKind = "cal_booking" | "purchase" | "lead";

export interface OwnerAlertEvent {
  kind: OwnerAlertKind;
  /** Specific source key, drives intent + label. e.g. "audit", "mistakes",
   *  "blog_newsletter", "server_cost", "stripe", "whop", "cal_booking". */
  source: string;
  /** One-line human title, e.g. "Cal booking: FiveM audit call". */
  title: string;
  email?: string | null;
  name?: string | null;
  /** Numeric Discord id of the LEAD/buyer (not the owner), if captured. */
  discordId?: string | null;
  discordUsername?: string | null;
  /** Extra short fields rendered in order. Null/empty values are skipped. */
  details?: Record<string, string | number | null | undefined>;
  /** Optional deep link (admin lead url, cal event url, dashboard). */
  url?: string | null;
  /** Force intent, bypassing source classification (callers that know best). */
  intent?: OwnerAlertIntent;
}

// --- Intent classification -------------------------------------------------
// Edit these two sets to move any lead source between DM and channel. Bookings
// and purchases are always HIGH. Unknown lead sources default to HIGH (safer to
// over-notify a new source than to silently miss it) and log a warn.

const HIGH_INTENT_LEAD_SOURCES = new Set<string>([
  "audit",
  "audit_request",
  "intake",
  "full-intake",
  "quiz",
  "server_checkup",
  "mistakes",
  "enterprise_apply",
  "build_configurator",
  "build_request",
  "contact_form",
]);

const LOW_INTENT_LEAD_SOURCES = new Set<string>([
  "blog_newsletter",
  "lead_magnet",
  "footer_form",
  "exit_intent",
  "time_popup",
  "checkout_lead",
  "cohort_waitlist",
  "mystery",
  "server_cost",
]);

function resolveIntent(ev: OwnerAlertEvent): OwnerAlertIntent {
  if (ev.intent) return ev.intent;
  if (ev.kind === "cal_booking" || ev.kind === "purchase") return "high";
  const key = ev.source;
  if (HIGH_INTENT_LEAD_SOURCES.has(key)) return "high";
  if (LOW_INTENT_LEAD_SOURCES.has(key)) return "low";
  console.warn(`[owner-alert] unmapped lead source "${key}" -> defaulting to HIGH (DM)`);
  return "high";
}

// --- Formatting ------------------------------------------------------------

const KIND_ICON: Record<OwnerAlertKind, string> = {
  cal_booking: "📅",
  purchase: "💸",
  lead: "🎯",
};

const KIND_COLOR: Record<OwnerAlertKind, number> = {
  cal_booking: 0x0091ff, // brand blue
  purchase: 0x2ecc71, // green
  lead: 0x0091ff,
};

/** Neutralize Discord markdown so a lead's free-text can't render links or
 *  mentions inside the owner-only embed (keeps phishing links inert). */
function escapeMd(s: string): string {
  return s.replace(/[`*_~|>@[\]()]/g, "\\$&");
}

type EmbedField = { name: string; value: string; inline: boolean };

/**
 * Canonical Discord embed for BOTH sinks — the Astra bot DM (parsed by the bot's
 * web/embeds.py render_embed) and the channel webhook share this exact shape.
 * User-supplied values are markdown-escaped; our own values (email/source/url)
 * pass through raw. `timestamp` is added per-sink by the caller (bool for the
 * bot's render_embed, ISO string for the raw Discord webhook).
 */
function buildEmbed(ev: OwnerAlertEvent, dmFailed: boolean): Record<string, unknown> {
  const fields: EmbedField[] = [];
  const push = (
    name: string,
    value: unknown,
    opts: { inline?: boolean; raw?: boolean } = {},
  ) => {
    if (value == null || value === "") return;
    const s = String(value).slice(0, 1024);
    fields.push({ name, value: opts.raw ? s : escapeMd(s), inline: opts.inline ?? true });
  };

  push("Email", ev.email, { raw: true });
  push("Name", ev.name);
  if (ev.discordUsername) push("Discord", ev.discordUsername);
  else if (ev.discordId) push("Discord ID", ev.discordId, { raw: true });
  push("Source", ev.source, { raw: true });
  for (const [k, v] of Object.entries(ev.details ?? {})) push(k, v, { inline: false });
  if (ev.url) push("Link", ev.url, { inline: false, raw: true });

  return {
    title: `${KIND_ICON[ev.kind]} ${dmFailed ? "[DM FAILED] " : ""}${escapeMd(ev.title)}`,
    color: dmFailed ? 0xe74c3c : KIND_COLOR[ev.kind],
    fields: fields.length ? fields : [{ name: "info", value: "​", inline: false }],
  };
}

// --- Sinks (each never throws; returns true only on a confirmed 2xx) --------

async function sendAstraDM(embed: Record<string, unknown>): Promise<boolean> {
  const base = process.env.ASTRA_DM_API_URL;
  const secret = process.env.ASTRA_DM_API_SECRET;
  const ownerId = process.env.OWNER_DISCORD_ID;
  if (!base || !secret || !ownerId) {
    console.warn("[owner-alert] Astra DM not configured (ASTRA_DM_API_URL/SECRET/OWNER_DISCORD_ID)");
    return false;
  }
  try {
    const res = await fetch(`${base.replace(/\/$/, "")}/api/admin/dm/${ownerId}/send`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${secret}` },
      // render_embed treats a truthy `timestamp` as "stamp with now".
      body: JSON.stringify({ embed: { ...embed, timestamp: true } }),
      // 8s: the bot must fetch_user + open a DM channel + hit the Discord API;
      // a tighter budget false-fails a slow-but-successful DM and double-sends.
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) {
      const text = await res.text().catch(() => "");
      console.warn(`[owner-alert] Astra DM failed ${res.status}: ${text.slice(0, 200)}`);
      return false;
    }
    return true;
  } catch (err) {
    console.warn("[owner-alert] Astra DM error:", err instanceof Error ? err.message : err);
    return false;
  }
}

async function postLeadsWebhook(embed: Record<string, unknown>): Promise<boolean> {
  const url = process.env.DISCORD_LEAD_WEBHOOK_URL;
  if (!url) {
    console.warn("[owner-alert] DISCORD_LEAD_WEBHOOK_URL not configured");
    return false;
  }
  try {
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        embeds: [{ ...embed, timestamp: new Date().toISOString() }],
        allowed_mentions: { parse: [] },
      }),
      signal: AbortSignal.timeout(2500),
    });
    if (!res.ok) {
      const text = await res.text().catch(() => "");
      console.warn(`[owner-alert] leads webhook failed ${res.status}: ${text.slice(0, 200)}`);
      return false;
    }
    return true;
  } catch (err) {
    console.warn("[owner-alert] leads webhook error:", err instanceof Error ? err.message : err);
    return false;
  }
}

// --- Public API ------------------------------------------------------------

/**
 * Notify the owner of a signup event. HIGH intent -> Astra DM (falls back to the
 * leads webhook on failure). LOW intent -> leads webhook. Never throws.
 */
export async function notifyOwner(ev: OwnerAlertEvent): Promise<void> {
  try {
    if (!ev?.title) return;
    const intent = resolveIntent(ev);

    if (intent === "low") {
      await postLeadsWebhook(buildEmbed(ev, false));
      return;
    }

    // HIGH: DM the owner; on any failure, mirror to the leads channel so it is not lost.
    const delivered = await sendAstraDM(buildEmbed(ev, false));
    if (!delivered) {
      await postLeadsWebhook(buildEmbed(ev, true));
    }
  } catch (err) {
    // Absolute backstop — notifyOwner must never surface into the caller.
    console.warn("[owner-alert] notifyOwner swallowed:", err instanceof Error ? err.message : err);
  }
}

