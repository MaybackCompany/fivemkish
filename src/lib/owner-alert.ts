/**
 * Central owner-notification helper. ONE entry point, notifyOwner(event), fans
 * every meaningful signup event to the configured private owner surfaces.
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
export type OwnerAlertDelivery = "auto" | "channel" | "dm" | "both";
export type OwnerAlertDeliveryState = "delivered" | "failed" | "skipped";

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
  /** Explicit transport policy. `auto` preserves intent-based routing. */
  delivery?: OwnerAlertDelivery;
}

export interface OwnerAlertDeliveryResult {
  requested: OwnerAlertDelivery;
  dm: OwnerAlertDeliveryState;
  channel: OwnerAlertDeliveryState;
  delivered: boolean;
}

export interface OwnerAlertTransports {
  dm: (embed: Record<string, unknown>) => Promise<boolean>;
  channel: (embed: Record<string, unknown>) => Promise<boolean>;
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
  "enterprise_unqualified",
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
      console.warn(`[owner-alert] Astra DM failed with status ${res.status}`);
      return false;
    }
    return true;
  } catch {
    console.warn("[owner-alert] Astra DM request failed");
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
      console.warn(`[owner-alert] leads webhook failed with status ${res.status}`);
      return false;
    }
    return true;
  } catch {
    console.warn("[owner-alert] leads webhook request failed");
    return false;
  }
}

// --- Public API ------------------------------------------------------------

const DEFAULT_TRANSPORTS: OwnerAlertTransports = {
  dm: sendAstraDM,
  channel: postLeadsWebhook,
};

const DELIVERY_MODES = new Set<OwnerAlertDelivery>([
  "auto",
  "channel",
  "dm",
  "both",
]);

function requestedDelivery(ev: OwnerAlertEvent): OwnerAlertDelivery {
  return ev.delivery && DELIVERY_MODES.has(ev.delivery) ? ev.delivery : "auto";
}

async function deliver(
  transport: (embed: Record<string, unknown>) => Promise<boolean>,
  embed: Record<string, unknown>,
): Promise<OwnerAlertDeliveryState> {
  try {
    return (await transport(embed)) ? "delivered" : "failed";
  } catch {
    return "failed";
  }
}

function deliveryResult(
  requested: OwnerAlertDelivery,
  dm: OwnerAlertDeliveryState,
  channel: OwnerAlertDeliveryState,
): OwnerAlertDeliveryResult {
  return {
    requested,
    dm,
    channel,
    delivered: dm === "delivered" || channel === "delivered",
  };
}

/**
 * Notify the owner of a signup event. `auto` keeps the existing intent policy:
 * HIGH intent uses DM with channel fallback; LOW intent uses the leads channel.
 * Explicit modes are exact, and `both` attempts both transports independently.
 * Never throws and never exposes transport credentials in its result.
 */
export async function notifyOwner(
  ev: OwnerAlertEvent,
  transports: OwnerAlertTransports = DEFAULT_TRANSPORTS,
): Promise<OwnerAlertDeliveryResult> {
  const requested = requestedDelivery(ev);
  try {
    if (!ev?.title) return deliveryResult(requested, "skipped", "skipped");

    if (requested === "channel") {
      const channel = await deliver(transports.channel, buildEmbed(ev, false));
      return deliveryResult(requested, "skipped", channel);
    }

    if (requested === "dm") {
      const dm = await deliver(transports.dm, buildEmbed(ev, false));
      return deliveryResult(requested, dm, "skipped");
    }

    if (requested === "both") {
      const [dm, channel] = await Promise.all([
        deliver(transports.dm, buildEmbed(ev, false)),
        deliver(transports.channel, buildEmbed(ev, false)),
      ]);
      return deliveryResult(requested, dm, channel);
    }

    const intent = resolveIntent(ev);

    if (intent === "low") {
      const channel = await deliver(transports.channel, buildEmbed(ev, false));
      return deliveryResult(requested, "skipped", channel);
    }

    // HIGH: DM the owner; on any failure, mirror to the leads channel so it is not lost.
    const dm = await deliver(transports.dm, buildEmbed(ev, false));
    if (dm === "delivered") {
      return deliveryResult(requested, dm, "skipped");
    }
    const channel = await deliver(transports.channel, buildEmbed(ev, true));
    return deliveryResult(requested, dm, channel);
  } catch {
    // Absolute backstop — notifyOwner must never surface into the caller.
    console.warn("[owner-alert] notification failed safely");
    return deliveryResult(requested, "failed", "failed");
  }
}
