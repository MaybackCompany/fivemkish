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
    wrapCore(
      `
    <h2 style="margin:0 0 16px;font-size:20px;font-weight:700;color:#111827;">
      Last day to complete your activation
    </h2>
    <p style="margin:0 0 12px;font-size:15px;line-height:1.6;color:#374151;">
      Tomorrow your activation week ends. You still need to complete:
      <strong>${escapeHtml(d.taskTitle)}</strong> on your
      <strong style="color:${BRAND_COLOR};">${escapeHtml(d.pathLabel)}</strong> path.
    </p>
    <p style="margin:0 0 8px;font-size:15px;line-height:1.6;color:#374151;">
      Finish today and you'll unlock your full dashboard with progress tracking, recommended courses, and next milestones.
    </p>
    ${ctaCore("Finish Now", d.taskUrl.startsWith("http") ? d.taskUrl : `${SITE_URL}${d.taskUrl}`)}
    <p style="margin:16px 0 0;font-size:12px;color:#9ca3af;">
      ${unsubAnchorCore(d.unsubUrl)}
    </p>
  `,
      SITE_URL,
    ),
});

export interface InactiveReminder21dData {
  pathLabel: string;
  unsubUrl: string;
}
const emailInactiveReminder21d = campaign<InactiveReminder21dData>({
  id: "email.sendInactiveReminder21d",
  category: "lifecycle",
  dedup: null,
  subject: () => "Your milestones are waiting",
  render: (d) =>
    wrapCore(
      `
    <h2 style="margin:0 0 16px;font-size:20px;font-weight:700;color:#111827;">
      Your milestones are waiting
    </h2>
    <p style="margin:0 0 12px;font-size:15px;line-height:1.6;color:#374151;">
      It's been three weeks since you last visited. Your
      <strong style="color:${BRAND_COLOR};">${escapeHtml(d.pathLabel)}</strong> milestones are still
      right where you left them.
    </p>
    <p style="margin:0 0 8px;font-size:15px;line-height:1.6;color:#374151;">
      Even 15 minutes this week will keep your momentum going. Jump back in and knock out your next milestone.
    </p>
    ${ctaCore("View Your Milestones", `${SITE_URL}/dashboard`)}
    <p style="margin:16px 0 0;font-size:12px;color:#9ca3af;">
      ${unsubAnchorCore(d.unsubUrl)}
    </p>
  `,
      SITE_URL,
    ),
});

export interface InactiveReminder30dData {
  pathLabel: string;
  unsubUrl: string;
}
const emailInactiveReminder30d = campaign<InactiveReminder30dData>({
  id: "email.sendInactiveReminder30d",
  category: "lifecycle",
  dedup: null,
  subject: () => "Consider pausing your membership",
  render: (d) =>
    wrapCore(
      `
    <h2 style="margin:0 0 16px;font-size:20px;font-weight:700;color:#111827;">
      Consider pausing your membership
    </h2>
    <p style="margin:0 0 12px;font-size:15px;line-height:1.6;color:#374151;">
      It's been a month since your last login to your
      <strong style="color:${BRAND_COLOR};">${escapeHtml(d.pathLabel)}</strong> path.
      We want to make sure you're getting value from your membership.
    </p>
    <p style="margin:0 0 8px;font-size:15px;line-height:1.6;color:#374151;">
      If life got busy, you can pause your subscription and come back when you're ready, your progress will be saved.
      Or jump back in today and pick up where you left off.
    </p>
    ${ctaCore("Manage Membership", `${SITE_URL}/account`)}
    <p style="margin:16px 0 0;font-size:12px;color:#9ca3af;">
      ${unsubAnchorCore(d.unsubUrl)}
    </p>
  `,
      SITE_URL,
    ),
});

export interface InactiveReminder60dData {
  pathLabel: string;
  unsubUrl: string;
}
const emailInactiveReminder60d = campaign<InactiveReminder60dData>({
  id: "email.sendInactiveReminder60d",
  category: "lifecycle",
  dedup: null,
  subject: () => "We miss you",
  render: (d) =>
    wrapCore(
      `
    <h2 style="margin:0 0 16px;font-size:20px;font-weight:700;color:#111827;">
      We miss you
    </h2>
    <p style="margin:0 0 12px;font-size:15px;line-height:1.6;color:#374151;">
      It's been two months since your last visit. Your
      <strong style="color:${BRAND_COLOR};">${escapeHtml(d.pathLabel)}</strong> progress is still saved,
      but we understand if your priorities have changed.
    </p>
    <p style="margin:0 0 8px;font-size:15px;line-height:1.6;color:#374151;">
      If you'd like to step away, you can downgrade or cancel anytime from your account page.
      And if you want to come back, we'll be here.
    </p>
    ${ctaCore("Manage Your Account", `${SITE_URL}/account`)}
    <p style="margin:16px 0 0;font-size:12px;color:#9ca3af;">
      ${unsubAnchorCore(d.unsubUrl)}
    </p>
  `,
      SITE_URL,
    ),
});

// ── Win-back (email.ts) ──

