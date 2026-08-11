import { db } from "@/lib/db";

interface AuthEventInput {
  type: string;
  userId?: string | null;
  actorUserId?: string | null;
  request?: Request;
  metadata?: Record<string, unknown>;
}

export async function recordAuthEvent({
  type,
  userId,
  actorUserId,
  request,
  metadata,
}: AuthEventInput): Promise<void> {
  try {
    await db.authEvent.create({
      data: {
        type,
        userId: userId ?? null,
        actorUserId: actorUserId ?? null,
        ipAddress: readRequestIp(request),
        userAgent: request?.headers.get("user-agent") ?? null,
        metadataJson: JSON.stringify(metadata ?? {}),
      },
    });
  } catch (error) {
    console.error("[auth-event] write failed:", error);
  }
}

function readRequestIp(request?: Request): string | null {
  if (!request) return null;
  return (
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ??
    request.headers.get("x-real-ip") ??
    null
  );
}

