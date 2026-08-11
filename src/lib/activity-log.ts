import { db } from "@/lib/db";

// Structured account/membership audit log. Fire-and-forget: logging must never
// break the action it records.

export type ActivityType =
  | "plan_change"
  | "access_grant"
  | "access_revoke"
  | "seat_invite"
  | "seat_accept"
  | "seat_revoke"
  | "profile_update"
  | "cancel_request"
  | "work_item"
  | "chat_message";

export async function logActivity(input: {
  userId: string;
  type: ActivityType;
  title: string;
  actorUserId?: string | null;
  meta?: Record<string, unknown>;
}): Promise<void> {
  try {
    await db.activityLog.create({
      data: {
        userId: input.userId,
        actorUserId: input.actorUserId ?? null,
        type: input.type,
        title: input.title.slice(0, 200),
        metaJson: JSON.stringify(input.meta ?? {}).slice(0, 2000),
      },
    });
  } catch {
    // Never let an audit write break the underlying action.
  }
}

