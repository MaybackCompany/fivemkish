import { db } from "@/lib/db";
import { EmailSender } from "@/lib/email/sender";

// ─── Types ──────────────────────────────────────────────────

export type EmailTemplate =
  | "welcome"
  | "like"
  | "comment"
  | "eventReminder"
  | "paymentFailed";

export interface NotifyOptions {
  type: string;
  title: string;
  body: string;
  actionUrl?: string;
  /** If true, also sends an email (if user has an email address set). */
  sendEmail?: boolean;
  emailTemplate?: EmailTemplate;
  emailData?: Record<string, string>;
}

// ─── Unified Notification Dispatcher ────────────────────────

/**
 * Creates an in-app notification and optionally sends an email.
 *
 * Email sending never throws — failures are logged silently so the
 * in-app notification path is never blocked.
 */
export async function notify(
  userId: string,
  opts: NotifyOptions,
): Promise<void> {
  // 1. Always create in-app notification
  await db.notification.create({
    data: {
      userId,
      type: opts.type,
      title: opts.title,
      body: opts.body,
      actionUrl: opts.actionUrl ?? null,
    },
  });

  // 2. Optionally send email
  if (!opts.sendEmail || !opts.emailTemplate) return;

  try {
    // Look up user email
    const user = await db.user.findUnique({
      where: { id: userId },
      select: { email: true, displayName: true, emailOptOut: true },
    });

    if (!user?.email) return;
    if (user.emailOptOut) return;

    const displayName = user.displayName;
    const data = opts.emailData ?? {};

    await dispatchEmail(opts.emailTemplate, userId, user.email, displayName, data);
  } catch (err) {
    // Never fail the notification flow because of an email error
    console.error("[notify] Email dispatch error:", err);
  }
}

// ─── Email Dispatcher ───────────────────────────────────────
//
// Dispatches through the EmailSender seam (ADR 0002). The registry campaigns
// take displayName + content in `data`; recipient is resolved from userId (with
// the already-known email passed as a fallback so no second lookup diverges).

async function dispatchEmail(
  template: EmailTemplate,
  userId: string,
  email: string,
  displayName: string,
  data: Record<string, string>,
): Promise<void> {
  const recipient = { userId, email };

  switch (template) {
    case "welcome":
      await EmailSender.send("email.sendWelcomeEmail", recipient, {
        displayName,
        tierName: data.tierName ?? "your plan",
      });
      break;

    case "like":
      await EmailSender.send("email.sendLikeNotificationEmail", recipient, {
        displayName,
        postTitle: data.postTitle ?? "your post",
        likerName: data.likerName ?? "Someone",
      });
      break;

    case "comment":
      await EmailSender.send("email.sendCommentNotificationEmail", recipient, {
        displayName,
        postTitle: data.postTitle ?? "your post",
        commenterName: data.commenterName ?? "Someone",
        commentPreview: data.commentPreview ?? "",
      });
      break;

    case "eventReminder":
      await EmailSender.send("email.sendEventReminderEmail", recipient, {
        displayName,
        eventTitle: data.eventTitle ?? "Upcoming event",
        eventDate: data.eventDate ?? "",
        eventUrl: data.eventUrl ?? "/calendar",
      });
      break;

    case "paymentFailed":
      await EmailSender.send("email.sendPaymentFailedEmail", recipient, {
        displayName,
      });
      break;
  }
}

