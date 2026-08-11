/**
 * Real-time billing-event relay to a Discord webhook (DISCORD_OPS_WEBHOOK_URL).
 *
 * Posts a compact embed for every key Stripe event the webhook handler receives
 * — payment created, recurring invoice, subscription lifecycle, refunds — with
 * amount + status detail. This is the ops/observability feed, separate from
 * logPurchaseToDiscord (which fires only on fulfilled purchases). Never throws:
 * a failed Discord POST must not break webhook processing or cause Stripe retry.
 *
 * PRIVACY: this feed carries NO PII (no emails, no names) — only non-personal
 * financial/lifecycle fields + Stripe ids. Customer identity for a fulfilled
 * purchase goes to the purchase-log webhook instead.
 */

import type Stripe from "stripe";

/**
 * Canonical, non-Stripe-shaped taxonomy for every event this feed can render.
 * Stripe event types collapse into one of these via classifyStripeEvent; the
 * non-Stripe kinds (claim_completed, onboarding_completed) are posted directly
 * via postOpsEvent by their emitters (e.g. the Discord claim route).
 */
export type PaymentEventKind =
  | "purchase"
  | "subscription_started"
  | "subscription_renewed"
  | "subscription_upgraded"
  | "subscription_cancelled"
  | "payment_failed"
  | "refund"
  | "chargeback"
  | "claim_completed"
  | "onboarding_completed";

/** Extra signal the caller already has on hand that the raw event.type alone can't carry. */
export interface ClassifyContext {
  /** Invoice.billing_reason — "subscription_cycle" marks a renewal, not a first charge. */
  billingReason?: string;
  /** True when metadata identifies this charge as a tier_upgrade / lifetime_switch upsell. */
  isUpgrade?: boolean;
  /** Checkout.Session.mode — "subscription" sessions are narrated by the real
   * customer.subscription.created event instead, so checkout.session.completed
   * must not ALSO emit a misleading "purchase" for them. */
  sessionMode?: string;
}

/**
 * Maps a raw Stripe event type (+ optional context) to a PaymentEventKind, or
 * null when this event carries nothing new for the ops feed (e.g. a generic
 * subscription.updated that isn't an upgrade, or a first-invoice that isn't a
 * renewal — both already narrated by another event).
 */
export function classifyStripeEvent(
  eventType: string,
  context?: ClassifyContext,
): PaymentEventKind | null {
  switch (eventType) {
    case "checkout.session.completed":
      // Subscription-mode sessions (hosted Checkout for a membership) already
      // get their own subscription_started from customer.subscription.created
      // — skip here so we don't ALSO post a misleading "purchase" for it.
      // Fail closed: only classify as a purchase when mode is explicitly
      // "payment" — a missing/undefined mode must not fall through to
      // "purchase" (it could just as easily be an unclassified subscription
      // session whose mode failed to read).
      if (context?.sessionMode !== "payment") return null;
      return context?.isUpgrade ? "subscription_upgraded" : "purchase";
    case "payment_intent.succeeded":
      return context?.isUpgrade ? "subscription_upgraded" : "purchase";
    case "customer.subscription.created":
      return "subscription_started";
    case "customer.subscription.updated":
      return context?.isUpgrade ? "subscription_upgraded" : null;
    case "customer.subscription.deleted":
      return "subscription_cancelled";
    case "invoice.paid":
      return context?.billingReason === "subscription_cycle" ? "subscription_renewed" : null;
    case "invoice.payment_failed":
    case "payment_intent.payment_failed":
      return "payment_failed";
    case "charge.refunded":
      return "refund";
    case "charge.dispute.created":
      return "chargeback";
    default:
      return null;
  }
}

const KIND_STYLE: Record<PaymentEventKind, { label: string; color: number }> = {
  purchase: { label: "Purchase", color: 0x2ecc71 },
  subscription_started: { label: "Subscription started", color: 0x2ecc71 },
  subscription_renewed: { label: "Subscription renewed", color: 0x1abc9c },
  subscription_upgraded: { label: "Subscription upgraded", color: 0x3498db },
  subscription_cancelled: { label: "Subscription cancelled", color: 0xe67e22 },
  payment_failed: { label: "Payment failed", color: 0xe67e22 },
  refund: { label: "Refund", color: 0xe74c3c },
  chargeback: { label: "Chargeback", color: 0xe74c3c },
  claim_completed: { label: "Claim completed", color: 0x9b59b6 },
  onboarding_completed: { label: "Onboarding completed", color: 0x9b59b6 },
};

const ZERO_DECIMAL = new Set(["BIF","CLP","DJF","GNF","JPY","KMF","KRW","MGA","PYG","RWF","UGX","VND","VUV","XAF","XOF","XPF"]);

function money(minor: number | null | undefined, currency: string | null | undefined): string {
  if (minor == null) return "—";
  const c = (currency ?? "usd").toUpperCase();
  const major = ZERO_DECIMAL.has(c) ? minor : minor / 100;
  return `${major.toLocaleString("en-US", { minimumFractionDigits: ZERO_DECIMAL.has(c) ? 0 : 2 })} ${c}`;
}

type Field = { name: string; value: string; inline: boolean };

