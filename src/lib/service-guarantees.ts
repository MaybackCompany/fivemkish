import { XRAY_SLA_DAYS } from "@/lib/xray-slots";

export interface ServiceGuarantee {
  sla: string;
  /**
   * LEGACY. A hardcoded English string served to all five locales.
   *
   * This is the inherited state, not a second valid option. Every entry that
   * still relies on it renders English to de, es, fr and pt-BR buyers, silently,
   * because deepMerge (src/i18n/request.ts) layers en over a missing key and
   * i18n-check cannot see a key that is absent. Read a bare `guarantee` as work
   * not yet done.
   */
  guarantee: string;
  /**
   * DESTINATION. Message key resolved through next-intl, interpolated with the
   * SLA constant, so the promise reads in the buyer's language and the deadline
   * cannot drift from the one the code measures.
   *
   * Set on the X-Ray first because it is the only entry sold with a hard
   * deadline, so a mistranslation or a stale number changes what we owe rather
   * than only how it reads. The other entries migrate one at a time; when the
   * last one has a key, `guarantee` above goes away.
   */
  guaranteeKey?: string;
  outcomeProof?: string;
}

export const SERVICE_GUARANTEES: Record<string, ServiceGuarantee> = {
  // --- Legacy lead-upsell funnel (src/lib/lead-upsell.ts) — keep ---
  "debug-triage-pack": {
    sla: "48 hours",
    guarantee: "Stable server in 48 hours or we work for free until it is.",
  },
  "script-review": {
    sla: "5 business days",
    guarantee: "Written review and 20-min call in 5 business days, or we keep at it free until delivered.",
  },
  "quarterly-strategy-review": {
    sla: "24 hours",
    guarantee: "First session scheduled in 24 hours, or we make it right at no charge.",
  },

  // --- Member-only coaching (member area, off the public storefront) ---
  "one-on-one-session": {
    sla: "5 business days",
    guarantee: "Session confirmed within 24h and delivered inside 5 business days, or we make it right at no charge.",
  },
  "consultancy-package-4": {
    sla: "24 hours",
    guarantee: "First session confirmed within 24h; all four delivered across your 90-day window or we make it right.",
  },
  "extra-strategy-roadmap": {
    sla: "5 business days",
    guarantee: "Written roadmap in 5 business days, or we keep working free until it is delivered.",
  },

  // --- Public catalogue (2026-07-12 R2, src/lib/service-catalog.ts) ---
  // Server setup
  installation: {
    sla: "3-5 business days",
    guarantee: "Everything installed and the server booting with no resource errors, or we keep working free until it does.",
  },
  "full-server-optimization": {
    sla: "5-10 business days",
    guarantee: "Measured tick-time and resource improvements verified live, or we keep working free until delivered.",
  },
  "anti-cheat-config": {
    sla: "3-5 business days",
    guarantee: "Configured and verified against false bans, or we keep working free until it is.",
  },
  // Development
  "script-build-small": {
    sla: "3-5 days",
    guarantee: "Built to the agreed scope and tested on your framework, or we keep working free until it is. 30-day bugfix window.",
  },
  "script-build-medium": {
    sla: "7-10 days",
    guarantee: "Built to the agreed scope and tested on your framework, or we keep working free until it is. 30-day bugfix window.",
  },
  "script-build-large": {
    sla: "14-21 days",
    guarantee: "Built to the agreed scope and tested on your framework, or we keep working free until it is. 30-day bugfix window.",
  },
  "dev-time-5": {
    sla: "48 hours to kickoff",
    guarantee: "Scope confirmed before we start, and the work stays inside that scope.",
  },
  "dev-time-10": {
    sla: "48 hours to kickoff",
    guarantee: "Scope confirmed before we start, and the work stays inside that scope.",
  },
  "dev-time-20": {
    sla: "48 hours to kickoff",
    guarantee: "Scope confirmed before we start, and the work stays inside that scope.",
  },
  "dev-time-1": {
    sla: "48 hours to kickoff",
    guarantee: "One hour of senior development on your agreed job, logged against your ticket.",
  },
  "dev-retainer": {
    sla: "5 hours of senior dev a month",
    guarantee: "Five hours of senior development each month, logged against your ticket. No rollover.",
  },
  // Branding & Discord
  "server-branding": {
    sla: "14-30 days",
    guarantee: "Full identity delivered as source files, and we keep iterating free until it is right.",
  },
  "discord-setup": {
    sla: "7 business days",
    guarantee: "Launch-ready Discord in 7 business days, or we keep working free until it is.",
  },
  "launch-hype": {
    sla: "7-10 business days",
    guarantee: "Loading screen, promo clips and a launch-day plan delivered, or we keep working free until they are.",
  },
  // Websites
  "website-basic": {
    sla: "3-5 business days",
    guarantee: "One-page site and configured store live on your domain, or we keep working free until they are.",
  },
  "website-medium": {
    sla: "7-14 business days",
    guarantee: "Multi-page site and matched store skin live in 7-14 business days, or we keep working free until delivered.",
  },
  "website-full": {
    sla: "14-30 days",
    guarantee: "Custom site and store skin delivered on the agreed scope, and we keep working free until it is right.",
  },
  // Audits & strategy
  //
  // NO CASH REFUND HERE EITHER (owner, 2026-08-09). This entry used to be the
  // single bounded exception to the 2026-06-25 no-cash-refunds lock, authorised
  // by the T0.5 arbitration of 2026-08-08 on dispute-cost grounds. The owner
  // withdrew that exception: the policy is work, not money. We keep going until
  // the buyer has what they paid for. See DECISIONS.md 2026-08-09.
  //
  // What survives the withdrawal is the deadline, because the deadline is the
  // part that was ever checkable: the X-Ray is the only SKU sold with a hard
  // turnaround, XRAY_SLA_DAYS, which the Stripe webhook stamps onto every ticket
  // as slaDueAt. Missing it now costs us work rather than money, which is the
  // same remedy every other entry in this file already promises.
  //
  // The clock starts when the buyer sends what service-details lists under
  // requirements, NOT at payment: before that there is nothing to audit. Note
  // that slaDueAt is currently stamped from the payment instead, which is
  // earlier and therefore conservative. Nothing reads it yet, so nothing
  // enforces the wrong date today; if enforcement is ever wired up it has to
  // move to clientMessageAt or it will start the clock on ghosted tickets.
  "server-audit": {
    sla: `${XRAY_SLA_DAYS} days`,
    guaranteeKey: "guarantee.xray",
    // Kept as the en fallback only. guaranteeKey above is what renders; this
    // string exists so a consumer that has not migrated yet still says something
    // true rather than nothing. Do not edit one without the other.
    guarantee: `We deliver your X-Ray within ${XRAY_SLA_DAYS} days. If we miss that, we keep working at no extra cost until it is delivered.`,
  },
  "strategy-consultation": {
    sla: "Roadmap within 24h of the call",
    guarantee: "Your call plus a written roadmap in your ticket within 24 hours, or we make it right at no charge.",
  },
  "growth-plan": {
    sla: "5-7 business days",
    guarantee: "Your full 30-day growth system delivered, or we keep working free until it is.",
  },
  // Monthly support
  "server-maintenance": {
    sla: "Up to 4 fixes a month",
    guarantee: "Up to four fixes a month, each up to about an hour, plus tickets answered within 24 hours Mon to Fri and one monthly performance check.",
  },
};

export function getGuarantee(slug: string): ServiceGuarantee | null {
  return SERVICE_GUARANTEES[slug] ?? null;
}

/**
 * Values a localized guarantee message may interpolate.
 *
 * Lives here so no consumer has to know which service needs which number.
 * Today only the X-Ray interpolates anything; extra params are ignored by
 * next-intl, so passing this for every key is safe and stays safe as entries
 * migrate off the hardcoded English string.
 */
export const GUARANTEE_PARAMS = { days: XRAY_SLA_DAYS } as const;

