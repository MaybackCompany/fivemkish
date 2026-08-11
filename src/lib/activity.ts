import { db } from "./db";

/**
 * Update user's lastActiveAt timestamp.
 * Only updates if last update was 1+ hour ago to avoid DB spam.
 */
export async function updateUserActivity(userId: string): Promise<void> {
  try {
    const user = await db.user.findUnique({
      where: { id: userId },
      select: { lastActiveAt: true },
    });

    if (!user) return;

    const now = new Date();
    const lastActive = user.lastActiveAt;
    const oneHourAgo = new Date(now.getTime() - 60 * 60 * 1000);

    // Only update if never set or last update was 1+ hour ago
    if (!lastActive || lastActive < oneHourAgo) {
      await db.user.update({
        where: { id: userId },
        data: { lastActiveAt: now },
      });
    }
  } catch {
    // Non-critical — don't fail the request
  }
}