/** Per-event-type field extraction — unchanged financial/status detail, keyed on the raw Stripe event type. */
function fieldsFor(event: Stripe.Event): Field[] {
  const f: Field[] = [];
  const add = (name: string, value: unknown, inline = true) => {
    if (value != null && value !== "") f.push({ name, value: String(value), inline });
  };

  switch (event.type) {
    case "checkout.session.completed": {
      const o = event.data.object as Stripe.Checkout.Session;
      add("Mode", o.mode);
      add("Amount", money(o.amount_total, o.currency));
      add("Tier", o.metadata?.tierSlug);
      add("Billing", o.metadata?.billing);
      break;
    }
    case "payment_intent.succeeded": {
      const o = event.data.object as Stripe.PaymentIntent;
      add("Amount", money(o.amount, o.currency));
      add("Product", o.description);
      break;
    }
    case "payment_intent.payment_failed": {
      const o = event.data.object as Stripe.PaymentIntent;
      add("Amount", money(o.amount, o.currency));
      add("Reason", o.last_payment_error?.message);
      break;
    }
    case "invoice.paid": {
      const o = event.data.object as Stripe.Invoice;
      add("Amount", money(o.amount_paid, o.currency));
      // billing_reason "subscription_cycle" = a RECURRING renewal payment
      add("Reason", o.billing_reason);
      add("Subscription", o.parent?.subscription_details?.subscription);
      break;
    }
    case "invoice.payment_failed": {
      const o = event.data.object as Stripe.Invoice;
      add("Amount", money(o.amount_due, o.currency));
      add("Reason", o.billing_reason);
      break;
    }
    case "customer.subscription.created":
    case "customer.subscription.updated":
    case "customer.subscription.deleted": {
      const o = event.data.object as Stripe.Subscription;
      const item = o.items?.data?.[0];
      add("Status", o.status);
      add("Price", money(item?.price?.unit_amount, item?.price?.currency));
      add("Interval", item?.price?.recurring?.interval);
      add("Customer", o.customer);
      break;
    }
    case "charge.refunded": {
      const o = event.data.object as Stripe.Charge;
      add("Refunded", money(o.amount_refunded, o.currency));
      add("Full refund", String(o.refunded));
      break;
    }
    case "charge.dispute.created": {
      const o = event.data.object as Stripe.Dispute;
      add("Amount", money(o.amount, o.currency));
      add("Reason", o.reason);
      break;
    }
  }
  return f;
}

/**
 * Page ops when a PAID buyer's Discord role push fails (Discord 429/5xx, bot
 * missing Manage Roles, or the role positioned above the bot). Without this the
 * failure is only console-logged and the buyer is silently stranded with no
 * role. Fires only for real push failures — NOT for unlinked-Discord buyers
 * (that is the expected "link Discord" path, handled in-product). Never throws.
 */
export async function alertRoleSyncFailure(
  context: string,
  userId: string,
  error: string,
): Promise<void> {
  try {
    const url = process.env.DISCORD_OPS_WEBHOOK_URL;
    if (!url) return;
    const embed = {
      title: "Discord role sync FAILED for a paid buyer",
      color: 0xe74c3c,
      fields: [
        { name: "Context", value: context, inline: true },
        { name: "User", value: userId, inline: true },
        { name: "Error", value: error.slice(0, 400), inline: false },
        { name: "Action", value: "Check bot Manage-Roles permission + role hierarchy, then re-run claim.", inline: false },
      ],
      timestamp: new Date().toISOString(),
    };
    await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ embeds: [embed] }),
    });
  } catch (err) {
    console.warn("[discord-ops-webhook] role-sync alert swallowed:", err instanceof Error ? err.message : err);
  }
}

/** Shared POST — never throws, silently no-ops when the webhook isn't configured. */
async function postEmbed(embed: Record<string, unknown>): Promise<void> {
  try {
    const url = process.env.DISCORD_OPS_WEBHOOK_URL;
    if (!url) return;
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ embeds: [embed] }),
    });
    if (!res.ok) {
      console.warn(`[discord-ops-webhook] POST failed ${res.status}: ${(await res.text().catch(() => "")).slice(0, 200)}`);
    }
  } catch (err) {
    console.warn("[discord-ops-webhook] swallowed:", err instanceof Error ? err.message : err);
  }
}

export async function relayStripeEventToDiscord(
  event: Stripe.Event,
  context?: ClassifyContext,
): Promise<void> {
  const kind = classifyStripeEvent(event.type, {
    ...context,
    sessionMode:
      event.type === "checkout.session.completed"
        ? (event.data.object as Stripe.Checkout.Session).mode
        : undefined,
  });
  if (!kind) return;

  const { label, color } = KIND_STYLE[kind];
  const fields = fieldsFor(event);
  await postEmbed({
    title: `Stripe · ${label}`,
    color,
    fields: fields.length ? fields : [{ name: "info", value: "(no detail)", inline: false }],
    footer: { text: `event ${event.id}` },
    timestamp: new Date(event.created * 1000).toISOString(),
  });
}

/**
 * Post a non-Stripe ops event (e.g. a completed Discord claim, an onboarding
 * completion) using the same taxonomy + styling as the Stripe relay. Never
 * throws. `fields` values are stringified as-is — callers must keep them PII-free.
 */
export async function postOpsEvent(
  kind: PaymentEventKind,
  fields: Record<string, string | number>,
): Promise<void> {
  const { label, color } = KIND_STYLE[kind];
  const embedFields: Field[] = Object.entries(fields).map(([name, value]) => ({
    name,
    value: String(value),
    inline: true,
  }));
  await postEmbed({
    title: `Ops · ${label}`,
    color,
    fields: embedFields.length ? embedFields : [{ name: "info", value: "(no detail)", inline: false }],
    timestamp: new Date().toISOString(),
  });
}

