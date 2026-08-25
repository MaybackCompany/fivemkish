/**
 * EmailSender — the ONE seam for recipient resolution + dedup + unsub + send
 * (ADR 0002, candidate 03b).
 *
 * send(campaignId, recipient, data):
 *   1. resolve recipient (email / displayName / optOut) via ONE helper,
 *   2. resolve the unsubscribe URL once (only when the campaign renders one),
 *   3. apply the campaign's per-campaign dedup policy — check+write EmailLog
 *      ONLY when the policy returns a key (null policy => send every time),
 *   4. render via the registry entry,
 *   5. send via the existing sendEmail transport.
 *
 * Dedup is PER-CAMPAIGN POLICY, never universal. Receipts, notifications,
 * confirmations, reminders all have dedup:null and MUST send every time.
 * Only email-triggers (their internal keys) and dunning/reengagement (the keys
 * their cron/webhook callers already use) return a key.
 *
 * NOTE: the old email-* files remain the live path until 03c migrates call
 * sites. This sender is additive; 03c will point callers at it.
 */

import { db } from "@/lib/db";
import { sendEmail, getUnsubscribeUrl } from "@/lib/email";
import { CAMPAIGNS, type Campaign } from "@/lib/email/campaigns";
import { publicOfferLabelForLegacyPlanLabel } from "@/lib/offer-pages";
import { withPostgresAdvisoryTransactionLock } from "@/lib/postgres-advisory-lock";

// ─── Recipient ──────────────────────────────────────────────

/**
 * A recipient is resolved to a concrete send target. Callers may pass a
 * userId (preferred — enables unsub URL + opt-out check) OR a raw email for
 * the campaigns that today only have an address (e.g. some transactional
 * sends). The resolver is the ONE place recipient shape is decided.
 */
export type Recipient =
  | { userId: string }
  | { email: string; userId?: string };

interface ResolvedRecipient {
  email: string;
  displayName: string;
  optOut: boolean;
  marketingConsent: boolean;
  /** Present when we can mint an unsubscribe link (userId known). */
  userId: string | null;
}

/**
 * Resolve a recipient to { email, displayName, optOut, userId }.
 * When a userId is given we read the user row (matching the current
 * getTarget/user.findUnique behavior in the campaign files). When only an
 * email is given we trust it as-is (no opt-out row to consult).
 */
export async function resolveRecipient(
  recipient: Recipient,
): Promise<ResolvedRecipient | null> {
  if ("userId" in recipient && recipient.userId) {
    const u = await db.user.findUnique({
      where: { id: recipient.userId },
      select: { email: true, displayName: true, emailOptOut: true, marketingConsent: true },
    });
    if (!u || !u.email) {
      // If the caller ALSO supplied a fallback email, use it.
      if ("email" in recipient && recipient.email) {
        return {
          email: recipient.email,
          displayName: u?.displayName ?? "",
          optOut: u?.emailOptOut ?? false,
          marketingConsent: u?.marketingConsent ?? false,
          userId: recipient.userId,
        };
      }
      return null;
    }
    return {
      email: u.email,
      displayName: u.displayName ?? "",
      optOut: u.emailOptOut,
      marketingConsent: u.marketingConsent,
      userId: recipient.userId,
    };
  }

  if ("email" in recipient && recipient.email) {
    return {
      email: recipient.email,
      displayName: "",
      optOut: false,
      marketingConsent: false,
      userId: recipient.userId ?? null,
    };
  }

  return null;
}

// ─── Dedup ──────────────────────────────────────────────────

async function alreadySent(userId: string, template: string): Promise<boolean> {
  const existing = await db.emailLog.findUnique({
    where: { userId_template: { userId, template } },
  });
  return !!existing;
}

async function logSent(userId: string, template: string): Promise<void> {
  await db.emailLog.create({ data: { userId, template } });
}

// ─── Result ─────────────────────────────────────────────────

export interface SendResult {
  success: boolean;
  /** true when the campaign's dedup policy short-circuited before sending. */
  deduped?: boolean;
  /** true when recipient resolution failed / opted out. */
  skipped?: boolean;
  /** the dedup key applied this send (null policy => null). */
  dedupKey?: string | null;
  error?: string;
}

// ─── send ───────────────────────────────────────────────────

/**
 * Payload the caller hands per campaign. The registry entry knows the exact
 * shape; `unsubUrl` is filled IN by the sender (callers never pass it), so the
 * caller-facing data omits it. We accept a loose record and let the campaign
 * renderer read the fields it needs.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type CampaignInput = Record<string, any>;

export class EmailSender {
  /**
   * Send one campaign. Resolves recipient + unsub, applies the per-campaign
   * dedup policy, renders, and sends via the existing transport.
   */
  static async send(
    campaignId: string,
    recipient: Recipient,
    data: CampaignInput = {},
  ): Promise<SendResult> {
    const campaign = CAMPAIGNS[campaignId] as Campaign<CampaignInput> | undefined;
    if (!campaign) {
      return { success: false, error: `Unknown campaign: ${campaignId}` };
    }

    const target = await resolveRecipient(recipient);
    if (!target) {
      return { success: false, skipped: true, error: "recipient_unresolved" };
    }
    if (campaign.messageClass !== "transactional" && target.optOut) {
      return { success: false, skipped: true, error: "opted_out" };
    }
    if (
      campaign.messageClass === "marketing" &&
      ((target.userId && !target.marketingConsent) ||
        (!target.userId && data.marketingConsent !== true))
    ) {
      return { success: false, skipped: true, error: "consent_required" };
    }

    // Dedup policy — check BEFORE render/send. Only campaigns whose policy
    // returns a key participate; a key requires a userId to key the EmailLog.
    const dedupKey = campaign.dedup ? campaign.dedup(data) : null;
    // Resolve the unsubscribe URL once, if we can, and inject it. Campaigns
    // that render an unsub link read `data.unsubUrl`; ones that don't ignore it.
    // Most key the link off userId; the two upgrade-prompt campaigns
    // historically keyed it off the EMAIL (unsubFrom:"email") — preserved for
    // byte-parity (see the note on Campaign.unsubFrom).
    let unsubUrl = "";
    const unsubIdentifier = target.userId;
    if (unsubIdentifier) {
      unsubUrl = await getUnsubscribeUrl(unsubIdentifier);
    }
    const renderData: CampaignInput = {
      ...data,
      ...Object.fromEntries(
        [
          "tierName",
          "productTitle",
          "planName",
          "description",
          "fromTierName",
          "toTierName",
        ].flatMap((key) =>
          typeof data[key] === "string"
            ? [[key, publicOfferLabelForLegacyPlanLabel(data[key])]]
            : [],
        ),
      ),
      unsubUrl,
    };

    const subject = campaign.subject(renderData);
    const html = campaign.render(renderData);

    const deliver = async (): Promise<SendResult> => {
      if (dedupKey && target.userId && await alreadySent(target.userId, dedupKey)) {
        return { success: false, deduped: true, dedupKey };
      }

      const result = await sendEmail(target.email, subject, html);
      if (result.success && dedupKey && target.userId) {
        await logSent(target.userId, dedupKey);
      }
      return { success: result.success, dedupKey, error: result.error };
    };

    // Serialize the check -> transport -> sent-marker sequence. The marker is
    // written only after transport success; a failed send remains retryable.
    return dedupKey && target.userId
      ? withPostgresAdvisoryTransactionLock(
          `email:${target.userId}:${dedupKey}`,
          deliver,
        )
      : deliver();
  }
}