export interface WinbackData {
  unsubUrl: string;
}
const emailWinback14d = campaign<WinbackData>({
  id: "email.sendWinback14d",
  category: "lifecycle",
  dedup: null,
  subject: () => "Your seat is still reserved.",
  render: (d) =>
    wrapCore(
      `
    <h2 style="margin:0 0 16px;font-size:22px;font-weight:700;color:#111827;line-height:1.25;">
      Your seat is still reserved.
    </h2>
    <p style="margin:0 0 12px;font-size:15px;line-height:1.6;color:#374151;">
      It's been two weeks. Every post you wrote, every milestone you cleared, every roadmap step is still here.
    </p>
    <p style="margin:0 0 12px;font-size:15px;line-height:1.6;color:#374151;">
      Most cancellations trace to one of three things, script conflict you couldn't decode, framework indecision, or life getting loud. All three are fixable in a week.
    </p>
    <p style="margin:0 0 12px;font-size:15px;line-height:1.6;color:#374151;">
      Reactivate when you're ready. No pitch, no upsell.
    </p>
    ${ctaCore("Pick up where I left off", `${SITE_URL}/pricing`)}
    <p style="margin:16px 0 0;font-size:12px;color:#9ca3af;">
      ${unsubAnchorCore(d.unsubUrl)}
    </p>
  `,
      SITE_URL,
    ),
});

const emailWinback30d = campaign<WinbackData>({
  id: "email.sendWinback30d",
  category: "lifecycle",
  dedup: null,
  subject: () => "30 days out, 20% off your first month back",
  render: (d) =>
    wrapCore(
      `
    <h2 style="margin:0 0 16px;font-size:22px;font-weight:700;color:#111827;line-height:1.25;">
      30 days out. Here's 20% off your first month back.
    </h2>
    <p style="margin:0 0 12px;font-size:15px;line-height:1.6;color:#374151;">
      We've shipped new scripts, courses, and live-session replays since you left. Your progress is still intact.
    </p>
    <p style="margin:0 0 8px;font-size:15px;line-height:1.6;color:#374151;">
      Paste this code at checkout. One month to see what shipped, at 20% less.
    </p>
    ${promoBlock("WINBACK20", "20% off your first month, expires in 7 days")}
    ${ctaCore("Rejoin at 20% off", `${SITE_URL}/pricing`)}
    <p style="margin:16px 0 0;font-size:12px;color:#9ca3af;">
      ${unsubAnchorCore(d.unsubUrl)}
    </p>
  `,
      SITE_URL,
    ),
});

const emailWinback60d = campaign<WinbackData>({
  id: "email.sendWinback60d",
  category: "lifecycle",
  dedup: null,
  subject: () => "Half price. One month. No catch.",
  render: (d) =>
    wrapCore(
      `
    <h2 style="margin:0 0 16px;font-size:22px;font-weight:700;color:#111827;line-height:1.25;">
      Half price. One month. No catch.
    </h2>
    <p style="margin:0 0 12px;font-size:15px;line-height:1.6;color:#374151;">
      This is the sharpest offer we send. 50% off your first month back, the team wants you building again, not guessing.
    </p>
    <p style="margin:0 0 8px;font-size:15px;line-height:1.6;color:#374151;">
      Paste at checkout. Cancel anytime, no lock-in. If you're stuck, ask in Dev Help and our devs answer under 24h Mon-Fri.
    </p>
    ${promoBlock("WINBACK50", "50% off your first month, expires in 7 days")}
    ${ctaCore("Come back at 50% off", `${SITE_URL}/pricing`)}
    <p style="margin:16px 0 0;font-size:12px;color:#9ca3af;">
      ${unsubAnchorCore(d.unsubUrl)}
    </p>
  `,
      SITE_URL,
    ),
});

const emailWinback90d = campaign<WinbackData>({
  id: "email.sendWinback90d",
  category: "lifecycle",
  dedup: null,
  subject: () => "Last email. Annual offer. Then the door closes.",
  render: (d) =>
    wrapCore(
      `
    <h2 style="margin:0 0 16px;font-size:22px;font-weight:700;color:#111827;line-height:1.25;">
      Last email. One annual offer. Then the door closes.
    </h2>
    <p style="margin:0 0 12px;font-size:15px;line-height:1.6;color:#374151;">
      Ninety days out. We're sending this once. 40% off annual prepay, the same math our longest-running members lock in.
    </p>
    <p style="margin:0 0 8px;font-size:15px;line-height:1.6;color:#374151;">
      Twelve months of the full build system, the operator community, and answers from the team under 24h Mon-Fri.
    </p>
    ${promoBlock("WINBACKLIFE", "40% off annual prepay, expires in 7 days")}
    ${ctaCore("Lock in annual at 40% off", `${SITE_URL}/pricing`)}
    <p style="margin:16px 0 0;font-size:12px;color:#9ca3af;">
      ${unsubAnchorCore(d.unsubUrl)}
    </p>
  `,
      SITE_URL,
    ),
});

// ── Upgrade prompts (email.ts) — note: NO wrapTemplate, raw body; and
//    milestonesCompleted is interpolated UNESCAPED (it's a number). ──

export interface UpgradePromptData {
  name: string;
  milestonesCompleted: number;
  unsubUrl: string;
}
const emailUpgradePrompt14d = campaign<UpgradePromptData>({
  id: "email.sendUpgradePrompt14d",
  category: "lifecycle",
  dedup: null,
  unsubFrom: "email",
  subject: () => "You're making real progress, here's how to accelerate",
  render: (d) =>
    `<h2 style="font-size:20px;font-weight:600;color:#1c1917;">Great progress, ${escapeHtml(d.name)}!</h2>
    <p style="color:#57534e;margin-top:12px;">You've completed <strong>${d.milestonesCompleted} milestones</strong> in your first 14 days. That puts you ahead of most members.</p>
    <p style="color:#57534e;margin-top:12px;">Here's what Elite members get that accelerates results:</p>
    <ul style="color:#57534e;margin-top:8px;padding-left:20px;">
      <li><strong>Kickoff call</strong>, your roadmap written within 48h</li>
      <li><strong>1 month free VPS hosting</strong>, no extra hosting costs</li>
      <li><strong>Elite Live Sessions every month</strong>, every replay kept</li>
      <li><strong>Ask the team anything</strong>, answered under 24h Mon-Fri</li>
    </ul>
    <div style="margin-top:24px;text-align:center;">
      <a href="${SITE_URL}/checkout?tier=elite&billing=yearly" style="display:inline-block;background:${BRAND_COLOR};color:#fff;padding:14px 28px;border-radius:8px;text-decoration:none;font-weight:600;">Upgrade to Elite, from $32/mo</a>
    </div>
    <p style="color:#9ca3af;font-size:12px;margin-top:24px;">${unsubAnchorCore(d.unsubUrl)}</p>`,
});

