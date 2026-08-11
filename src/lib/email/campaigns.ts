import { DISCORD_INVITE_URL } from "@/lib/brand";
/**
 * Campaign REGISTRY (ADR 0002, candidate 03b).
 *
 * Every email the product sends is an entry here:
 *
 *   { id, category, subject(data) -> string, render(data) -> html,
 *     dedup: null | (data) -> string }
 *
 * `render` reproduces the CURRENT shipped markup byte-for-byte (proven by
 * src/lib/email-sender.test.ts against src/lib/__fixtures__/email-golden.json).
 * The old email-* files stay in place until 03c migrates call sites; this
 * registry does not import them — it re-expresses each body via the unified
 * helpers in ./theme.
 *
 * DEDUP POLICY (per-campaign, NEVER universal — see the ledger in
 * email-characterization.test.ts):
 *   - email-triggers 6: internal keys, unchanged.
 *   - dunning 3 + reengagement 3: ADD the key their cron/webhook caller
 *     already uses (so the seam's write lines up with the caller's guard and
 *     the latent double-send closes). This is the ONLY dedupKey change vs the
 *     golden.
 *   - everything else transactional/lifecycle: dedup:null (send every time —
 *     deduping receipts / like / comment / reminders / purchase confirmations
 *     would be a BUG). Their existing call-site dedup is untouched.
 */

import {
  BRAND_COLOR,
  BRAND,
  BRAND_LIGHT,
  INK,
  INK_SOFT,
  MUTED,
  escapeHtml,
  wrapCore,
  wrapCard,
  wrapCardWithFooter,
  ctaCore,
  cta,
  ctaBlock,
  unsubAnchorCore,
  unsubManageFooter,
  unsubUnsubscribeFooter,
  promoBlock,
  dangerBlock,
  quote,
  pathPrimer,
  type PathValue,
} from "@/lib/email/theme";

// Resolved once at import time — mirrors every source file's module-level
// `const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? "https://fivemcoach.com"`.
const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? "https://fivemcoach.com";

// ─── Category taxonomy ──────────────────────────────────────

export type CampaignCategory =
  | "transactional" // receipts, purchase/membership confirmations, notifications
  | "lifecycle" // activation / inactivity / winback / upgrade cron nudges
  | "welcome"
  | "drip"
  | "conversion"
  | "dunning"
  | "reengagement"
  | "service"
  | "trigger";

// ─── Campaign shape ─────────────────────────────────────────

/**
 * A campaign renders from a typed `data` payload. `subject` and `render` are
 * pure. `dedup` returns the EmailLog template key when this campaign's policy
 * dedups, else null (send every time).
 */
export interface Campaign<TData> {
  id: string;
  category: CampaignCategory;
  subject: (data: TData) => string;
  render: (data: TData) => string;
  dedup: ((data: TData) => string) | null;
  /**
   * Which identifier the unsubscribe link is keyed off. Default "userId".
   * The two upgrade-prompt campaigns historically minted the unsub URL from
   * the recipient EMAIL (they called unsubscribeFooterHtml(to) with the email,
   * not the userId) — so their link contains userId=<email>. Preserved to keep
   * the golden bytes identical; FOLLOW-UP: reconcile to userId in 03c+ (it is
   * arguably a latent bug that the unsub link is keyed by email).
   */
  unsubFrom?: "userId" | "email";
}

/** Helper to build an entry with inference. */
function campaign<TData>(entry: Campaign<TData>): Campaign<TData> {
  return entry;
}

// ===========================================================================
// email.ts — transactional + lifecycle (core blue chrome)
// ===========================================================================

export interface WelcomeEmailData {
  displayName: string;
  tierName: string;
}
const emailWelcomeEmail = campaign<WelcomeEmailData>({
  id: "email.sendWelcomeEmail",
  category: "transactional",
  dedup: null,
  subject: (d) => `Welcome to FiveM Coach by Quasar, ${d.displayName}!`,
  render: (d) =>
    wrapCore(
      `
    <h2 style="margin:0 0 16px;font-size:20px;font-weight:700;color:#111827;">
      Welcome aboard, ${escapeHtml(d.displayName)}!
    </h2>
    <p style="margin:0 0 12px;font-size:15px;line-height:1.6;color:#374151;">
      You're now subscribed to the <strong style="color:${BRAND_COLOR};">${escapeHtml(d.tierName)}</strong> plan.
      Your learning journey starts here.
    </p>
    <p style="margin:0 0 8px;font-size:15px;line-height:1.6;color:#374151;">
      Here's what you can do next:
    </p>
    <ul style="margin:0 0 16px;padding-left:20px;font-size:14px;line-height:1.8;color:#374151;">
      <li>Browse the course library and start learning</li>
      <li>Introduce yourself in the community</li>
      <li>Check out upcoming live events on the calendar</li>
    </ul>
    ${ctaCore("Go to Classroom", `${SITE_URL}/classroom`)}
  `,
      SITE_URL,
    ),
});

