import { db } from "./db";

/**
 * Update user's lastActiveAt timestamp.
 * Only updates if last update was 1+ hour ago to avoid DB spam.
 */
export async function updateUserActivity(userId: string): Promise<void> {
  try {
    const now = new Date();
    const oneHourAgo = new Date(now.getTime() - 60 * 60 * 1000);
    await db.user.updateMany({
      where: {
        id: userId,
        OR: [{ lastActiveAt: null }, { lastActiveAt: { lt: oneHourAgo } }],
      },
      data: { lastActiveAt: now },
    });
  } catch {
    // Non-critical — don't fail the request
  }
}