const emailUpgradePrompt30d = campaign<UpgradePromptData>({
  id: "email.sendUpgradePrompt30d",
  category: "lifecycle",
  dedup: null,
  unsubFrom: "email",
  subject: (d) => `${d.milestonesCompleted} milestones done, what's next?`,
  render: (d) =>
    `<h2 style="font-size:20px;font-weight:600;color:#1c1917;">30 days in, ${escapeHtml(d.name)}</h2>
    <p style="color:#57534e;margin-top:12px;">You've completed <strong>${d.milestonesCompleted} milestones</strong>. You're building something real.</p>
    <p style="color:#57534e;margin-top:12px;">80% of members who hit this milestone eventually upgrade to Elite. Here's why:</p>
    <p style="color:#57534e;margin-top:8px;">Kishi reviews your work personally. Instead of guessing if your server config or script is right, you get direct feedback from the person who sold 60,000+ scripts.</p>
    <div style="margin-top:24px;text-align:center;">
      <a href="${SITE_URL}/checkout?tier=elite&billing=yearly" style="display:inline-block;background:${BRAND_COLOR};color:#fff;padding:14px 28px;border-radius:8px;text-decoration:none;font-weight:600;">Upgrade to Elite, from $32/mo</a>
    </div>
    <p style="color:#9ca3af;font-size:12px;margin-top:24px;">${unsubAnchorCore(d.unsubUrl)}</p>`,
});

// ===========================================================================
// email-welcome.ts (card shell, amber)
// ===========================================================================

export interface WelcomeDay0Data {
  displayName: string;
  tierName: string;
  path: PathValue;
  trialEndsAt?: Date | null;
  unsubUrl: string;
}
const welcomeDay0 = campaign<WelcomeDay0Data>({
  id: "welcome.sendWelcome_Day0",
  category: "welcome",
  dedup: null,
  subject: () => `You're in. Here's your first unlock.`,
  render: (d) => {
    const primer = pathPrimer(d.path);
    const greeting = d.displayName ? `${escapeHtml(d.displayName)}, ` : "";
    const dashboardUrl = `${SITE_URL}/dashboard`;
    const trialNote = d.trialEndsAt
      ? `<p style="margin:0 0 14px;font-size:14px;color:${INK_SOFT};line-height:1.6;">
        You're on a free trial until <strong style="color:${INK};">${d.trialEndsAt.toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" })}</strong>.
        Cancel any time before then from your account page and you won't be charged.
      </p>`
      : "";
    return wrapCard(`
      <h2 style="margin:0 0 14px;font-size:22px;color:${INK};font-weight:700;line-height:1.25;">
        Welcome to FiveM Coach by Quasar.
      </h2>
      <p style="margin:0 0 14px;font-size:15px;color:${INK_SOFT};line-height:1.6;">
        ${greeting}your <strong style="color:${INK};">${escapeHtml(d.tierName)}</strong> seat is active. You're on the <strong style="color:${INK};">${primer.label}</strong> path.
      </p>
      <p style="margin:0 0 14px;font-size:15px;color:${INK_SOFT};line-height:1.6;">
        This isn't a course library. It's a guided build. Seven activation tasks, one per day, each under 15 minutes. By the end, you'll have ${primer.outcome}.
      </p>
      <div style="background:${BRAND_LIGHT};border-left:3px solid ${BRAND};border-radius:0 8px 8px 0;padding:14px 18px;margin:0 0 18px;">
        <p style="margin:0 0 6px;font-size:12px;color:${INK};font-weight:600;text-transform:uppercase;letter-spacing:0.05em;">Day 1 unlock</p>
        <p style="margin:0;font-size:14px;color:${INK_SOFT};line-height:1.6;">
          ${primer.firstUnlock}. Your dashboard has it teed up.
        </p>
      </div>
      ${trialNote}
      ${cta("Start my Day 1 task", dashboardUrl)}
      <p style="margin:18px 0 0;font-size:13px;color:${MUTED};line-height:1.6;">
        If anything is unclear, reply to this email. Real humans on the other side.
      </p>
      ${unsubManageFooter(d.unsubUrl)}
    `);
  },
});