export interface LikeNotificationData {
  displayName: string;
  postTitle: string;
  likerName: string;
}
const emailLikeNotification = campaign<LikeNotificationData>({
  id: "email.sendLikeNotificationEmail",
  category: "transactional",
  dedup: null,
  subject: (d) => `${d.likerName} liked your post`,
  render: (d) =>
    wrapCore(
      `
    <h2 style="margin:0 0 16px;font-size:20px;font-weight:700;color:#111827;">
      Someone liked your post
    </h2>
    <p style="margin:0 0 16px;font-size:15px;line-height:1.6;color:#374151;">
      Hey ${escapeHtml(d.displayName)}, <strong>${escapeHtml(d.likerName)}</strong> liked your post:
    </p>
    <div style="background-color:#E0F2FF;border-left:4px solid ${BRAND_COLOR};padding:12px 16px;border-radius:0 8px 8px 0;margin:0 0 16px;">
      <p style="margin:0;font-size:14px;font-weight:600;color:#111827;">${escapeHtml(d.postTitle)}</p>
    </div>
    ${ctaCore("View Post", `${SITE_URL}/`)}
  `,
      SITE_URL,
    ),
});

export interface CommentNotificationData {
  displayName: string;
  postTitle: string;
  commenterName: string;
  commentPreview: string;
}
const emailCommentNotification = campaign<CommentNotificationData>({
  id: "email.sendCommentNotificationEmail",
  category: "transactional",
  dedup: null,
  subject: (d) => `${d.commenterName} commented on your post`,
  render: (d) =>
    wrapCore(
      `
    <h2 style="margin:0 0 16px;font-size:20px;font-weight:700;color:#111827;">
      New comment on your post
    </h2>
    <p style="margin:0 0 16px;font-size:15px;line-height:1.6;color:#374151;">
      Hey ${escapeHtml(d.displayName)}, <strong>${escapeHtml(d.commenterName)}</strong> commented on your post:
    </p>
    <div style="background-color:#E0F2FF;border-left:4px solid ${BRAND_COLOR};padding:12px 16px;border-radius:0 8px 8px 0;margin:0 0 8px;">
      <p style="margin:0 0 4px;font-size:14px;font-weight:600;color:#111827;">${escapeHtml(d.postTitle)}</p>
    </div>
    <div style="background-color:#f3f4f6;padding:12px 16px;border-radius:8px;margin:0 0 16px;">
      <p style="margin:0;font-size:14px;color:#374151;font-style:italic;">"${escapeHtml(d.commentPreview)}"</p>
    </div>
    ${ctaCore("View Comment", `${SITE_URL}/`)}
  `,
      SITE_URL,
    ),
});

export interface EventReminderData {
  displayName: string;
  eventTitle: string;
  eventDate: string;
  eventUrl: string;
}
const emailEventReminder = campaign<EventReminderData>({
  id: "email.sendEventReminderEmail",
  category: "transactional",
  dedup: null,
  subject: (d) => `Reminder: ${d.eventTitle} is tomorrow`,
  render: (d) =>
    wrapCore(
      `
    <h2 style="margin:0 0 16px;font-size:20px;font-weight:700;color:#111827;">
      Event Reminder
    </h2>
    <p style="margin:0 0 16px;font-size:15px;line-height:1.6;color:#374151;">
      Hey ${escapeHtml(d.displayName)}, just a heads up, you have an event coming up in 24 hours:
    </p>
    <div style="background-color:#E0F2FF;border-left:4px solid ${BRAND_COLOR};padding:16px;border-radius:0 8px 8px 0;margin:0 0 16px;">
      <p style="margin:0 0 4px;font-size:16px;font-weight:700;color:#111827;">${escapeHtml(d.eventTitle)}</p>
      <p style="margin:0;font-size:14px;color:#6b7280;">${escapeHtml(d.eventDate)}</p>
    </div>
    ${ctaCore("View Event", d.eventUrl.startsWith("http") ? d.eventUrl : `${SITE_URL}${d.eventUrl}`)}
  `,
      SITE_URL,
    ),
});

export interface PaymentFailedData {
  displayName: string;
}
const emailPaymentFailed = campaign<PaymentFailedData>({
  id: "email.sendPaymentFailedEmail",
  category: "transactional",
  dedup: null,
  subject: () => "Action required: Payment failed",
  render: (d) =>
    wrapCore(
      `
    <h2 style="margin:0 0 16px;font-size:20px;font-weight:700;color:#111827;">
      Payment Failed
    </h2>
    <p style="margin:0 0 16px;font-size:15px;line-height:1.6;color:#374151;">
      Hey ${escapeHtml(d.displayName)}, we were unable to process your latest subscription payment.
      Please update your payment method to avoid losing access to your courses and community features.
    </p>
    <div style="background-color:#fef2f2;border-left:4px solid #ef4444;padding:12px 16px;border-radius:0 8px 8px 0;margin:0 0 16px;">
      <p style="margin:0;font-size:14px;color:#991b1b;">
        Your access may be restricted if payment is not resolved soon.
      </p>
    </div>
    ${ctaCore("Update Payment Method", `${SITE_URL}/account`)}
  `,
      SITE_URL,
    ),
});

