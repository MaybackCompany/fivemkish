import { DISCORD_INVITE_URL } from "@/lib/brand";
import { PUBLIC_PLAN_PAGES, type PublicPlanId } from "@/lib/offer-pages";
import { formatMinorUnits } from "@/lib/pricing-matrix";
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
  pathPrimer,
  type PathValue,
} from "@/lib/email/theme";

// Resolved once at import time — mirrors every source file's module-level
// `const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? "https://fivemcoach.com"`.
const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? "https://fivemcoach.com";

function canonicalPlanFeatures(planId: PublicPlanId): string {
  return PUBLIC_PLAN_PAGES[planId].features
    .map((feature) => `<li>${escapeHtml(feature)}</li>`)
    .join("");
}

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

/** Compliance-facing classification, independent of internal trigger family. */
export type EmailMessageClass = "transactional" | "lifecycle" | "marketing";

// ─── Campaign shape ─────────────────────────────────────────

/**
 * A campaign renders from a typed `data` payload. `subject` and `render` are
 * pure. `dedup` returns the EmailLog template key when this campaign's policy
 * dedups, else null (send every time).
 */
export interface Campaign<TData> {
  id: string;
  category: CampaignCategory;
  messageClass: EmailMessageClass;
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
  unsubFrom?: "userId";
}

/** Helper to build an entry with inference. */
type CampaignDefinition<TData> = Omit<Campaign<TData>, "messageClass"> & {
  messageClass?: EmailMessageClass;
};

function defaultMessageClass(category: CampaignCategory): EmailMessageClass {
  if (category === "transactional" || category === "dunning" || category === "service") {
    return "transactional";
  }
  if (category === "conversion" || category === "drip") return "marketing";
  return "lifecycle";
}