export interface WelcomeDay1Data {
  displayName: string;
  path: PathValue;
  firstTaskTitle: string;
  unsubUrl: string;
}
const welcomeDay1 = campaign<WelcomeDay1Data>({
  id: "welcome.sendWelcome_Day1",
  category: "welcome",
  dedup: null,
  subject: () => `One task. Under 15 minutes. Here's Day 1.`,
  render: (d) => {
    const primer = pathPrimer(d.path);
    const greeting = d.displayName ? `${escapeHtml(d.displayName)}, ` : "";
    const dashboardUrl = `${SITE_URL}/dashboard`;
    return wrapCard(`
      <h2 style="margin:0 0 14px;font-size:22px;color:${INK};font-weight:700;line-height:1.25;">
        Day 1 of your ${primer.label} build.
      </h2>
      <p style="margin:0 0 14px;font-size:15px;color:${INK_SOFT};line-height:1.6;">
        ${greeting}the reason most new members stall isn't complexity. It's too many open tabs.
      </p>
      <p style="margin:0 0 14px;font-size:15px;color:${INK_SOFT};line-height:1.6;">
        We solved that by giving you exactly one task today:
      </p>
      <div style="background:${BRAND_LIGHT};border-left:3px solid ${BRAND};border-radius:0 8px 8px 0;padding:14px 18px;margin:0 0 18px;">
        <p style="margin:0 0 6px;font-size:12px;color:${INK};font-weight:600;text-transform:uppercase;letter-spacing:0.05em;">Today's task</p>
        <p style="margin:0;font-size:15px;color:${INK};font-weight:600;line-height:1.4;">
          ${escapeHtml(d.firstTaskTitle)}
        </p>
      </div>
      <p style="margin:0 0 14px;font-size:15px;color:${INK_SOFT};line-height:1.6;">
        Under 15 minutes. Zero decisions required. Do it and Day 2 unlocks automatically.
      </p>
      ${cta("Open my Day 1 task", dashboardUrl)}
      <p style="margin:18px 0 0;font-size:13px;color:${MUTED};line-height:1.6;">
        Stuck before you even start? Reply and tell me what got in the way., Kishi
      </p>
      ${unsubManageFooter(d.unsubUrl)}
    `);
  },
});

// ===========================================================================
// email-drip.ts (card-with-footer shell, amber, ctaBlock + unsubUnsubscribe)
// ===========================================================================