export interface ReceiptData {
  description: string;
  amountLabel: string;
  dateLabel: string;
  receiptUrl: string;
}
const emailReceipt = campaign<ReceiptData>({
  id: "email.sendReceiptEmail",
  category: "transactional",
  dedup: null,
  subject: () => "Your receipt from FiveM Coach by Quasar",
  render: (d) =>
    wrapCore(
      `
    <h2 style="margin:0 0 16px;font-size:20px;font-weight:700;color:#111827;">
      Your receipt
    </h2>
    <p style="margin:0 0 16px;font-size:15px;line-height:1.6;color:#374151;">
      Here is the receipt you asked for. You can view it online or download the PDF from the same page.
    </p>
    <div style="background-color:#f3f4f6;border-radius:8px;padding:16px;margin:0 0 16px;">
      <p style="margin:0 0 4px;font-size:14px;color:#111827;font-weight:600;">${escapeHtml(d.description)}</p>
      <p style="margin:0;font-size:14px;color:#374151;">${escapeHtml(d.amountLabel)} on ${escapeHtml(d.dateLabel)}</p>
    </div>
    ${ctaCore("View receipt", d.receiptUrl)}
  `,
      SITE_URL,
    ),
});

export interface PurchaseConfirmationData {
  productTitle: string;
  accessUrl: string;
}
const emailPurchaseConfirmation = campaign<PurchaseConfirmationData>({
  id: "email.sendPurchaseConfirmation",
  category: "transactional",
  dedup: null,
  subject: (d) => `Your ${d.productTitle} is ready`,
  render: (d) =>
    wrapCore(
      `
    <h2 style="margin:0 0 16px;font-size:20px;font-weight:700;color:#111827;">
      Your ${escapeHtml(d.productTitle)} is ready
    </h2>
    <p style="margin:0 0 12px;font-size:15px;line-height:1.6;color:#374151;">
      Thanks for your purchase! You now have full access to
      <strong style="color:${BRAND_COLOR};">${escapeHtml(d.productTitle)}</strong>.
    </p>
    <p style="margin:0 0 8px;font-size:15px;line-height:1.6;color:#374151;">
      Start with: open the resource and work through the first section. Most members
      see results within the first 48 hours.
    </p>
    ${ctaCore("Access Your Purchase", d.accessUrl.startsWith("http") ? d.accessUrl : `${SITE_URL}${d.accessUrl}`)}
  `,
      SITE_URL,
    ),
});

export interface MembershipWelcomeData {
  tierName: string;
}
const emailMembershipWelcome = campaign<MembershipWelcomeData>({
  id: "email.sendMembershipWelcome",
  category: "transactional",
  dedup: null,
  subject: () => "Welcome to FiveM Coach by Quasar",
  render: (d) =>
    wrapCore(
      `
    <h2 style="margin:0 0 16px;font-size:20px;font-weight:700;color:#111827;">
      Welcome to FiveM Coach by Quasar
    </h2>
    <p style="margin:0 0 12px;font-size:15px;line-height:1.6;color:#374151;">
      You're now a <strong style="color:${BRAND_COLOR};">${escapeHtml(d.tierName)}</strong> member.
      Everything in your plan is unlocked and ready to go.
    </p>
    <p style="margin:0 0 8px;font-size:15px;line-height:1.6;color:#374151;">
      Your first step: <strong>pick your path</strong>. Server Creator or Script Creator -
      we'll customize your experience so you get results fast.
    </p>
    ${ctaCore("Pick Your Path", `${SITE_URL}/onboarding`)}
  `,
      SITE_URL,
    ),
});

// ── Lifecycle (email.ts) — some render an unsubscribe footer that needs the
//    resolved unsubscribe URL. The renderer takes it in `data.unsubUrl`. ──

export interface ActivationReminderData {
  pathLabel: string;
  taskTitle: string;
  taskUrl: string;
  unsubUrl: string;
}
const emailActivationReminder = campaign<ActivationReminderData>({
  id: "email.sendActivationReminder",
  category: "lifecycle",
  dedup: null,
  subject: () => "Your first step is waiting",
  render: (d) =>
    wrapCore(
      `
    <h2 style="margin:0 0 16px;font-size:20px;font-weight:700;color:#111827;">
      Your first step is waiting
    </h2>
    <p style="margin:0 0 12px;font-size:15px;line-height:1.6;color:#374151;">
      Your <strong style="color:${BRAND_COLOR};">${escapeHtml(d.pathLabel)}</strong> path starts with:
      <strong>${escapeHtml(d.taskTitle)}</strong>.
    </p>
    <p style="margin:0 0 8px;font-size:15px;line-height:1.6;color:#374151;">
      It takes less than 10 minutes and sets the foundation for everything that follows. Jump in now.
    </p>
    ${ctaCore("Start Your First Task", d.taskUrl.startsWith("http") ? d.taskUrl : `${SITE_URL}${d.taskUrl}`)}
    <p style="margin:16px 0 0;font-size:12px;color:#9ca3af;">
      ${unsubAnchorCore(d.unsubUrl)}
    </p>
  `,
      SITE_URL,
    ),
});

export interface ActivationCompleteData {
  displayName: string;
}
const emailActivationComplete = campaign<ActivationCompleteData>({
  id: "email.sendActivationComplete",
  category: "lifecycle",
  dedup: null,
  subject: () => "You crushed your first 7 days",
  render: (d) =>
    wrapCore(
      `
    <h2 style="margin:0 0 16px;font-size:20px;font-weight:700;color:#111827;">
      You crushed your first 7 days
    </h2>
    <p style="margin:0 0 12px;font-size:15px;line-height:1.6;color:#374151;">
      ${escapeHtml(d.displayName)}, you completed every activation task. That puts you ahead of most members.
    </p>
    <p style="margin:0 0 8px;font-size:15px;line-height:1.6;color:#374151;">
      Your dashboard has your full progress, next milestones, and recommended courses. Keep the momentum going.
    </p>
    ${ctaCore("View Your Dashboard", `${SITE_URL}/dashboard`)}
  `,
      SITE_URL,
    ),
});

