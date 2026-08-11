import { db } from "@/lib/db";

/**
 * Best-effort Classroom Forge admin audit trail (Phase 5). Writes ONE
 * `ClassroomAudit` row per Kishi-gated mutation. NEVER throws into the request
 * path — a failed audit write is logged server-side and swallowed so it can't
 * break the mutation it is meant to record.
 *
 * `meta` is JSON-stringified into `metaJson`; keep it small (ids, titles, flags,
 * counts) so it stays well within the column bound.
 */
export async function recordClassroomAudit(
  actorId: string,
  action: string,
  entityType: string,
  entityId: string,
  meta?: Record<string, unknown>,
): Promise<void> {
  try {
    await db.classroomAudit.create({
      data: {
        actorId,
        action,
        entityType,
        entityId,
        metaJson: meta ? JSON.stringify(meta) : "",
      },
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown error";
    console.error("[classroom-forge] audit write failed:", message);
  }
}