export interface DripData {
  displayName: string;
  unsubUrl: string;
}
const dripDay8 = campaign<DripData>({
  id: "drip.sendDrip_Day8",
  category: "drip",
  dedup: null,
  subject: () => "The one script that keeps servers alive past week 2",
  render: (d) =>
    wrapCardWithFooter(`
      <h2 style="margin:0 0 14px;font-size:22px;color:${INK};font-weight:700;line-height:1.25;">
        Why most servers die between Week 2 and Week 4
      </h2>
      <p style="margin:0 0 14px;font-size:15px;color:${INK_SOFT};line-height:1.6;">
        It's not your hosting. It's not your framework. Players get bored and leave.
      </p>
      <p style="margin:0 0 14px;font-size:15px;color:${INK_SOFT};line-height:1.6;">
        ${d.displayName ? `${escapeHtml(d.displayName)}, here's the 10-minute fix.` : "Here's the 10-minute fix."}
        Install <code style="background:#f5f5f4;padding:2px 6px;border-radius:4px;font-size:13px;">qs-radialmenu</code>
        and <code style="background:#f5f5f4;padding:2px 6px;border-radius:4px;font-size:13px;">qs-banking</code> today.
      </p>
      <p style="margin:0 0 8px;font-size:15px;color:${INK_SOFT};line-height:1.6;">Why these two:</p>
      <ul style="margin:0 0 18px;padding-left:20px;font-size:14px;color:${INK_SOFT};line-height:1.8;">
        <li>Radial menus signal "this server is built" in 30 seconds</li>
        <li>Banking tells players their progress sticks</li>
        <li>Both read as premium. That perception drives retention.</li>
      </ul>
      <p style="margin:0 0 8px;font-size:15px;color:${INK_SOFT};line-height:1.6;">
        Drop them in <code style="background:#f5f5f4;padding:2px 6px;border-radius:4px;font-size:13px;">resources/[qs]/</code>. Restart. Done.
      </p>
      ${ctaBlock("Open my dashboard", `${SITE_URL}/dashboard`)}
      <p style="margin:14px 0 0;font-size:13px;color:${MUTED};line-height:1.6;">
        Elite members get the full qs- bundle pre-installed on their free VPS. No setup, no conflicts.
      </p>
      ${unsubUnsubscribeFooter(d.unsubUrl)}
    `),
});

const dripDay10 = campaign<DripData>({
  id: "drip.sendDrip_Day10",
  category: "drip",
  dedup: null,
  subject: (d) => `${d.displayName ? `${d.displayName}, ` : ""}the 30-day cliff (and the 4-step fix)`,
  render: (d) =>
    wrapCardWithFooter(`
      <h2 style="margin:0 0 14px;font-size:22px;color:${INK};font-weight:700;line-height:1.25;">
        82% of new servers hit zero players by Day 30
      </h2>
      <p style="margin:0 0 14px;font-size:15px;color:${INK_SOFT};line-height:1.6;">
        We pulled the data from 400+ servers in our network. The pattern is consistent:
      </p>
      <ul style="margin:0 0 18px;padding-left:20px;font-size:14px;color:${INK_SOFT};line-height:1.8;">
        <li><strong>82%</strong> of new servers go dark before Day 30</li>
        <li><strong>61%</strong> of those that survive run a live Discord and weekly events</li>
        <li>Servers crossing Day 60 earn <strong>12x</strong> the lifetime revenue of those that don't</li>
      </ul>
      ${quote(
        "I almost quit on day 22. Ran the Friday event anyway. 6 people showed. Those 6 brought friends. We crossed 30 DAU by week 6.",
        "Marcus, QU Elite member",
      )}
      <p style="margin:0 0 8px;font-size:15px;color:${INK_SOFT};line-height:1.6;">The 4-step playbook:</p>
      <ol style="margin:0 0 18px;padding-left:20px;font-size:14px;color:${INK_SOFT};line-height:1.8;">
        <li>Open your Discord <code style="background:#f5f5f4;padding:1px 5px;border-radius:4px;font-size:12px;">#events</code> channel</li>
        <li>Schedule one live event this Friday</li>
        <li>Pin it in-server. Announce in Discord.</li>
        <li>Show up even if two people come</li>
      </ol>
      ${ctaBlock("Open my dashboard", `${SITE_URL}/dashboard`)}
      ${unsubUnsubscribeFooter(d.unsubUrl)}
    `),
});

const dripDay12 = campaign<DripData>({
  id: "drip.sendDrip_Day12",
  category: "drip",
  dedup: null,
  subject: (d) => `${d.displayName ? `${d.displayName}, ` : ""}20 minutes on your build, on us`,
  render: (d) =>
    wrapCardWithFooter(`
      <h2 style="margin:0 0 14px;font-size:22px;color:${INK};font-weight:700;line-height:1.25;">
        You're 12 days in. Here's what most members say next.
      </h2>
      <p style="margin:0 0 14px;font-size:15px;color:${INK_SOFT};line-height:1.6;">
        "I have the tools. I don't know what to prioritize."
      </p>
      <p style="margin:0 0 14px;font-size:15px;color:${INK_SOFT};line-height:1.6;">
        Book a 20-minute call with Kishi. He reviews your server, names the
        three moves that matter this week, and hands you the exact scripts to
        install next.
      </p>
      <p style="margin:0 0 8px;font-size:15px;color:${INK_SOFT};line-height:1.6;">What happens on the call:</p>
      <ul style="margin:0 0 18px;padding-left:20px;font-size:14px;color:${INK_SOFT};line-height:1.8;">
        <li>You show your server config and current roadblock</li>
        <li>Kishi diagnoses the one thing blocking your next 10 players</li>
        <li>You walk away with a written 2-week plan</li>
      </ul>
      ${ctaBlock("Reserve my call", `${SITE_URL}/apply`)}
      <p style="margin:14px 0 0;font-size:13px;color:${MUTED};line-height:1.6;">
        No pitch. No upsell unless you ask. 35% of members who take the call upgrade on the spot because the value is obvious in the first five minutes.
      </p>
      ${unsubUnsubscribeFooter(d.unsubUrl)}
    `),
});

export interface AnnualConversionData {
  displayName: string;
  tierSlug: string;
  monthlyCents: number;
  yearlyCents: number;
  unsubUrl: string;
}
const dripAnnualConversionDay60 = campaign<AnnualConversionData>({
  id: "drip.sendAnnualConversion_Day60",
  category: "drip",
  dedup: null,
  subject: (d) => {
    const tierLabel = d.tierSlug === "elite" ? "Elite" : d.tierSlug === "pro" ? "Builder" : "membership";
    const twelveMonths = d.monthlyCents * 12;
    const savings = Math.max(0, twelveMonths - d.yearlyCents);
    const savingsDollars = Math.round(savings / 100);
    return `${d.displayName ? `${d.displayName}, ` : ""}lock in ${tierLabel} for 12 months, save $${savingsDollars}`;
  },
  render: (d) => {
    const tierLabel = d.tierSlug === "elite" ? "Elite" : d.tierSlug === "pro" ? "Builder" : "membership";
    const twelveMonths = d.monthlyCents * 12;
    const savings = Math.max(0, twelveMonths - d.yearlyCents);
    const savingsDollars = Math.round(savings / 100);
    const savingsPct = twelveMonths > 0 ? Math.round((savings / twelveMonths) * 100) : 0;
    const monthlyLabel = `$${(d.monthlyCents / 100).toFixed(2)}`;
    const yearlyLabel = `$${Math.round(d.yearlyCents / 100)}`;
    return wrapCardWithFooter(`
      <h2 style="margin:0 0 14px;font-size:22px;color:${INK};font-weight:700;line-height:1.25;">
        You've been on ${tierLabel} for 60 days. Here's the next move.
      </h2>
      <p style="margin:0 0 14px;font-size:15px;color:${INK_SOFT};line-height:1.6;">
        You've hit the habit. Your server is live. Momentum is real.
      </p>
      <p style="margin:0 0 14px;font-size:15px;color:${INK_SOFT};line-height:1.6;">
        Lock in the next 12 months at the annual rate. You keep every feature. You stop paying full freight.
      </p>
      <div style="background:${BRAND_LIGHT};border-radius:10px;padding:16px 18px;margin:0 0 18px;">
        <p style="margin:0 0 6px;font-size:13px;color:${INK};font-weight:600;">The math on ${tierLabel} annual:</p>
        <p style="margin:0;font-size:14px;color:${INK_SOFT};line-height:1.6;">
          ${monthlyLabel}/mo × 12 = <s>$${Math.round(twelveMonths / 100)}</s><br/>
          Annual prepay = <strong style="color:${INK};">${yearlyLabel}</strong><br/>
          You save <strong style="color:${INK};">$${savingsDollars}${savingsPct > 0 ? ` (${savingsPct}% off)` : ""}</strong>.
        </p>
      </div>
      <p style="margin:0 0 8px;font-size:15px;color:${INK_SOFT};line-height:1.6;">What happens when you switch today:</p>
      <ul style="margin:0 0 18px;padding-left:20px;font-size:14px;color:${INK_SOFT};line-height:1.8;">
        <li>Your next renewal moves from monthly to yearly automatically</li>
        <li>Price locked for 12 months. No increases.</li>
        <li>Priority Discord role + direct DM line to the QU team</li>
        <li>Cancel anytime, no lock-in. You keep access through the period you paid for.</li>
      </ul>
      ${ctaBlock(`Switch to ${tierLabel} annual`, `${SITE_URL}/checkout?tier=${d.tierSlug}&billing=yearly&source=day60`)}
      <p style="margin:14px 0 0;font-size:13px;color:${MUTED};line-height:1.6;">
        Members who switch to annual renew 4.2x more than monthly. The math is why.
      </p>
      ${unsubUnsubscribeFooter(d.unsubUrl)}
    `);
  },
});

// Tripwire — no unsub footer, no userId.
const dripTripwireServerAudit = campaign<Record<string, never>>({
  id: "drip.sendTripwire_ServerAudit",
  category: "drip",
  dedup: null,
  subject: () => "Want us to audit your server?, $9",
  render: () =>
    wrapCardWithFooter(`
      <h2 style="margin:0 0 14px;font-size:22px;color:${INK};font-weight:700;line-height:1.25;">
        Send us your server.cfg. We send back a written diagnosis.
      </h2>
      <p style="margin:0 0 14px;font-size:15px;color:${INK_SOFT};line-height:1.6;">
        One of the fastest ways to stop guessing is to get expert eyes on your
        setup. The Quasar team does this daily for paid members.
      </p>
      <p style="margin:0 0 8px;font-size:15px;color:${INK_SOFT};line-height:1.6;">
        For 48 hours, we're opening it to blueprint readers at $9.
      </p>
      <ul style="margin:0 0 18px;padding-left:20px;font-size:14px;color:${INK_SOFT};line-height:1.8;">
        <li>Submit your <code style="background:#f5f5f4;padding:1px 5px;border-radius:4px;font-size:12px;">server.cfg</code> and last 50 lines of error log</li>
        <li>24-hour turnaround, written by the QU team</li>
        <li>You get the exact fix, script list, and load order</li>
        <li>Credited in full toward any Builder or Elite plan inside 14 days</li>
      </ul>
      ${ctaBlock("Book my $9 audit", `${SITE_URL}/audit`)}
      <p style="margin:14px 0 0;font-size:13px;color:${MUTED};line-height:1.6;">
        If the audit doesn't save you at least 4 hours of debugging, tell us and we make it right with account credit. That's the bar.
      </p>
    `),
});

const dripTestimonialDay30 = campaign<DripData>({
  id: "drip.sendTestimonialRequest_Day30",
  category: "drip",
  dedup: null,
  subject: () => "2 sentences on your biggest win, 1 month free on us",
  render: (d) => {
    const greeting = d.displayName ? `${d.displayName}, ` : "";
    return wrapCardWithFooter(`
      <h2 style="margin:0 0 14px;font-size:22px;color:${INK};font-weight:700;line-height:1.25;">
        What's the biggest win you've hit inside QU?
      </h2>
      <p style="margin:0 0 14px;font-size:15px;color:${INK_SOFT};line-height:1.6;">
        ${greeting}you've been in for a month. You've cleared milestones. Something has moved.
      </p>
      <p style="margin:0 0 14px;font-size:15px;color:${INK_SOFT};line-height:1.6;">
        Two sentences is all we need. What were you stuck on, and what changed?
      </p>
      <div style="background:${BRAND_LIGHT};border-radius:10px;padding:16px 18px;margin:0 0 18px;">
        <p style="margin:0 0 6px;font-size:13px;color:${INK};font-weight:600;">Here's the deal:</p>
        <p style="margin:0;font-size:14px;color:${INK_SOFT};line-height:1.6;">
          Share your win today and we'll credit your next monthly renewal. Free month. One click.
        </p>
      </div>
      ${ctaBlock("Share my win (2 minutes)", `${SITE_URL}/share-your-win`)}
      <p style="margin:14px 0 0;font-size:13px;color:${MUTED};line-height:1.6;">
        Featured on the site only if you check the consent box. Your name and story, your call.
      </p>
      ${unsubUnsubscribeFooter(d.unsubUrl)}
    `);
  },
});

const dripTestimonialDay60 = campaign<DripData>({
  id: "drip.sendTestimonialRequest_Day60",
  category: "drip",
  dedup: null,
  subject: () => "Last ask, your story helps the next member land their first win",
  render: (d) => {
    const greeting = d.displayName ? `${d.displayName}, ` : "";
    return wrapCardWithFooter(`
      <h2 style="margin:0 0 14px;font-size:22px;color:${INK};font-weight:700;line-height:1.25;">
        One more ask, then we stop.
      </h2>
      <p style="margin:0 0 14px;font-size:15px;color:${INK_SOFT};line-height:1.6;">
        ${greeting}you've been in QU for 60 days. Four milestones cleared. The compound is real.
      </p>
      <p style="margin:0 0 14px;font-size:15px;color:${INK_SOFT};line-height:1.6;">
        Every testimonial we publish converts 3-5 new members. Your story pulls them off the fence.
      </p>
      <p style="margin:0 0 8px;font-size:15px;color:${INK_SOFT};line-height:1.6;">The ask:</p>
      <ul style="margin:0 0 18px;padding-left:20px;font-size:14px;color:${INK_SOFT};line-height:1.8;">
        <li>What you were stuck on before QU</li>
        <li>What shifted (one metric, one outcome, one win)</li>
        <li>Whether you'd recommend it to someone in your shoes</li>
      </ul>
      ${ctaBlock("Share my story, 2 minutes", `${SITE_URL}/share-your-win`)}
      <p style="margin:14px 0 0;font-size:13px;color:${MUTED};line-height:1.6;">
        Free month credit still on the table. This is the last email on this.
      </p>
      ${unsubUnsubscribeFooter(d.unsubUrl)}
    `);
  },
});

// ===========================================================================
// email-conversion.ts (card shell, amber, cta + unsubManage)
// ===========================================================================

function formatUsd(cents: number): string {
  if (cents <= 0) return "$0";
  const dollars = cents / 100;
  return dollars % 1 === 0 ? `$${dollars.toFixed(0)}` : `$${dollars.toFixed(2)}`;
}

export interface YearlyConversionData {
  displayName: string;
  tierName: string;
  yearlyPriceCents: number;
  savingsCents: number;
  unsubUrl: string;
}
const conversionYearly = campaign<YearlyConversionData>({
  id: "conversion.sendYearlyConversionConfirmation",
  category: "conversion",
  dedup: null,
  subject: (d) => `You're locked in. Yearly ${d.tierName} is active.`,
  render: (d) => {
    const greeting = d.displayName ? `${escapeHtml(d.displayName)}, ` : "";
    const dashboardUrl = `${SITE_URL}/dashboard`;
    const billingUrl = `${SITE_URL}/account/billing`;
    const yearlyLabel = formatUsd(d.yearlyPriceCents);
    const savingsLabel = formatUsd(d.savingsCents);
    return wrapCard(`
      <h2 style="margin:0 0 14px;font-size:22px;color:${INK};font-weight:700;line-height:1.25;">
        Yearly ${escapeHtml(d.tierName)} is active.
      </h2>
      <p style="margin:0 0 14px;font-size:15px;color:${INK_SOFT};line-height:1.6;">
        ${greeting}thanks for going annual. Members on yearly billing finish milestones ~2x faster than monthly. Momentum compounds when the clock doesn't reset every 30 days.
      </p>
      <div style="background:${BRAND_LIGHT};border-left:3px solid ${BRAND};border-radius:0 8px 8px 0;padding:14px 18px;margin:0 0 18px;">
        <p style="margin:0 0 6px;font-size:12px;color:${INK};font-weight:600;text-transform:uppercase;letter-spacing:0.05em;">What just happened</p>
        <p style="margin:0 0 6px;font-size:14px;color:${INK_SOFT};line-height:1.6;">
          Your plan switched to <strong style="color:${INK};">${yearlyLabel}/year</strong>. Unused days on your monthly plan came back as a prorated credit on your next invoice.
        </p>
        <p style="margin:0;font-size:14px;color:${INK_SOFT};line-height:1.6;">
          You're saving <strong style="color:${INK};">${savingsLabel}</strong> over the next twelve months.
        </p>
      </div>
      <p style="margin:0 0 14px;font-size:15px;color:${INK_SOFT};line-height:1.6;">
        Back to the build. Your next milestone is waiting.
      </p>
      ${cta("Open my dashboard", dashboardUrl)}
      <p style="margin:18px 0 0;font-size:13px;color:${MUTED};line-height:1.6;">
        Receipts and invoice history: <a href="${billingUrl}" style="color:${BRAND};text-decoration:none;">account billing</a>. Reply with any question., Kishi
      </p>
      ${unsubManageFooter(d.unsubUrl)}
    `);
  },
});

export interface TierUpgradeData {
  displayName: string;
  fromTierName: string;
  toTierName: string;
  newPriceCents: number;
  intervalLabel: string;
  unsubUrl: string;
}
const conversionTierUpgrade = campaign<TierUpgradeData>({
  id: "conversion.sendTierUpgradeConfirmation",
  category: "conversion",
  dedup: null,
  subject: (d) => `${d.toTierName} is active. Here's what just unlocked.`,
  render: (d) => {
    const greeting = d.displayName ? `${escapeHtml(d.displayName)}, ` : "";
    const dashboardUrl = `${SITE_URL}/dashboard`;
    const billingUrl = `${SITE_URL}/account/billing`;
    const priceLabel = formatUsd(d.newPriceCents);
    return wrapCard(`
      <h2 style="margin:0 0 14px;font-size:22px;color:${INK};font-weight:700;line-height:1.25;">
        ${escapeHtml(d.toTierName)} is active.
      </h2>
      <p style="margin:0 0 14px;font-size:15px;color:${INK_SOFT};line-height:1.6;">
        ${greeting}you outgrew ${escapeHtml(d.fromTierName)}. The ceiling moved. Your plan is now <strong style="color:${INK};">${escapeHtml(d.toTierName)}</strong>.
      </p>
      <div style="background:${BRAND_LIGHT};border-left:3px solid ${BRAND};border-radius:0 8px 8px 0;padding:14px 18px;margin:0 0 18px;">
        <p style="margin:0 0 6px;font-size:12px;color:${INK};font-weight:600;text-transform:uppercase;letter-spacing:0.05em;">What just unlocked</p>
        <p style="margin:0 0 6px;font-size:14px;color:${INK_SOFT};line-height:1.6;">
          Your kickoff call, with the roadmap written within 48h. One month of VPS hosting on us. Answers from the team under 24h Mon-Fri. Elite Live Sessions every month.
        </p>
        <p style="margin:0;font-size:14px;color:${INK_SOFT};line-height:1.6;">
          Billing: <strong style="color:${INK};">${priceLabel}/${escapeHtml(d.intervalLabel)}</strong>. Prorated credit from your old plan applies to the upgrade charge.
        </p>
      </div>
      <p style="margin:0 0 14px;font-size:15px;color:${INK_SOFT};line-height:1.6;">
        Your next move: book the mentor call from your dashboard. We map the next 30 days of your build on that call.
      </p>
      ${cta("Book my mentor call", dashboardUrl)}
      <p style="margin:18px 0 0;font-size:13px;color:${MUTED};line-height:1.6;">
        Receipts and invoice history: <a href="${billingUrl}" style="color:${BRAND};text-decoration:none;">account billing</a>. Reply with any question., Kishi
      </p>
      ${unsubManageFooter(d.unsubUrl)}
    `);
  },
});

// ===========================================================================
// email-dunning.ts (card shell, amber) — dedup ADDED to match cron/webhook keys
// ===========================================================================

const UPDATE_URL = `${SITE_URL}/account`;

export interface DunningData {
  displayName: string;
  tierName: string;
  unsubUrl: string;
}
const dunningDay0 = campaign<DunningData>({
  id: "dunning.sendDunning_Day0",
  category: "dunning",
  dedup: () => "dunning_day0", // webhook writes this key on first payment_failed
  subject: () => "Your card failed. 30 seconds to fix it.",
  render: (d) => {
    const greeting = d.displayName ? `${d.displayName}, ` : "";
    return wrapCard(`
      <h2 style="margin:0 0 14px;font-size:22px;color:${INK};font-weight:700;line-height:1.25;">
        Your ${d.tierName} payment didn't go through.
      </h2>
      <p style="margin:0 0 14px;font-size:15px;color:${INK_SOFT};line-height:1.6;">
        ${greeting}this is usually one of three things:
      </p>
      <ul style="margin:0 0 18px;padding-left:20px;font-size:14px;color:${INK_SOFT};line-height:1.8;">
        <li>Card expired</li>
        <li>Bank flagged the charge as suspicious</li>
        <li>Card has insufficient funds</li>
      </ul>
      <p style="margin:0 0 14px;font-size:15px;color:${INK_SOFT};line-height:1.6;">
        We'll retry automatically. Updating your card now takes 30 seconds and keeps your access uninterrupted.
      </p>
      ${cta("Update my payment method", UPDATE_URL)}
      <p style="margin:14px 0 0;font-size:13px;color:${MUTED};line-height:1.6;">
        If you've already fixed it, ignore this. The retry will clear automatically within a few hours.
      </p>
      ${unsubManageFooter(d.unsubUrl)}
    `);
  },
});

const dunningDay3 = campaign<DunningData>({
  id: "dunning.sendDunning_Day3",
  category: "dunning",
  dedup: () => "dunning_day3", // cron guards+writes this key
  subject: () => "Still can't charge your card, 4 days until access pauses",
  render: (d) => {
    const greeting = d.displayName ? `${d.displayName}, ` : "";
    return wrapCard(`
      <h2 style="margin:0 0 14px;font-size:22px;color:${INK};font-weight:700;line-height:1.25;">
        Your ${d.tierName} subscription is on hold.
      </h2>
      <p style="margin:0 0 14px;font-size:15px;color:${INK_SOFT};line-height:1.6;">
        ${greeting}three payment attempts have failed. Stripe will make one more try, if that fails, access pauses automatically.
      </p>
      ${dangerBlock("Access suspends in 4 days if the card isn't updated.")}
      <p style="margin:0 0 8px;font-size:15px;color:${INK_SOFT};line-height:1.6;">What you keep when you update today:</p>
      <ul style="margin:0 0 18px;padding-left:20px;font-size:14px;color:${INK_SOFT};line-height:1.8;">
        <li>Full course library, no interruption</li>
        <li>Every milestone you've completed so far</li>
        <li>Your Discord role + community access</li>
        <li>Your referral link and commission history</li>
      </ul>
      ${cta("Update my card now", UPDATE_URL)}
      <p style="margin:14px 0 0;font-size:13px;color:${MUTED};line-height:1.6;">
        Questions? Reply to this email. We read every one.
      </p>
      ${unsubManageFooter(d.unsubUrl)}
    `);
  },
});

const dunningDay7 = campaign<DunningData>({
  id: "dunning.sendDunning_Day7",
  category: "dunning",
  dedup: () => "dunning_day7", // cron guards+writes this key
  subject: () => "Final notice, access pauses in 24 hours",
  render: (d) => {
    const greeting = d.displayName ? `${d.displayName}, ` : "";
    return wrapCard(`
      <h2 style="margin:0 0 14px;font-size:22px;color:${INK};font-weight:700;line-height:1.25;">
        Last chance before we pause your ${d.tierName} account.
      </h2>
      <p style="margin:0 0 14px;font-size:15px;color:${INK_SOFT};line-height:1.6;">
        ${greeting}we've retried your card four times over the past week. All declined.
      </p>
      ${dangerBlock("At 24 hours, your access is suspended. Progress is preserved for 90 days.")}
      <p style="margin:0 0 14px;font-size:15px;color:${INK_SOFT};line-height:1.6;">
        Two options that take under a minute:
      </p>
      <ul style="margin:0 0 18px;padding-left:20px;font-size:14px;color:${INK_SOFT};line-height:1.8;">
        <li><strong>Update your card</strong>, keep everything running</li>
        <li><strong>Pause for 30 days</strong>, we'll hold your seat and progress</li>
      </ul>
      ${cta("Keep my access", UPDATE_URL)}
      <p style="margin:14px 0 0;font-size:13px;color:${MUTED};line-height:1.6;">
        If you've moved on, no action needed. Your community posts and referral earnings stay with you.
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