export interface InactiveReminder7dData {
  pathLabel: string;
  nextTask: string;
  taskUrl: string;
  unsubUrl: string;
}
const emailInactiveReminder7d = campaign<InactiveReminder7dData>({
  id: "email.sendInactiveReminder7d",
  category: "lifecycle",
  dedup: null,
  subject: (d) => `Your ${d.pathLabel} journey is waiting`,
  render: (d) =>
    wrapCore(
      `
    <h2 style="margin:0 0 16px;font-size:20px;font-weight:700;color:#111827;">
      Your ${escapeHtml(d.pathLabel)} journey is waiting
    </h2>
    <p style="margin:0 0 12px;font-size:15px;line-height:1.6;color:#374151;">
      It's been a week since your last visit. Your next step is ready:
      <strong>${escapeHtml(d.nextTask)}</strong>.
    </p>
    <p style="margin:0 0 8px;font-size:15px;line-height:1.6;color:#374151;">
      Pick up where you left off, it only takes a few minutes to get back on track.
    </p>
    ${ctaCore("Continue Now", d.taskUrl.startsWith("http") ? d.taskUrl : `${SITE_URL}${d.taskUrl}`)}
    <p style="margin:16px 0 0;font-size:12px;color:#9ca3af;">
      ${unsubAnchorCore(d.unsubUrl)}
    </p>
  `,
      SITE_URL,
    ),
});

export interface InactiveReminder14dData {
  pathLabel: string;
  unsubUrl: string;
}
const emailInactiveReminder14d = campaign<InactiveReminder14dData>({
  id: "email.sendInactiveReminder14d",
  category: "lifecycle",
  dedup: null,
  subject: () => "Need a hand?",
  render: (d) =>
    wrapCore(
      `
    <h2 style="margin:0 0 16px;font-size:20px;font-weight:700;color:#111827;">
      Need a hand?
    </h2>
    <p style="margin:0 0 12px;font-size:15px;line-height:1.6;color:#374151;">
      It's been two weeks since you last logged in. We get it, life happens.
    </p>
    <p style="margin:0 0 8px;font-size:15px;line-height:1.6;color:#374151;">
      If you're stuck or unsure where to go next on your <strong style="color:${BRAND_COLOR};">${escapeHtml(d.pathLabel)}</strong> path,
      the community is here to help. Drop a post and someone will point you in the right direction.
    </p>
    ${ctaCore("Get Help in Community", `${SITE_URL}/`)}
    <p style="margin:16px 0 0;font-size:12px;color:#9ca3af;">
      ${unsubAnchorCore(d.unsubUrl)}
    </p>
  `,
      SITE_URL,
    ),
});

export interface PostCancelData {
  accessEndDate: string;
}
const emailPostCancel = campaign<PostCancelData>({
  id: "email.sendPostCancel",
  category: "lifecycle",
  dedup: null,
  subject: () => "We're sorry to see you go",
  render: (d) =>
    wrapCore(
      `
    <h2 style="margin:0 0 16px;font-size:20px;font-weight:700;color:#111827;">
      We're sorry to see you go
    </h2>
    <p style="margin:0 0 12px;font-size:15px;line-height:1.6;color:#374151;">
      Your membership has been cancelled. You'll keep full access until <strong>${escapeHtml(d.accessEndDate)}</strong>.
    </p>
    <p style="margin:0 0 8px;font-size:15px;line-height:1.6;color:#374151;">
      Your progress, posts, and profile will always be here. If you ever want to come back,
      reactivating takes one click.
    </p>
    ${ctaCore("Reactivate Membership", `${SITE_URL}/account`)}
  `,
      SITE_URL,
    ),
});

export interface ActivationReminderDay4Data {
  pathLabel: string;
  taskTitle: string;
  taskUrl: string;
  unsubUrl: string;
}
const emailActivationReminderDay4 = campaign<ActivationReminderDay4Data>({
  id: "email.sendActivationReminderDay4",
  category: "lifecycle",
  dedup: null,
  subject: () => "You're halfway through your activation week",
  render: (d) =>
    wrapCore(
      `
    <h2 style="margin:0 0 16px;font-size:20px;font-weight:700;color:#111827;">
      You're halfway through your activation week
    </h2>
    <p style="margin:0 0 12px;font-size:15px;line-height:1.6;color:#374151;">
      Your <strong style="color:${BRAND_COLOR};">${escapeHtml(d.pathLabel)}</strong> path is moving.
      Your next task: <strong>${escapeHtml(d.taskTitle)}</strong>.
    </p>
    <p style="margin:0 0 8px;font-size:15px;line-height:1.6;color:#374151;">
      Members who complete their activation week are 3x more likely to hit their first milestone. You're on track, keep going.
    </p>
    ${ctaCore("Continue Your Task", d.taskUrl.startsWith("http") ? d.taskUrl : `${SITE_URL}${d.taskUrl}`)}
    <p style="margin:16px 0 0;font-size:12px;color:#9ca3af;">
      ${unsubAnchorCore(d.unsubUrl)}
    </p>
  `,
      SITE_URL,
    ),
});