function campaign<TData>(entry: CampaignDefinition<TData>): Campaign<TData> {
  return {
    ...entry,
    messageClass: entry.messageClass ?? defaultMessageClass(entry.category),
  };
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
  subject: (d) => `Welcome to FiveMCoach, ${d.displayName}!`,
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
  subject: () => "Your receipt from FiveMCoach",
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
      Start by opening the resource and working through the first section at your own pace.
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
  subject: () => "Welcome to FiveMCoach",
  render: (d) =>
    wrapCore(
      `
    <h2 style="margin:0 0 16px;font-size:20px;font-weight:700;color:#111827;">
      Welcome to FiveMCoach
    </h2>
    <p style="margin:0 0 12px;font-size:15px;line-height:1.6;color:#374151;">
      You're now a <strong style="color:${BRAND_COLOR};">${escapeHtml(d.tierName)}</strong> member.
      Everything in your plan is unlocked and ready to go.
    </p>
    <p style="margin:0 0 8px;font-size:15px;line-height:1.6;color:#374151;">
      Your first step: <strong>pick your path</strong>. Server Creator or Script Creator -
      we'll organize the starting point around the work you selected.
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
      Open the task to review its instructions and continue your path.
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
  subject: () => "Your activation tasks are complete",
  render: (d) =>
    wrapCore(
      `
    <h2 style="margin:0 0 16px;font-size:20px;font-weight:700;color:#111827;">
      Your activation tasks are complete
    </h2>
    <p style="margin:0 0 12px;font-size:15px;line-height:1.6;color:#374151;">
      ${escapeHtml(d.displayName)}, you completed every activation task.
    </p>
    <p style="margin:0 0 8px;font-size:15px;line-height:1.6;color:#374151;">
      Your dashboard shows your progress, next milestones, and recommended courses.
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
      Open the next task to review its instructions and continue from where you stopped.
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
      use the community to share the exact blocker and ask for context.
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
      Visit your account to review the access and reactivation options currently available.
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
      Completing your activation week keeps the next milestone clear. You're on track, keep going.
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
      Open the dashboard to review the next saved milestone when you are ready to continue.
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
  messageClass: "marketing",
  dedup: null,
  subject: () => "Review FiveMCoach Membership again",
  render: (d) =>
    wrapCore(
      `
    <h2 style="margin:0 0 16px;font-size:22px;font-weight:700;color:#111827;line-height:1.25;">
      Review FiveMCoach Membership again
    </h2>
    <p style="margin:0 0 12px;font-size:15px;line-height:1.6;color:#374151;">
      It's been two weeks. Review your account and saved progress before deciding whether to return.
    </p>
    <p style="margin:0 0 12px;font-size:15px;line-height:1.6;color:#374151;">
      The Membership page shows the current learning paths, resources, community access, support, and billing terms.
    </p>
    <p style="margin:0 0 12px;font-size:15px;line-height:1.6;color:#374151;">
      Reactivate when you're ready. No pitch, no upsell.
    </p>
    ${ctaCore("Pick up where I left off", `${SITE_URL}/plans/membership`)}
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
  messageClass: "marketing",
  dedup: null,
  subject: () => "Review 20% off one month of Membership",
  render: (d) =>
    wrapCore(
      `
    <h2 style="margin:0 0 16px;font-size:22px;font-weight:700;color:#111827;line-height:1.25;">
      Review 20% off one month of Membership
    </h2>
    <p style="margin:0 0 12px;font-size:15px;line-height:1.6;color:#374151;">
      Review the current Membership access and billing terms before deciding whether to return.
    </p>
    <p style="margin:0 0 8px;font-size:15px;line-height:1.6;color:#374151;">
      If the promotion is available at checkout, the total will update before you confirm payment.
    </p>
    ${promoBlock("WINBACK20", "20% off one monthly Membership payment when accepted at checkout")}
    ${ctaCore("Rejoin at 20% off", `${SITE_URL}/plans/membership`)}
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
  messageClass: "marketing",
  dedup: null,
  subject: () => "Review 50% off one month of Membership",
  render: (d) =>
    wrapCore(
      `
    <h2 style="margin:0 0 16px;font-size:22px;font-weight:700;color:#111827;line-height:1.25;">
      Review 50% off one month of Membership
    </h2>
    <p style="margin:0 0 12px;font-size:15px;line-height:1.6;color:#374151;">
      Review the current Membership access and billing terms before deciding whether to return.
    </p>
    <p style="margin:0 0 8px;font-size:15px;line-height:1.6;color:#374151;">
      If the promotion is available at checkout, the total will update before you confirm payment.
    </p>
    ${promoBlock("WINBACK50", "50% off one monthly Membership payment when accepted at checkout")}
    ${ctaCore("Come back at 50% off", `${SITE_URL}/plans/membership`)}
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
  messageClass: "marketing",
  dedup: null,
  subject: () => "Review annual FiveMCoach Membership",
  render: (d) => {
    const annualLabel = formatMinorUnits(
      PUBLIC_PLAN_PAGES.membership.price!.annualMinor!,
      "EUR",
    );
    return wrapCore(
      `
    <h2 style="margin:0 0 16px;font-size:22px;font-weight:700;color:#111827;line-height:1.25;">
      Review annual FiveMCoach Membership
    </h2>
    <p style="margin:0 0 12px;font-size:15px;line-height:1.6;color:#374151;">
      Annual Membership is ${annualLabel} for twelve months. Review the current access and billing terms before deciding.
    </p>
    <ul style="margin:0 0 16px;padding-left:20px;font-size:15px;line-height:1.6;color:#374151;">
      ${canonicalPlanFeatures("membership")}
    </ul>
    ${ctaCore("Review annual Membership", `${SITE_URL}/plans/membership`)}
    <p style="margin:16px 0 0;font-size:12px;color:#9ca3af;">
      ${unsubAnchorCore(d.unsubUrl)}
    </p>
  `,
      SITE_URL,
    );
  },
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
  messageClass: "marketing",
  dedup: null,
  subject: () => "You're making real progress, here's how to accelerate",
  render: (d) =>
    `<h2 style="font-size:20px;font-weight:600;color:#1c1917;">Great progress, ${escapeHtml(d.name)}!</h2>
    <p style="color:#57534e;margin-top:12px;">You've completed <strong>${d.milestonesCompleted} milestones</strong> in your first 14 days. Your next step is ready in the dashboard.</p>
    <p style="color:#57534e;margin-top:12px;">FiveMCoach VIP currently includes:</p>
    <ul style="color:#57534e;margin-top:8px;padding-left:20px;">
      ${canonicalPlanFeatures("vip")}
    </ul>
    <div style="margin-top:24px;text-align:center;">
      <a href="${SITE_URL}/plans/vip" style="display:inline-block;background:${BRAND_COLOR};color:#0c0a09;padding:14px 28px;border-radius:9999px;text-decoration:none;font-weight:600;">Review VIP</a>
    </div>
    <p style="color:#9ca3af;font-size:12px;margin-top:24px;">${unsubAnchorCore(d.unsubUrl)}</p>`,
});

const emailUpgradePrompt30d = campaign<UpgradePromptData>({
  id: "email.sendUpgradePrompt30d",
  category: "lifecycle",
  messageClass: "marketing",
  dedup: null,
  subject: (d) => `${d.milestonesCompleted} milestones done, what's next?`,
  render: (d) =>
    `<h2 style="font-size:20px;font-weight:600;color:#1c1917;">30 days in, ${escapeHtml(d.name)}</h2>
    <p style="color:#57534e;margin-top:12px;">You've completed <strong>${d.milestonesCompleted} milestones</strong>. You're building something real.</p>
    <p style="color:#57534e;margin-top:12px;">If you want more direct support, VIP adds:</p>
    <ul style="color:#57534e;margin-top:8px;padding-left:20px;">
      ${canonicalPlanFeatures("vip")}
    </ul>
    <div style="margin-top:24px;text-align:center;">
      <a href="${SITE_URL}/plans/vip" style="display:inline-block;background:${BRAND_COLOR};color:#0c0a09;padding:14px 28px;border-radius:9999px;text-decoration:none;font-weight:600;">Review VIP</a>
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
  dedup: () => "welcome_day0",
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
        Welcome to FiveMCoach.
      </h2>
      <p style="margin:0 0 14px;font-size:15px;color:${INK_SOFT};line-height:1.6;">
        ${greeting}your <strong style="color:${INK};">${escapeHtml(d.tierName)}</strong> seat is active. You're on the <strong style="color:${INK};">${primer.label}</strong> path.
      </p>
      <p style="margin:0 0 14px;font-size:15px;color:${INK_SOFT};line-height:1.6;">
        This isn't a course library. It's a guided build. The dashboard organizes seven activation tasks in sequence and uses them to work toward ${primer.outcome}.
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
  subject: () => "Your Day 1 task is ready",
  render: (d) => {
    const primer = pathPrimer(d.path);
    const greeting = d.displayName ? `${escapeHtml(d.displayName)}, ` : "";
    const dashboardUrl = `${SITE_URL}/dashboard`;
    return wrapCard(`
      <h2 style="margin:0 0 14px;font-size:22px;color:${INK};font-weight:700;line-height:1.25;">
        Day 1 of your ${primer.label} build.
      </h2>
      <p style="margin:0 0 14px;font-size:15px;color:${INK_SOFT};line-height:1.6;">
        ${greeting}your dashboard is ready with one starting task:
      </p>
      <div style="background:${BRAND_LIGHT};border-left:3px solid ${BRAND};border-radius:0 8px 8px 0;padding:14px 18px;margin:0 0 18px;">
        <p style="margin:0 0 6px;font-size:12px;color:${INK};font-weight:600;text-transform:uppercase;letter-spacing:0.05em;">Today's task</p>
        <p style="margin:0;font-size:15px;color:${INK};font-weight:600;line-height:1.4;">
          ${escapeHtml(d.firstTaskTitle)}
        </p>
      </div>
      <p style="margin:0 0 14px;font-size:15px;color:${INK_SOFT};line-height:1.6;">
        Open the task, follow its instructions, and record the result before continuing.
      </p>
      ${cta("Open my Day 1 task", dashboardUrl)}
      <p style="margin:18px 0 0;font-size:13px;color:${MUTED};line-height:1.6;">
        If the instructions are unclear, reply with the exact step and context., Kishi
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
  subject: () => "Review the systems that support player retention",
  render: (d) =>
    wrapCardWithFooter(`
      <h2 style="margin:0 0 14px;font-size:22px;color:${INK};font-weight:700;line-height:1.25;">
        Review the systems behind a repeatable player experience
      </h2>
      <p style="margin:0 0 14px;font-size:15px;color:${INK_SOFT};line-height:1.6;">
        Retention is shaped by the complete experience, not one framework or script.
      </p>
      <p style="margin:0 0 14px;font-size:15px;color:${INK_SOFT};line-height:1.6;">
        ${d.displayName ? `${escapeHtml(d.displayName)}, use your dashboard to review the next relevant lesson and project step.` : "Use your dashboard to review the next relevant lesson and project step."}
      </p>
      <p style="margin:0 0 8px;font-size:15px;color:${INK_SOFT};line-height:1.6;">Check these areas:</p>
      <ul style="margin:0 0 18px;padding-left:20px;font-size:14px;color:${INK_SOFT};line-height:1.8;">
        <li>Whether the core loop gives players a clear reason to return</li>
        <li>Whether progress and economy behavior are understandable</li>
        <li>Whether community events and updates are communicated consistently</li>
      </ul>
      ${ctaBlock("Open my dashboard", `${SITE_URL}/dashboard`)}
      <p style="margin:14px 0 0;font-size:13px;color:${MUTED};line-height:1.6;">
        Review the current plan pages if you need a different level of guidance.
      </p>
      ${unsubUnsubscribeFooter(d.unsubUrl)}
    `),
});

const dripDay10 = campaign<DripData>({
  id: "drip.sendDrip_Day10",
  category: "drip",
  dedup: null,
  subject: (d) => `${d.displayName ? `${d.displayName}, ` : ""}plan your first 30 days`,
  render: (d) =>
    wrapCardWithFooter(`
      <h2 style="margin:0 0 14px;font-size:22px;color:${INK};font-weight:700;line-height:1.25;">
        A practical plan for the first 30 days
      </h2>
      <p style="margin:0 0 14px;font-size:15px;color:${INK_SOFT};line-height:1.6;">
        Use these questions to review how community activity fits into the first month:
      </p>
      <ul style="margin:0 0 18px;padding-left:20px;font-size:14px;color:${INK_SOFT};line-height:1.8;">
        <li>Give players one clear reason to return</li>
        <li>Keep Discord active and announce regular events</li>
        <li>Review what players use before buying more scripts</li>
      </ul>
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
  subject: (d) => `${d.displayName ? `${d.displayName}, ` : ""}choose the next priority for your build`,
  render: (d) =>
    wrapCardWithFooter(`
      <h2 style="margin:0 0 14px;font-size:22px;color:${INK};font-weight:700;line-height:1.25;">
        You're 12 days in. Make the next decision explicit.
      </h2>
      <p style="margin:0 0 14px;font-size:15px;color:${INK_SOFT};line-height:1.6;">
        Write down the current blocker, the outcome you need, and what you have already tried.
      </p>
      <p style="margin:0 0 14px;font-size:15px;color:${INK_SOFT};line-height:1.6;">
        Then use the next dashboard milestone and the support included with your plan to decide what to do next.
      </p>
      <p style="margin:0 0 8px;font-size:15px;color:${INK_SOFT};line-height:1.6;">Bring this context:</p>
      <ul style="margin:0 0 18px;padding-left:20px;font-size:14px;color:${INK_SOFT};line-height:1.8;">
        <li>Your current configuration and exact blocker</li>
        <li>The relevant error, decision, or dependency</li>
        <li>The next result you can verify yourself</li>
      </ul>
      ${ctaBlock("Open my dashboard", `${SITE_URL}/dashboard`)}
      <p style="margin:14px 0 0;font-size:13px;color:${MUTED};line-height:1.6;">
        VIP includes two private mentorship calls per month; Membership does not include private calls.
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
    const tierLabel = d.tierSlug === "elite" ? "VIP" : d.tierSlug === "pro" ? "Membership" : "membership";
    return `${d.displayName ? `${d.displayName}, ` : ""}review annual ${tierLabel} billing`;
  },
  render: (d) => {
    const plan = d.tierSlug === "elite" ? PUBLIC_PLAN_PAGES.vip : PUBLIC_PLAN_PAGES.membership;
    const tierLabel = plan.publicName;
    const monthlyCents = plan.price?.monthlyMinor ?? 0;
    const yearlyCents = plan.price?.annualMinor ?? 0;
    const monthlyLabel = formatMinorUnits(monthlyCents, "EUR");
    const yearlyLabel = formatMinorUnits(yearlyCents, "EUR");
    return wrapCardWithFooter(`
      <h2 style="margin:0 0 14px;font-size:22px;color:${INK};font-weight:700;line-height:1.25;">
        Review annual ${tierLabel} billing.
      </h2>
      <p style="margin:0 0 14px;font-size:15px;color:${INK_SOFT};line-height:1.6;">
        Annual billing includes the same current plan benefits for a twelve-month paid period.
      </p>
      <p style="margin:0 0 14px;font-size:15px;color:${INK_SOFT};line-height:1.6;">
        Compare the published monthly and annual prices before deciding.
      </p>
      <div style="background:${BRAND_LIGHT};border-radius:10px;padding:16px 18px;margin:0 0 18px;">
        <p style="margin:0 0 6px;font-size:13px;color:${INK};font-weight:600;">The math on ${tierLabel} annual:</p>
        <p style="margin:0;font-size:14px;color:${INK_SOFT};line-height:1.6;">
          Monthly = <strong style="color:${INK};">${monthlyLabel}</strong><br/>
          Annual prepay = <strong style="color:${INK};">${yearlyLabel}</strong><br/>
          The checkout confirms the total before any change.
        </p>
      </div>
      <p style="margin:0 0 8px;font-size:15px;color:${INK_SOFT};line-height:1.6;">What happens when you switch today:</p>
      <ul style="margin:0 0 18px;padding-left:20px;font-size:14px;color:${INK_SOFT};line-height:1.8;">
        <li>Your billing cadence changes only after you confirm it</li>
        <li>Your current plan benefits remain available for the paid period</li>
        <li>Account billing shows the renewal and cancellation details</li>
      </ul>
      ${ctaBlock(`Review ${tierLabel} annual`, d.tierSlug === "elite" ? `${SITE_URL}/plans/vip` : `${SITE_URL}/plans/membership`)}
      <p style="margin:14px 0 0;font-size:13px;color:${MUTED};line-height:1.6;">
        Review the billing total before confirming any change.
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
  subject: () => "Review the FiveM Server X-Ray",
  render: () =>
    wrapCardWithFooter(`
      <h2 style="margin:0 0 14px;font-size:22px;color:${INK};font-weight:700;line-height:1.25;">
        Send us your server.cfg. We send back a written diagnosis.
      </h2>
      <p style="margin:0 0 14px;font-size:15px;color:${INK_SOFT};line-height:1.6;">
        The FiveM Server X-Ray is a written technical audit covering performance,
        resource layout, configuration, and security.
      </p>
      <p style="margin:0 0 8px;font-size:15px;color:${INK_SOFT};line-height:1.6;">
        Review the live scope, price, availability, and delivery terms before purchasing.
      </p>
      <ul style="margin:0 0 18px;padding-left:20px;font-size:14px;color:${INK_SOFT};line-height:1.8;">
        <li>Submit your <code style="background:#f5f5f4;padding:1px 5px;border-radius:4px;font-size:12px;">server.cfg</code> and last 50 lines of error log</li>
        <li>A prioritized written action plan with rough effort estimates</li>
        <li>The current scope and delivery boundary are shown before purchase</li>
      </ul>
      ${ctaBlock("Review the Server X-Ray", `${SITE_URL}/server-xray`)}
      <p style="margin:14px 0 0;font-size:13px;color:${MUTED};line-height:1.6;">
        Review the audit scope and current terms before purchase.
      </p>
    `),
});

const dripTestimonialDay30 = campaign<DripData>({
  id: "drip.sendTestimonialRequest_Day30",
  category: "drip",
  dedup: null,
  subject: () => "Two sentences on your biggest FiveMCoach win",
  render: (d) => {
    const greeting = d.displayName ? `${d.displayName}, ` : "";
    return wrapCardWithFooter(`
      <h2 style="margin:0 0 14px;font-size:22px;color:${INK};font-weight:700;line-height:1.25;">
        What's the biggest win you've hit inside FiveMCoach?
      </h2>
      <p style="margin:0 0 14px;font-size:15px;color:${INK_SOFT};line-height:1.6;">
        ${greeting}you've been in for a month. Share only the progress or result you can verify.
      </p>
      <p style="margin:0 0 14px;font-size:15px;color:${INK_SOFT};line-height:1.6;">
        Two sentences is all we need. What were you stuck on, and what changed?
      </p>
      <div style="background:${BRAND_LIGHT};border-radius:10px;padding:16px 18px;margin:0 0 18px;">
        <p style="margin:0 0 6px;font-size:13px;color:${INK};font-weight:600;">What to share:</p>
        <p style="margin:0;font-size:14px;color:${INK_SOFT};line-height:1.6;">
          Describe the blocker, the change you made, and the result you can verify. Two clear sentences are enough.
        </p>
      </div>
      ${ctaBlock("Share my win", `${SITE_URL}/share-your-win`)}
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
        ${greeting}you've been in FiveMCoach for 60 days.
      </p>
      <p style="margin:0 0 14px;font-size:15px;color:${INK_SOFT};line-height:1.6;">
        A specific, first-hand story can help another builder understand what the product is actually like.
      </p>
      <p style="margin:0 0 8px;font-size:15px;color:${INK_SOFT};line-height:1.6;">The ask:</p>
      <ul style="margin:0 0 18px;padding-left:20px;font-size:14px;color:${INK_SOFT};line-height:1.8;">
        <li>What you were stuck on before FiveMCoach</li>
        <li>What shifted (one metric, one outcome, one win)</li>
        <li>Whether you'd recommend it to someone in your shoes</li>
      </ul>
      ${ctaBlock("Share my story", `${SITE_URL}/share-your-win`)}
      <p style="margin:14px 0 0;font-size:13px;color:${MUTED};line-height:1.6;">
        We publish only with your explicit consent and keep the wording tied to your submitted experience. This is the last email on this.
      </p>
      ${unsubUnsubscribeFooter(d.unsubUrl)}
    `);
  },
});

// ===========================================================================
// email-conversion.ts (card shell, amber, cta + unsubManage)
// ===========================================================================

export interface YearlyConversionData {
  displayName: string;
  tierName: string;
  yearlyPriceCents: number;
  currency: string;
  unsubUrl: string;
}
const conversionYearly = campaign<YearlyConversionData>({
  id: "conversion.sendYearlyConversionConfirmation",
  category: "conversion",
  messageClass: "transactional",
  dedup: null,
  subject: (d) => `You're locked in. Yearly ${d.tierName} is active.`,
  render: (d) => {
    const greeting = d.displayName ? `${escapeHtml(d.displayName)}, ` : "";
    const dashboardUrl = `${SITE_URL}/dashboard`;
    const billingUrl = `${SITE_URL}/account/billing`;
    const yearlyLabel = formatMinorUnits(d.yearlyPriceCents, d.currency);
    return wrapCard(`
      <h2 style="margin:0 0 14px;font-size:22px;color:${INK};font-weight:700;line-height:1.25;">
        Yearly ${escapeHtml(d.tierName)} is active.
      </h2>
      <p style="margin:0 0 14px;font-size:15px;color:${INK_SOFT};line-height:1.6;">
        ${greeting}thanks for going annual. Your billing cadence changed and your plan access remains in place for the paid period.
      </p>
      <div style="background:${BRAND_LIGHT};border-left:3px solid ${BRAND};border-radius:0 8px 8px 0;padding:14px 18px;margin:0 0 18px;">
        <p style="margin:0 0 6px;font-size:12px;color:${INK};font-weight:600;text-transform:uppercase;letter-spacing:0.05em;">What just happened</p>
        <p style="margin:0;font-size:14px;color:${INK_SOFT};line-height:1.6;">
          Your plan switched to <strong style="color:${INK};">${yearlyLabel}/year</strong>. Account billing shows the resulting invoice and any Stripe proration.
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
  currency: string;
  intervalLabel: string;
  unsubUrl: string;
}
const conversionTierUpgrade = campaign<TierUpgradeData>({
  id: "conversion.sendTierUpgradeConfirmation",
  category: "conversion",
  messageClass: "transactional",
  dedup: null,
  subject: (d) => `${d.toTierName} is active. Here's what just unlocked.`,
  render: (d) => {
    const greeting = d.displayName ? `${escapeHtml(d.displayName)}, ` : "";
    const dashboardUrl = `${SITE_URL}/dashboard`;
    const billingUrl = `${SITE_URL}/account/billing`;
    const priceLabel = formatMinorUnits(d.newPriceCents, d.currency);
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
          Your dashboard now shows the support and onboarding included with ${escapeHtml(d.toTierName)}.
        </p>
        <p style="margin:0;font-size:14px;color:${INK_SOFT};line-height:1.6;">
          Billing: <strong style="color:${INK};">${priceLabel}/${escapeHtml(d.intervalLabel)}</strong>. Account billing shows the resulting invoice and any Stripe proration.
        </p>
      </div>
      <p style="margin:0 0 14px;font-size:15px;color:${INK_SOFT};line-height:1.6;">
        Your dashboard now shows the onboarding and support included with the active plan.
      </p>
      ${cta("Open my dashboard", dashboardUrl)}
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
  subject: () => "Action required: update your payment method",
  render: (d) => {
    const greeting = d.displayName ? `${d.displayName}, ` : "";
    return wrapCard(`
      <h2 style="margin:0 0 14px;font-size:22px;color:${INK};font-weight:700;line-height:1.25;">
        Your ${d.tierName} payment didn't go through.
      </h2>
      <p style="margin:0 0 14px;font-size:15px;color:${INK_SOFT};line-height:1.6;">
        ${greeting}review your saved payment method and the decline details from your bank:
      </p>
      <ul style="margin:0 0 18px;padding-left:20px;font-size:14px;color:${INK_SOFT};line-height:1.8;">
        <li>Card expired</li>
        <li>Bank flagged the charge as suspicious</li>
        <li>Card has insufficient funds</li>
      </ul>
      <p style="margin:0 0 14px;font-size:15px;color:${INK_SOFT};line-height:1.6;">
        Stripe may retry according to the subscription's billing schedule. Update the payment method to reduce the chance of an access interruption.
      </p>
      ${cta("Update my payment method", UPDATE_URL)}
      <p style="margin:14px 0 0;font-size:13px;color:${MUTED};line-height:1.6;">
        If you've already updated the payment method, review account billing for the current invoice status.
      </p>
      ${unsubManageFooter(d.unsubUrl)}
    `);
  },
});

const dunningDay3 = campaign<DunningData>({
  id: "dunning.sendDunning_Day3",
  category: "dunning",
  dedup: () => "dunning_day3", // cron guards+writes this key
  subject: () => "Payment is still unresolved",
  render: (d) => {
    const greeting = d.displayName ? `${d.displayName}, ` : "";
    return wrapCard(`
      <h2 style="margin:0 0 14px;font-size:22px;color:${INK};font-weight:700;line-height:1.25;">
        Your ${d.tierName} subscription is on hold.
      </h2>
      <p style="margin:0 0 14px;font-size:15px;color:${INK_SOFT};line-height:1.6;">
        ${greeting}the latest subscription payment is still unresolved. Account billing shows the current invoice status.
      </p>
      ${dangerBlock("Access can change if the invoice remains unpaid. Review account billing for the current status.")}
      ${cta("Update my card now", UPDATE_URL)}
      <p style="margin:14px 0 0;font-size:13px;color:${MUTED};line-height:1.6;">
        Reply if you need help finding the relevant billing setting.
      </p>
      ${unsubManageFooter(d.unsubUrl)}
    `);
  },
});

const dunningDay7 = campaign<DunningData>({
  id: "dunning.sendDunning_Day7",
  category: "dunning",
  dedup: () => "dunning_day7", // cron guards+writes this key
  subject: () => "Final payment reminder",
  render: (d) => {
    const greeting = d.displayName ? `${d.displayName}, ` : "";
    return wrapCard(`
      <h2 style="margin:0 0 14px;font-size:22px;color:${INK};font-weight:700;line-height:1.25;">
        Review the unresolved payment for your ${d.tierName} account.
      </h2>
      <p style="margin:0 0 14px;font-size:15px;color:${INK_SOFT};line-height:1.6;">
        ${greeting}the subscription invoice remains unpaid. Account billing shows the current status and available actions.
      </p>
      ${dangerBlock("Access can change if the invoice remains unpaid. Update the payment method or review the available billing options.")}
      <p style="margin:0 0 14px;font-size:15px;color:${INK_SOFT};line-height:1.6;">
        Available account actions:
      </p>
      <ul style="margin:0 0 18px;padding-left:20px;font-size:14px;color:${INK_SOFT};line-height:1.8;">
        <li><strong>Update your card</strong>, keep everything running</li>
        <li><strong>Review pause options</strong>, confirm the current terms in account billing</li>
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
  messageClass: "marketing",
  dedup: () => "reengagement_paused",
  subject: (d) => `Your ${d.tierName} account went quiet, everything ok?`,
  render: (d) => {
    const greeting = d.displayName ? `${d.displayName}, ` : "";
    return wrapCard(`
      <h2 style="margin:0 0 14px;font-size:22px;color:${INK};font-weight:700;line-height:1.25;">
        We noticed you paused.
      </h2>
      <p style="margin:0 0 14px;font-size:15px;color:${INK_SOFT};line-height:1.6;">
        ${greeting}it's been a couple of weeks. Review the last saved step before choosing what to do next.
      </p>
      <p style="margin:0 0 14px;font-size:15px;color:${INK_SOFT};line-height:1.6;">
        Useful context to check:
      </p>
      <ul style="margin:0 0 18px;padding-left:20px;font-size:14px;color:${INK_SOFT};line-height:1.8;">
        <li>You hit a script conflict or error you can't decode</li>
        <li>You're stuck choosing between ESX, QBCore, or ox</li>
        <li>Life got busy and momentum stalled</li>
      </ul>
      <p style="margin:0 0 14px;font-size:15px;color:${INK_SOFT};line-height:1.6;">
        Open the dashboard to continue from your next saved step. Use the support channel included with your plan if you need context.
      </p>
      ${cta("Jump back in", `${SITE_URL}/dashboard`)}
      <p style="margin:14px 0 0;font-size:13px;color:${MUTED};line-height:1.6;">
        Reply if you need help finding the right support channel.
      </p>
      ${unsubManageFooter(d.unsubUrl)}
    `);
  },
});

const reengagementStalled = campaign<ReengagementData>({
  id: "reengagement.sendReengagement_Stalled",
  category: "reengagement",
  messageClass: "marketing",
  dedup: () => "reengagement_stalled",
  subject: () => "3 weeks since your last milestone, let's fix that",
  render: (d) => {
    const greeting = d.displayName ? `${d.displayName}, ` : "";
    return wrapCard(`
      <h2 style="margin:0 0 14px;font-size:22px;color:${INK};font-weight:700;line-height:1.25;">
        Your next project step is waiting.
      </h2>
      <p style="margin:0 0 14px;font-size:15px;color:${INK_SOFT};line-height:1.6;">
        ${greeting}it has been a while since your last milestone. You can continue from the saved project context in your dashboard.
      </p>
      <div style="background:${BRAND_LIGHT};border-radius:10px;padding:16px 18px;margin:0 0 18px;">
        <p style="margin:0 0 8px;font-size:13px;color:${INK};font-weight:600;">Review the next milestone.</p>
        <p style="margin:0;font-size:14px;color:${INK_SOFT};line-height:1.6;">
          Confirm whether it still matches the blocker you are working on now.
        </p>
      </div>
      <div style="background:${BRAND_LIGHT};border-radius:10px;padding:16px 18px;margin:0 0 18px;">
        <p style="margin:0 0 8px;font-size:13px;color:${INK};font-weight:600;">Use the included support.</p>
        <p style="margin:0;font-size:14px;color:${INK_SOFT};line-height:1.6;">
          Share the exact error and relevant context through the support channel shown for your plan.
        </p>
      </div>
      ${cta("Open my dashboard", `${SITE_URL}/dashboard`)}
      <p style="margin:14px 0 0;font-size:13px;color:${MUTED};line-height:1.6;">
        Review the current plan page if you need a different level of guidance.
      </p>
      ${unsubManageFooter(d.unsubUrl)}
    `);
  },
});

const reengagementConcierge = campaign<ReengagementData>({
  id: "reengagement.sendReengagement_Concierge",
  category: "reengagement",
  messageClass: "marketing",
  dedup: () => "reengagement_concierge",
  subject: () => "Review the support available for your next blocker",
  render: (d) => {
    const greeting = d.displayName ? `${d.displayName}, ` : "";
    return wrapCard(`
      <h2 style="margin:0 0 14px;font-size:22px;color:${INK};font-weight:700;line-height:1.25;">
        Your current project context is still available.
      </h2>
      <p style="margin:0 0 14px;font-size:15px;color:${INK_SOFT};line-height:1.6;">
        ${greeting}your ${d.tierName} account has not moved in a while. Review the next saved step before deciding what to do with the subscription.
      </p>
      <p style="margin:0 0 14px;font-size:15px;color:${INK_SOFT};line-height:1.6;">
        Your dashboard shows the resources and support currently included with your plan.
      </p>
      <p style="margin:0 0 8px;font-size:15px;color:${INK_SOFT};line-height:1.6;">A useful next check:</p>
      <ul style="margin:0 0 18px;padding-left:20px;font-size:14px;color:${INK_SOFT};line-height:1.8;">
        <li>Restate the exact blocker</li>
        <li>Open the relevant lesson or playbook</li>
        <li>Use the support channel included with your plan</li>
      </ul>
      ${cta("Open my dashboard", `${SITE_URL}/dashboard`)}
      <p style="margin:14px 0 0;font-size:13px;color:${MUTED};line-height:1.6;">
        Account billing shows the current cancellation options.
      </p>
      ${unsubManageFooter(d.unsubUrl)}
    `);
  },
});

// ===========================================================================
// email-service.ts (card shell, amber)
// ===========================================================================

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
    const name = escapeHtml(d.displayName?.split(" ")[0] ?? "there");
    const productTitle = escapeHtml(d.productTitle);
    const ticketsUrl = `${SITE_URL}/services/tickets?p=${d.purchaseId}`;
    const discordUrl = DISCORD_INVITE_URL;
    const isDiscord = d.deliveryChannel === "discord";

    const instructionsHtml = d.ticketInstructions
      ? `<div style="margin:20px 0;padding:16px;background:#fef3c7;border-radius:8px;border-left:3px solid ${BRAND};">
         <p style="margin:0;font-size:13px;font-weight:600;color:${INK};text-transform:uppercase;letter-spacing:0.05em;">What we need from you</p>
         <p style="margin:8px 0 0;font-size:14px;line-height:1.6;color:${INK_SOFT};white-space:pre-line;">${escapeHtml(d.ticketInstructions)}</p>
       </div>`
      : "";

    const body = isDiscord
      ? `
    <h1 style="margin:0 0 8px;font-size:22px;font-weight:700;color:${INK};">
      Welcome in, ${name}.
    </h1>
    <p style="margin:0 0 16px;font-size:15px;line-height:1.6;color:${INK_SOFT};">
      Payment confirmed. Your private Discord channel for <strong>${productTitle}</strong> is opening now. The FiveMCoach team will continue the setup there.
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
      Payment confirmed for <strong>${productTitle}</strong>. We created a private ticket inside your dashboard. Add your details so the FiveMCoach team can review it.
    </p>
    ${instructionsHtml}
    ${cta("Open my ticket", ticketsUrl)}
    <p style="margin:16px 0 0;font-size:13px;color:${INK_SOFT};">
      Add complete details so the team can review the request without an extra clarification round.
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
  subject: () => "Your first lesson is complete",
  render: (d) =>
    wrapCard(`
      <h2 style="margin:0 0 14px;font-size:22px;color:${INK};font-weight:700;line-height:1.25;">
        First lesson cleared. Keep the momentum going.
      </h2>
      <p style="margin:0 0 14px;font-size:15px;color:${INK_SOFT};line-height:1.6;">
        ${escapeHtml(d.displayName)}, your first lesson is complete and your next roadmap step is ready.
      </p>
      <p style="margin:0 0 8px;font-size:15px;color:${INK_SOFT};line-height:1.6;">Your next unlock:</p>
      <ul style="margin:0 0 18px;padding-left:20px;font-size:14px;color:${INK_SOFT};line-height:1.8;">
        <li>Finish the 7-day activation checklist</li>
        <li>Hit 3 milestones to unlock your referral link</li>
        <li>Post one intro in the community with the context other members need</li>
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
        Hit three milestones and your referral link activates. The dashboard
        shows the current referral terms before you share it.
      </p>
      <p style="margin:0 0 14px;font-size:15px;color:${INK_SOFT};line-height:1.6;">
        Use the next milestone to keep your roadmap moving one concrete step at a time.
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
        ${escapeHtml(d.displayName)}, your referral link is ready. Eligible
        payments and any commission are recorded under the current referral terms.
      </p>
      <div style="background:${BRAND_LIGHT};border:1px solid ${BRAND};border-radius:8px;padding:14px 18px;margin:0 0 18px;">
        <p style="margin:0 0 6px;font-size:12px;color:${INK};font-weight:600;text-transform:uppercase;letter-spacing:0.05em;">Your link</p>
        <p style="margin:0;font-size:13px;color:${INK_SOFT};word-break:break-all;font-family:monospace;">${referralUrl}</p>
      </div>
      ${cta("Copy my link", referralUrl)}
      <p style="margin:14px 0 0;font-size:13px;color:${MUTED};line-height:1.6;">
        Review the current terms and track eligible activity in your dashboard.
      </p>
      ${unsubUnsubscribeFooter(d.unsubUrl)}
    `);
  },
});

const triggerFrameworkModule = campaign<TriggerData>({
  id: "triggers.triggerFrameworkModuleComplete",
  category: "trigger",
  dedup: () => "trigger_framework_module_elite_upsell",
  subject: () => "Ready for more support? Review FiveMCoach VIP.",
  render: (d) =>
    wrapCard(`
      <h2 style="margin:0 0 14px;font-size:22px;color:${INK};font-weight:700;line-height:1.25;">
        You just finished your framework module.
      </h2>
      <p style="margin:0 0 14px;font-size:15px;color:${INK_SOFT};line-height:1.6;">
        Review VIP if you want the current private-guidance offer:
      </p>
      <ul style="margin:0 0 18px;padding-left:20px;font-size:14px;color:${INK_SOFT};line-height:1.8;">
        ${canonicalPlanFeatures("vip")}
      </ul>
      <div style="background:${BRAND_LIGHT};border-left:3px solid ${BRAND};border-radius:0 8px 8px 0;padding:14px 18px;margin:0 0 18px;">
        <p style="margin:0;font-size:14px;color:${INK};font-weight:600;">
          Review VIP to see the current support level and billing options.
        </p>
        <p style="margin:6px 0 0;font-size:13px;color:${INK_SOFT};">
          You will see the current price before confirming any switch.
        </p>
      </div>
      ${cta("Review VIP", `${SITE_URL}/plans/vip`)}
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
  subject: () => "Milestone 5 is complete",
  render: (d) =>
    wrapCard(`
      <h2 style="margin:0 0 14px;font-size:22px;color:${INK};font-weight:700;line-height:1.25;">
        Five milestones done. This is the finish line zone.
      </h2>
      <p style="margin:0 0 14px;font-size:15px;color:${INK_SOFT};line-height:1.6;">
        ${escapeHtml(d.displayName)}, milestone 5 is complete. Keep working through the remaining steps in order.
      </p>
      <p style="margin:0 0 14px;font-size:15px;color:${INK_SOFT};line-height:1.6;">
        ${d.remaining > 0
          ? `${d.remaining} milestone${d.remaining === 1 ? "" : "s"} left in your current path.`
          : "Your path is one step from complete."}
      </p>
      <p style="margin:0 0 14px;font-size:15px;color:${INK_SOFT};line-height:1.6;">
        Finishing the path records the completed milestone sequence in your dashboard.
      </p>
      ${cta("Finish my path", `${SITE_URL}/dashboard`)}
      ${unsubUnsubscribeFooter(d.unsubUrl)}
    `),
});

const triggerFirstPost = campaign<TriggerData>({
  id: "triggers.triggerFirstCommunityPost",
  category: "trigger",
  dedup: () => "trigger_first_post",
  subject: () => "Your post is live. Add useful context for readers.",
  render: (d) =>
    wrapCard(`
      <h2 style="margin:0 0 14px;font-size:22px;color:${INK};font-weight:700;line-height:1.25;">
        Your first post is up. Nice.
      </h2>
      <p style="margin:0 0 14px;font-size:15px;color:${INK_SOFT};line-height:1.6;">
        These three details make a post easier for other members to understand:
      </p>
      <ol style="margin:0 0 18px;padding-left:20px;font-size:14px;color:${INK_SOFT};line-height:1.8;">
        <li>Put the error text in a code block (triple backticks)</li>
        <li>Tag the framework in the title: <code style="background:#f5f5f4;padding:1px 5px;border-radius:4px;font-size:12px;">[ESX]</code>, <code style="background:#f5f5f4;padding:1px 5px;border-radius:4px;font-size:12px;">[QBCore]</code>, <code style="background:#f5f5f4;padding:1px 5px;border-radius:4px;font-size:12px;">[QBox]</code></li>
        <li>Include the exact resource name and version</li>
      </ol>
      <p style="margin:0 0 14px;font-size:15px;color:${INK_SOFT};line-height:1.6;">
        Those details make it easier for another member to understand and answer your question.
      </p>
      ${cta("Go to the feed", `${SITE_URL}/`)}
      ${unsubUnsubscribeFooter(d.unsubUrl)}
    `),
});

// ===========================================================================
// Contact + Enterprise transactional acknowledgements
// ===========================================================================

export interface EnterpriseApplicationOutcomeData {
  name: string;
}

const enterpriseBookingUrl =
  process.env.NEXT_PUBLIC_ENTERPRISE_CAL_LINK?.trim() ||
  "https://cal.com/kishi/fivemaudit";

const enterpriseQualified = campaign<EnterpriseApplicationOutcomeData>({
  id: "enterprise.qualified",
  category: "transactional",
  messageClass: "transactional",
  dedup: null,
  subject: () => "Your FiveMCoach Enterprise application qualifies for a call",
  render: (d) =>
    wrapCard(`
      <h2 style="margin:0 0 14px;font-size:22px;color:${INK};font-weight:700;line-height:1.25;">
        Your project meets the initial Enterprise criteria
      </h2>
      <p style="margin:0 0 14px;font-size:15px;color:${INK_SOFT};line-height:1.6;">
        Thanks, ${escapeHtml(d.name)}. Your budget, scope and intended start window qualify for a project call. This is not final acceptance; the scope still needs to be reviewed.
      </p>
      ${cta("Choose a call time", enterpriseBookingUrl)}
    `),
});

const enterpriseReview = campaign<EnterpriseApplicationOutcomeData>({
  id: "enterprise.review",
  category: "transactional",
  messageClass: "transactional",
  dedup: null,
  subject: () => "Your Enterprise application is ready for review",
  render: (d) =>
    wrapCard(`
      <h2 style="margin:0 0 14px;font-size:22px;color:${INK};font-weight:700;line-height:1.25;">
        Your request needs a scope review
      </h2>
      <p style="margin:0;font-size:15px;color:${INK_SOFT};line-height:1.6;">
        Thanks, ${escapeHtml(d.name)}. We saved the project details you submitted. The budget range overlaps the current Enterprise floor, so the request will be reviewed before a next step is offered.
      </p>
    `),
});

const enterpriseNotQualified = campaign<EnterpriseApplicationOutcomeData>({
  id: "enterprise.notQualified",
  category: "transactional",
  messageClass: "transactional",
  dedup: null,
  subject: () => "A better starting point for your FiveM project",
  render: (d) =>
    wrapCard(`
      <h2 style="margin:0 0 14px;font-size:22px;color:${INK};font-weight:700;line-height:1.25;">
        Enterprise is not the right next step yet
      </h2>
      <p style="margin:0 0 14px;font-size:15px;color:${INK_SOFT};line-height:1.6;">
        Thanks, ${escapeHtml(d.name)}. Your request was saved, but its current budget or start window does not meet the Enterprise criteria.
      </p>
      <p style="margin:0 0 18px;font-size:15px;color:${INK_SOFT};line-height:1.6;">
        Membership, VIP or a scoped service can help you move forward without taking on a full Enterprise engagement.
      </p>
      ${cta("Compare the other options", `${SITE_URL}/plans/membership`)}
    `),
});

export interface ServiceApplicationOutcomeData {
  name: string;
  service: string;
}

const serviceQualified = campaign<ServiceApplicationOutcomeData>({
  id: "service.qualified",
  category: "transactional",
  messageClass: "transactional",
  dedup: null,
  subject: () => "Your FiveMCoach service request qualifies for a call",
  render: (d) =>
    wrapCard(`
      <h2 style="margin:0 0 14px;font-size:22px;color:${INK};font-weight:700;line-height:1.25;">
        Your request meets the initial criteria
      </h2>
      <p style="margin:0 0 14px;font-size:15px;color:${INK_SOFT};line-height:1.6;">
        Thanks, ${escapeHtml(d.name)}. Your request for ${escapeHtml(d.service)} is ready for a project call. This is not final acceptance; the scope still needs to be reviewed.
      </p>
      ${cta("Choose a call time", enterpriseBookingUrl)}
    `),
});

const serviceReview = campaign<ServiceApplicationOutcomeData>({
  id: "service.review",
  category: "transactional",
  messageClass: "transactional",
  dedup: null,
  subject: () => "Your FiveMCoach service request is ready for review",
  render: (d) =>
    wrapCard(`
      <h2 style="margin:0 0 14px;font-size:22px;color:${INK};font-weight:700;line-height:1.25;">
        Your request needs a scope review
      </h2>
      <p style="margin:0;font-size:15px;color:${INK_SOFT};line-height:1.6;">
        Thanks, ${escapeHtml(d.name)}. We saved your request for ${escapeHtml(d.service)} and will review the scope before offering the next step.
      </p>
    `),
});

const serviceNotQualified = campaign<ServiceApplicationOutcomeData>({
  id: "service.notQualified",
  category: "transactional",
  messageClass: "transactional",
  dedup: null,
  subject: () => "A better starting point for your FiveM project",
  render: (d) =>
    wrapCard(`
      <h2 style="margin:0 0 14px;font-size:22px;color:${INK};font-weight:700;line-height:1.25;">
        This service is not the right next step yet
      </h2>
      <p style="margin:0 0 18px;font-size:15px;color:${INK_SOFT};line-height:1.6;">
        Thanks, ${escapeHtml(d.name)}. Your request for ${escapeHtml(d.service)} was saved, but its current budget or start window does not meet the service criteria. Membership or VIP may be a better place to begin.
      </p>
      ${cta("Compare plans", `${SITE_URL}/plans`)}
    `),
});

export interface ContactSubmissionReceivedData {
  name: string;
}

const contactSubmissionReceived = campaign<ContactSubmissionReceivedData>({
  id: "contact.submissionReceived",
  category: "transactional",
  messageClass: "transactional",
  dedup: null,
  subject: () => "We received your message",
  render: (d) =>
    wrapCard(`
      <h2 style="margin:0 0 14px;font-size:22px;color:${INK};font-weight:700;line-height:1.25;">
        Message received
      </h2>
      <p style="margin:0 0 14px;font-size:15px;color:${INK_SOFT};line-height:1.6;">
        Thanks, ${escapeHtml(d.name)}. Your message has been saved for review.
      </p>
      <p style="margin:0;font-size:15px;color:${INK_SOFT};line-height:1.6;">
        Any reply will use the contact details you submitted.
      </p>
    `),
});

export interface InternalLeadAlertData {
  kind: "contact" | "enterprise" | "service" | "coaching";
  name: string;
  email: string;
  source: string;
  status?: string;
  summary: string;
}

const internalLeadAlert = campaign<InternalLeadAlertData>({
  id: "internal.leadAlert",
  category: "transactional",
  messageClass: "transactional",
  dedup: null,
  subject: (d) =>
    d.kind === "contact"
      ? "New FiveMCoach contact inquiry"
      : `New FiveMCoach ${d.kind} application`,
  render: (d) =>
    wrapCard(`
      <h2 style="margin:0 0 14px;font-size:22px;color:${INK};font-weight:700;line-height:1.25;">
        ${d.kind === "contact" ? "Contact inquiry" : `${escapeHtml(d.kind)} application`}
      </h2>
      <p style="margin:0 0 8px;font-size:15px;color:${INK_SOFT};line-height:1.6;">
        <strong>Name:</strong> ${escapeHtml(d.name)}
      </p>
      <p style="margin:0 0 8px;font-size:15px;color:${INK_SOFT};line-height:1.6;">
        <strong>Email:</strong> ${escapeHtml(d.email)}
      </p>
      <p style="margin:0 0 8px;font-size:15px;color:${INK_SOFT};line-height:1.6;">
        <strong>Source:</strong> ${escapeHtml(d.source)}
      </p>
      ${
        d.status
          ? `<p style="margin:0 0 8px;font-size:15px;color:${INK_SOFT};line-height:1.6;"><strong>Status:</strong> ${escapeHtml(d.status)}</p>`
          : ""
      }
      <p style="margin:14px 0 0;font-size:15px;color:${INK_SOFT};line-height:1.6;white-space:pre-wrap;">
        ${escapeHtml(d.summary)}
      </p>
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
    enterpriseQualified,
    enterpriseReview,
    enterpriseNotQualified,
    serviceQualified,
    serviceReview,
    serviceNotQualified,
    contactSubmissionReceived,
    internalLeadAlert,
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
  ].map((c) => [c.id, c as Campaign<any>]),
);
