import { db } from "@/lib/db";
import { deleteClassroomObject } from "@/lib/r2";
import { recordClassroomAudit } from "./audit";

export interface ClassroomAssetReferenceFields {
  videoAssetId: string | null;
  pdfUrl: string | null;
  attachmentsJson: string;
  thumbnail?: string | null;
}

export function referencedClassroomAssetIds(fields: ClassroomAssetReferenceFields): Set<string> {
  const ids = new Set<string>();
  if (fields.videoAssetId) ids.add(fields.videoAssetId);
  for (const value of [fields.pdfUrl ?? "", fields.thumbnail ?? "", fields.attachmentsJson]) {
    for (const match of value.matchAll(/\/api\/classroom\/media\/([^/?#"\\]+)/g)) {
      if (match[1]) ids.add(decodeURIComponent(match[1]));
    }
  }
  return ids;
}

/** Delete private objects only after every lesson reference has disappeared. */
export async function deleteUnreferencedClassroomAssets(
  assetIds: Iterable<string>,
  actorId: string,
): Promise<void> {
  for (const assetId of assetIds) {
    const canonicalRef = `/api/classroom/media/${assetId}`;
    const candidates = await db.lesson.findMany({
      where: {
        OR: [
          { videoAssetId: assetId },
          { pdfUrl: canonicalRef },
          { thumbnail: canonicalRef },
          { attachmentsJson: { contains: canonicalRef } },
        ],
      },
      select: { videoAssetId: true, pdfUrl: true, thumbnail: true, attachmentsJson: true },
    });
    if (candidates.some((lesson) => referencedClassroomAssetIds(lesson).has(assetId))) continue;

    const courseReference = await db.course.findFirst({
      where: {
        OR: [
          { coverImage: canonicalRef },
          { ogImage: canonicalRef },
        ],
      },
      select: { id: true },
    });
    if (courseReference) continue;

    const asset = await db.mediaAsset.findUnique({ where: { id: assetId } });
    if (!asset) continue;
    await deleteClassroomObject(asset.fileKey);
    await db.mediaAsset.delete({ where: { id: assetId } });
    await recordClassroomAudit(actorId, "media.delete", "mediaAsset", assetId, {
      fileKey: asset.fileKey,
    });
  }
}

/** Include uploads bound to a lesson even if the browser never completed its save. */
export async function ownedClassroomAssetIds(lessonId: string): Promise<string[]> {
  const assets = await db.mediaAsset.findMany({
    where: { ownerLessonId: lessonId },
    select: { id: true },
  });
  return assets.map((asset) => asset.id);
}