export interface ActivationReminderDay6Data {
  pathLabel: string;
  taskTitle: string;
  taskUrl: string;
  unsubUrl: string;
}
const emailActivationReminderDay6 = campaign<ActivationReminderDay6Data>({
  id: "email.sendActivationReminderDay6",
  category: "lifecycle",
  dedup: null,
  subject: () => "Last day to complete your activation",
  render: (d) =>
    wrapCore…10237 tokens truncated…munity posts and referral earnings stay with you.
      </p>
      ${unsubManageFooter(d.unsubUrl)}
    `);
  },
});

// ===========================================================================
// email-reengagement.ts (card shell, amber) — dedup ADDED to match cron keys
// ===========================================================================

export interface ReengagementData {
  displayName: string;
  tierName: string;
  unsubUrl: string;
}
const reengagementPaused = campaign<ReengagementData>({
  id: "reengagement.sendReengagement_Paused",
  category: "reengagement",
  dedup: () => "reengagement_paused",
  subject: (d) => `Your ${d.tierName} account went quiet, everything ok?`,
  render: (d) => {
    const greeting = d.displayName ? `${d.displayName}, ` : "";
    return wrapCard(`
      <h2 style="margin:0 0 14px;font-size:22px;color:${INK};font-weight:700;line-height:1.25;">
        We noticed you paused.
      </h2>
      <p style="margin:0 0 14px;font-size:15px;color:${INK_SOFT};line-height:1.6;">
        ${greeting}it's been a couple of weeks. That's almost always a systems problem, not a you problem.
      </p>
      <p style="margin:0 0 14px;font-size:15px;color:${INK_SOFT};line-height:1.6;">
        Three things usually cause the pause:
      </p>
      <ul style="margin:0 0 18px;padding-left:20px;font-size:14px;color:${INK_SOFT};line-height:1.8;">
        <li>You hit a script conflict or error you can't decode</li>
        <li>You're stuck choosing between ESX, QBCore, or ox</li>
        <li>Life got busy and momentum stalled</li>
      </ul>
      <p style="margin:0 0 14px;font-size:15px;color:${INK_SOFT};line-height:1.6;">
        All three are fixable in under a week. Reply to this email or drop it in Discord, the team will unstick you directly.
      </p>
      ${cta("Jump back in", `${SITE_URL}/dashboard`)}
      <p style="margin:14px 0 0;font-size:13px;color:${MUTED};line-height:1.6;">
        We read every reply. No bots. No funnels.
      </p>
      ${unsubManageFooter(d.unsubUrl)}
    `);
  },
});

const reengagementStalled = campaign<ReengagementData>({
  id: "reengagement.sendReengagement_Stalled",
  category: "reengagement",
  dedup: () => "reengagement_stalled",
  subject: () => "3 weeks since your last milestone, let's fix that",
  render: (d) => {
    const greeting = d.displayName ? `${d.displayName}, ` : "";
    return wrapCard(`
      <h2 style="margin:0 0 14px;font-size:22px;color:${INK};font-weight:700;line-height:1.25;">
        Your roadmap is idle. That's our cue to step in.
      </h2>
      <p style="margin:0 0 14px;font-size:15px;color:${INK_SOFT};line-height:1.6;">
        ${greeting}three weeks of silence on a ${d.tierName} account almost always means one of two things, and both have quick unlocks.
      </p>
      <div style="background:${BRAND_LIGHT};border-radius:10px;padding:16px 18px;margin:0 0 18px;">
        <p style="margin:0 0 8px;font-size:13px;color:${INK};font-weight:600;">Option 1: Roadmap reset.</p>
        <p style="margin:0;font-size:14px;color:${INK_SOFT};line-height:1.6;">
          The team rebuilds your next 3 milestones around what's actually blocking you right now.
        </p>
      </div>
      <div style="background:${BRAND_LIGHT};border-radius:10px;padding:16px 18px;margin:0 0 18px;">
        <p style="margin:0 0 8px;font-size:13px;color:${INK};font-weight:600;">Option 2: Written diagnosis.</p>
        <p style="margin:0;font-size:14px;color:${INK_SOFT};line-height:1.6;">
          Send your server.cfg and last 50 error log lines. We send back the fix in 24 hours.
        </p>
      </div>
      ${cta("Reset my roadmap", `${SITE_URL}/dashboard`)}
      <p style="margin:14px 0 0;font-size:13px;color:${MUTED};line-height:1.6;">
        Reply with "reset" or "diagnosis", we'll take it from there.
      </p>
      ${unsubManageFooter(d.unsubUrl)}
    `);
  },
});

const reengagementConcierge = campaign<ReengagementData>({
  id: "reengagement.sendReengagement_Concierge",
  category: "reengagement",
  dedup: () => "reengagement_concierge",
  subject: () => "15-minute reset call, on us",
  render: (d) => {
    const greeting = d.displayName ? `${d.displayName}, ` : "";
    return wrapCard(`
      <h2 style="margin:0 0 14px;font-size:22px;color:${INK};font-weight:700;line-height:1.25;">
        Kishi here. I want to help you before you cancel.
      </h2>
      <p style="margin:0 0 14px;font-size:15px;color:${INK_SOFT};line-height:1.6;">
        ${greeting}your ${d.tierName} account hasn't moved in a while. That's on us, not you.
      </p>
      <p style="margin:0 0 14px;font-size:15px;color:${INK_SOFT};line-height:1.6;">
        Book a 15-minute call. No pitch. We diagnose what's blocking you and leave you with one concrete unlock, script pick, server fix, roadmap reset, or a clean exit if QU isn't the right fit.
      </p>
      <p style="margin:0 0 8px;font-size:15px;color:${INK_SOFT};line-height:1.6;">What you get in 15 minutes:</p>
      <ul style="margin:0 0 18px;padding-left:20px;font-size:14px;color:${INK_SOFT};line-height:1.8;">
        <li>A direct read on what's blocking your build</li>
        <li>One specific next action, written out for you</li>
        <li>Zero sales pressure, this is about getting you unstuck</li>
      </ul>
      ${cta("Book my 15-min reset call", `${SITE_URL}/contact?type=reset`)}
      <p style="margin:14px 0 0;font-size:13px;color:${MUTED};line-height:1.6;">
        If QU isn't the right fit anymore, I'll cancel your sub myself, no hard feelings.
      </p>
      ${unsubManageFooter(d.unsubUrl)}
    `);
  },
});

// ===========================================================================
// email-service.ts (card shell, amber) — RAW/UNESCAPED interpolation PRESERVED
// ===========================================================================
//
// FOLLOW-UP (do NOT fix in this pass): productTitle, name, and
// ticketInstructions are interpolated WITHOUT escapeHtml. Escaping them here
// would change the golden html. Left verbatim; flagged for 03c+.

export interface ServiceDeliveryData {
  displayName: string | null;
  purchaseId: string;
  productTitle: string;
  deliveryChannel: string;
  ticketInstructions: string;
  unsubUrl: string;
}
const serviceDelivery = campaign<ServiceDeliveryData>({
  id: "service.sendServiceDelivery",
  category: "service",
  dedup: null,
  subject: (d) => {
    const isDiscord = d.deliveryChannel === "discord";
    return isDiscord
      ? `${d.productTitle}, your private channel is opening`
      : `${d.productTitle}, ticket opened, next step inside`;
  },
  render: (d) => {
    const name = d.displayName?.split(" ")[0] ?? "there";
    const ticketsUrl = `${SITE_URL}/services/tickets?p=${d.purchaseId}`;
    const discordUrl = DISCORD_INVITE_URL;
    const isDiscord = d.deliveryChannel === "discord";

    const instructionsHtml = d.ticketInstructions
      ? `<div style="margin:20px 0;padding:16px;background:#fef3c7;border-radius:8px;border-left:3px solid ${BRAND};">
         <p style="margin:0;font-size:13px;font-weight:600;color:${INK};text-transform:uppercase;letter-spacing:0.05em;">What we need from you</p>
         <p style="margin:8px 0 0;font-size:14px;line-height:1.6;color:${INK_SOFT};white-space:pre-line;">${d.ticketInstructions}</p>
       </div>`
      : "";

    const body = isDiscord
      ? `
    <h1 style="margin:0 0 8px;font-size:22px;font-weight:700;color:${INK};">
      Welcome in, ${name}.
    </h1>
    <p style="margin:0 0 16px;font-size:15px;line-height:1.6;color:${INK_SOFT};">
      Payment confirmed. Your private Discord channel for <strong>${d.productTitle}</strong> is opening now. Your Quasar strategist messages you within 24 hours.
    </p>
    ${instructionsHtml}
    ${cta("Open Discord", discordUrl)}
    <p style="margin:16px 0 0;font-size:13px;color:${INK_SOFT};">
      Can't find the channel? Reply to this email and we'll resend the invite.
    </p>
    ${unsubManageFooter(d.unsubUrl)}`
      : `
    <h1 style="margin:0 0 8px;font-size:22px;font-weight:700;color:${INK};">
      Your ticket is open, ${name}.
    </h1>
    <p style="margin:0 0 16px;font-size:15px;line-height:1.6;color:${INK_SOFT};">
      Payment confirmed for <strong>${d.productTitle}</strong>. We created a private ticket inside your dashboard. Add your details and a Quasar engineer picks it up.
    </p>
    ${instructionsHtml}
    ${cta("Open my ticket", ticketsUrl)}
    <p style="margin:16px 0 0;font-size:13px;color:${INK_SOFT};">
      The faster you fill in details, the faster we ship. Most tickets get a first response inside 12 business hours.
    </p>
    ${unsubManageFooter(d.unsubUrl)}`;

    return wrapCard(body);
  },
});

// ===========================================================================
// email-triggers.ts (card shell, amber, ctaBlock + unsubUnsubscribe)
// INTERNAL dedup preserved (their exact template keys).
// ===========================================================================

export interface TriggerData {
  displayName: string;
  unsubUrl: string;
}
const triggerFirstLesson = campaign<TriggerData>({
  id: "triggers.triggerFirstLessonComplete",
  category: "trigger",
  dedup: () => "trigger_first_lesson",
  subject: () => "You're already in the top 30%",
  render: (d) =>
    wrapCard(`
      <h2 style="margin:0 0 14px;font-size:22px;color:${INK};font-weight:700;line-height:1.25;">
        First lesson cleared. Most never make it this far.
      </h2>
      <p style="margin:0 0 14px;font-size:15px;color:${INK_SOFT};line-height:1.6;">
        ${escapeHtml(d.displayName)}, you just did something 70% of new
        members skip. That's the single best predictor of who builds a live
        server by Day 30.
      </p>
      <p style="margin:0 0 8px;font-size:15px;color:${INK_SOFT};line-height:1.6;">Your next unlock:</p>
      <ul style="margin:0 0 18px;padding-left:20px;font-size:14px;color:${INK_SOFT};line-height:1.8;">
        <li>Finish the 7-day activation checklist</li>
        <li>Hit 3 milestones to unlock your referral link</li>
        <li>Post one intro in the community, fastest way to get help</li>
      </ul>
      ${cta("Continue my roadmap", `${SITE_URL}/dashboard`)}
      ${unsubUnsubscribeFooter(d.unsubUrl)}
    `),
});

const triggerFirstMilestone = campaign<TriggerData>({
  id: "triggers.triggerFirstMilestoneComplete",
  category: "trigger",
  dedup: () => "trigger_first_milestone",
  subject: () => "Milestone logged. Here is your next one.",
  render: (d) =>
    wrapCard(`
      <h2 style="margin:0 0 14px;font-size:22px;color:${INK};font-weight:700;line-height:1.25;">
        Milestone 1 done. Here's what unlocks at Milestone 3.
      </h2>
      <p style="margin:0 0 14px;font-size:15px;color:${INK_SOFT};line-height:1.6;">
        Hit three milestones in your first 14 days and your referral link
        activates. Refer one friend, get one month free. They get 20% off
        their first month.
      </p>
      <p style="margin:0 0 14px;font-size:15px;color:${INK_SOFT};line-height:1.6;">
        Members who hit three milestones stay on the platform 4x longer.
        The correlation is strong enough that we use it as our retention gate.
      </p>
      ${cta("See my next milestone", `${SITE_URL}/dashboard`)}
      ${unsubUnsubscribeFooter(d.unsubUrl)}
    `),
});

export interface ReferralUnlockedData {
  displayName: string;
  referralCode: string;
  unsubUrl: string;
}
const triggerReferralUnlocked = campaign<ReferralUnlockedData>({
  id: "triggers.triggerReferralUnlocked",
  category: "trigger",
  dedup: () => "trigger_referral_unlocked",
  subject: () => "You unlocked your referral link",
  render: (d) => {
    const referralUrl = `${SITE_URL}/?ref=${encodeURIComponent(d.referralCode)}`;
    return wrapCard(`
      <h2 style="margin:0 0 14px;font-size:22px;color:${INK};font-weight:700;line-height:1.25;">
        Three milestones done. Your link is live.
      </h2>
      <p style="margin:0 0 14px;font-size:15px;color:${INK_SOFT};line-height:1.6;">
        ${escapeHtml(d.displayName)}, every friend who joins through your
        link gets <strong>20% off their first month</strong>. You get
        <strong>one full month free</strong>.
      </p>
      <div style="background:${BRAND_LIGHT};border:1px solid ${BRAND};border-radius:8px;padding:14px 18px;margin:0 0 18px;">
        <p style="margin:0 0 6px;font-size:12px;color:${INK};font-weight:600;text-transform:uppercase;letter-spacing:0.05em;">Your link</p>
        <p style="margin:0;font-size:13px;color:${INK_SOFT};word-break:break-all;font-family:monospace;">${referralUrl}</p>
      </div>
      ${cta("Copy my link", referralUrl)}
      <p style="margin:14px 0 0;font-size:13px;color:${MUTED};line-height:1.6;">
        Commission is 20% of their first payment, credited to your account.
        No cap on referrals. Track everything in your dashboard.
      </p>
      ${unsubUnsubscribeFooter(d.unsubUrl)}
    `);
  },
});

const triggerFrameworkModule = campaign<TriggerData>({
  id: "triggers.triggerFrameworkModuleComplete",
  category: "trigger",
  dedup: () => "trigger_framework_module_elite_upsell",
  subject: () => "You out-paced Builder. Here's Elite with this month credited.",
  render: (d) =>
    wrapCard(`
      <h2 style="margin:0 0 14px;font-size:22px;color:${INK};font-weight:700;line-height:1.25;">
        You just finished your framework module.
      </h2>
      <p style="margin:0 0 14px;font-size:15px;color:${INK_SOFT};line-height:1.6;">
        That's the point where having the team in your corner changes the most.
        Here's what flips the second you upgrade:
      </p>
      <ul style="margin:0 0 18px;padding-left:20px;font-size:14px;color:${INK_SOFT};line-height:1.8;">
        <li>Our devs on your <code style="background:#f5f5f4;padding:1px 5px;border-radius:4px;font-size:12px;">server.cfg</code> errors in Dev Help</li>
        <li>Ask the team anything, answered under 24h Mon-Fri</li>
        <li>Quasar Scripts member pricing</li>
        <li>1 month free VPS hosting</li>
        <li>Quarterly roadmap refresh, your plan kept current</li>
      </ul>
      <div style="background:${BRAND_LIGHT};border-left:3px solid ${BRAND};border-radius:0 8px 8px 0;padding:14px 18px;margin:0 0 18px;">
        <p style="margin:0;font-size:14px;color:${INK};font-weight:600;">
          We credit this month's Builder payment toward your first Elite month.
        </p>
        <p style="margin:6px 0 0;font-size:13px;color:${INK_SOFT};">
          Zero additional cost to switch right now.
        </p>
      </div>
      ${cta("Upgrade and credit my payment", `${SITE_URL}/checkout?tier=elite&billing=yearly&credit=pro`)}
      ${unsubUnsubscribeFooter(d.unsubUrl)}
    `),
});

export interface FifthMilestoneData {
  displayName: string;
  remaining: number;
  unsubUrl: string;
}
const triggerFifthMilestone = campaign<FifthMilestoneData>({
  id: "triggers.triggerFifthMilestoneComplete",
  category: "trigger",
  dedup: () => "trigger_fifth_milestone",
  subject: () => "Milestone 5 done. You're in the top 6% of members.",
  render: (d) =>
    wrapCard(`
      <h2 style="margin:0 0 14px;font-size:22px;color:${INK};font-weight:700;line-height:1.25;">
        Five milestones done. This is the finish line zone.
      </h2>
      <p style="margin:0 0 14px;font-size:15px;color:${INK_SOFT};line-height:1.6;">
        ${escapeHtml(d.displayName)}, only 6% of members reach milestone 5.
        Most stall at 2 or 3 because complexity spikes here. You didn't.
      </p>
      <p style="margin:0 0 14px;font-size:15px;color:${INK_SOFT};line-height:1.6;">
        ${d.remaining > 0
          ? `${d.remaining} milestone${d.remaining === 1 ? "" : "s"} left. At your pace, that's a single focused week.`
          : "Your path is one step from complete. Finish line mode."}
      </p>
      <p style="margin:0 0 14px;font-size:15px;color:${INK_SOFT};line-height:1.6;">
        Members who finish their path earn the "Path Complete" badge, get first access to new drops, and qualify for the featured member program.
      </p>
      ${cta("Finish my path", `${SITE_URL}/dashboard`)}
      ${unsubUnsubscribeFooter(d.unsubUrl)}
    `),
});

const triggerFirstPost = campaign<TriggerData>({
  id: "triggers.triggerFirstCommunityPost",
  category: "trigger",
  dedup: () => "trigger_first_post",
  subject: () => "Your post is live. Here's how to get replies fast.",
  render: (d) =>
    wrapCard(`
      <h2 style="margin:0 0 14px;font-size:22px;color:${INK};font-weight:700;line-height:1.25;">
        Your first post is up. Nice.
      </h2>
      <p style="margin:0 0 14px;font-size:15px;color:${INK_SOFT};line-height:1.6;">
        Three habits get posts answered in under four hours in our community:
      </p>
      <ol style="margin:0 0 18px;padding-left:20px;font-size:14px;color:${INK_SOFT};line-height:1.8;">
        <li>Put the error text in a code block (triple backticks)</li>
        <li>Tag the framework in the title: <code style="background:#f5f5f4;padding:1px 5px;border-radius:4px;font-size:12px;">[ESX]</code>, <code style="background:#f5f5f4;padding:1px 5px;border-radius:4px;font-size:12px;">[QBCore]</code>, <code style="background:#f5f5f4;padding:1px 5px;border-radius:4px;font-size:12px;">[QBox]</code></li>
        <li>Include the exact resource name and version</li>
      </ol>
      <p style="margin:0 0 14px;font-size:15px;color:${INK_SOFT};line-height:1.6;">
        Do those three and ~90% of posts get a same-day reply.
      </p>
      ${cta("Go to the feed", `${SITE_URL}/`)}
      ${unsubUnsubscribeFooter(d.unsubUrl)}
    `),
});

// ===========================================================================
// REGISTRY
// ===========================================================================

/**
 * Every campaign, keyed by id. `unknown` payload at the boundary — EmailSender
 * narrows per campaign id. The value type is intentionally erased so the map
 * can hold heterogeneous campaign payloads; callers go through EmailSender's
 * typed `send`.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const CAMPAIGNS: Record<string, Campaign<any>> = Object.fromEntries(
  [
    emailWelcomeEmail,
    emailLikeNotification,
    emailCommentNotification,
    emailEventReminder,
    emailPaymentFailed,
    emailReceipt,
    emailPurchaseConfirmation,
    emailMembershipWelcome,
    emailActivationReminder,
    emailActivationComplete,
    emailInactiveReminder7d,
    emailInactiveReminder14d,
    emailPostCancel,
    emailActivationReminderDay4,
    emailActivationReminderDay6,
    emailInactiveReminder21d,
    emailInactiveReminder30d,
    emailInactiveReminder60d,
    emailWinback14d,
    emailWinback30d,
    emailWinback60d,
    emailWinback90d,
    emailUpgradePrompt14d,
    emailUpgradePrompt30d,
    welcomeDay0,
    welcomeDay1,
    dripDay8,
    dripDay10,
    dripDay12,
    dripAnnualConversionDay60,
    dripTripwireServerAudit,
    dripTestimonialDay30,
    dripTestimonialDay60,
    conversionYearly,
    conversionTierUpgrade,
    dunningDay0,
    dunningDay3,
    dunningDay7,
    reengagementPaused,
    reengagementStalled,
    reengagementConcierge,
    serviceDelivery,
    triggerFirstLesson,
    triggerFirstMilestone,
    triggerReferralUnlocked,
    triggerFrameworkModule,
    triggerFifthMilestone,
    triggerFirstPost,
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
  ].map((c) => [c.id, c as Campaign<any>]),
);

