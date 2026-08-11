import { db } from "../src/lib/db";

const VALID_TYPES = new Set(["video", "embed", "text", "pdf", "quiz", "code"]);

interface InventoryRow {
  oldType: string;
  found: number;
  newType: string;
  migrated: number;
  errors: number;
}

function inferredType(lesson: {
  contentType: string;
  videoUrl: string | null;
  videoAssetId: string | null;
  embedUrl: string | null;
  pdfUrl: string | null;
  codeContent: string;
  quizJson: string;
}): string {
  if (lesson.videoAssetId || lesson.videoUrl) return "video";
  if (lesson.embedUrl) return "embed";
  if (lesson.pdfUrl) return "pdf";
  if (lesson.codeContent.trim()) return "code";
  if (VALID_TYPES.has(lesson.contentType)) return lesson.contentType;
  if (lesson.quizJson.trim()) return "quiz";
  return "text";
}

function attachmentCount(value: string): { count: number; error: boolean } {
  try {
    const parsed: unknown = JSON.parse(value || "[]");
    return Array.isArray(parsed) ? { count: parsed.length, error: false } : { count: 0, error: true };
  } catch {
    return { count: 0, error: true };
  }
}

function jsonArrayCount(value: string): { count: number; error: boolean } {
  try {
    const parsed: unknown = JSON.parse(value || "[]");
    return Array.isArray(parsed) ? { count: parsed.length, error: false } : { count: 0, error: true };
  } catch {
    return { count: 0, error: true };
  }
}

function mediaRefIds(value: string): string[] {
  return [...value.matchAll(/\/api\/classroom\/media\/([^/?#"\\]+)/g)]
    .map((match) => match[1])
    .filter((id): id is string => Boolean(id))
    .map(decodeURIComponent);
}

async function main() {
  const apply = process.argv.includes("--apply");
  const [courses, modules, lessons, progress] = await Promise.all([
    db.course.count(),
    db.module.count(),
    db.lesson.findMany({
      select: {
        id: true,
        title: true,
        slug: true,
        contentType: true,
        videoUrl: true,
        videoAssetId: true,
        embedUrl: true,
        pdfUrl: true,
        codeContent: true,
        quizJson: true,
        attachmentsJson: true,
        linkedCourseSlugs: true,
        richText: true,
        blocksJson: true,
        transcript: true,
      },
    }),
    db.lessonProgress.count(),
  ]);

  const misclassified = lessons.filter((lesson) => lesson.contentType !== inferredType(lesson));
  if (apply) {
    for (const lesson of misclassified) {
      const contentType = inferredType(lesson);
      await db.lesson.update({ where: { id: lesson.id }, data: { contentType } });
      lesson.contentType = contentType;
    }
  }
  const remainingMisclassified = lessons.filter((lesson) => lesson.contentType !== inferredType(lesson));

  let attachments = 0;
  let attachmentErrors = 0;
  let links = 0;
  let linkErrors = 0;
  const referencedMediaIds = new Set<string>();
  for (const lesson of lessons) {
    const result = attachmentCount(lesson.attachmentsJson);
    attachments += result.count;
    if (result.error) attachmentErrors += 1;
    const linkResult = jsonArrayCount(lesson.linkedCourseSlugs);
    links += linkResult.count;
    if (linkResult.error) linkErrors += 1;
    if (lesson.videoAssetId) referencedMediaIds.add(lesson.videoAssetId);
    for (const id of mediaRefIds(`${lesson.pdfUrl ?? ""}\n${lesson.attachmentsJson}`)) {
      referencedMediaIds.add(id);
    }
  }

  const storedMediaIds = referencedMediaIds.size
    ? new Set(
        (
          await db.mediaAsset.findMany({
            where: { id: { in: [...referencedMediaIds] } },
            select: { id: true },
          })
        ).map((asset) => asset.id),
      )
    : new Set<string>();
  const missingMediaIds = [...referencedMediaIds].filter((id) => !storedMediaIds.has(id));

  const videos = lessons.filter((lesson) => Boolean(lesson.videoUrl || lesson.videoAssetId)).length;
  const embeds = lessons.filter((lesson) => Boolean(lesson.embedUrl)).length;
  const pdfs = lessons.filter((lesson) => Boolean(lesson.pdfUrl)).length;
  const quizzes = lessons.filter((lesson) => lesson.quizJson.trim().length > 0).length;
  const code = lessons.filter((lesson) => lesson.codeContent.trim().length > 0).length;
  const written = lessons.filter((lesson) => {
    const blocks = jsonArrayCount(lesson.blocksJson);
    return lesson.richText.trim().length > 0 || blocks.count > 0;
  }).length;
  const transcripts = lessons.filter((lesson) => lesson.transcript.trim().length > 0).length;
  const slugs = lessons.filter((lesson) => Boolean(lesson.slug?.trim())).length;

  const typeErrors = {
    video: lessons.filter((lesson) => (lesson.videoUrl || lesson.videoAssetId) && inferredType(lesson) !== "video"),
    embed: lessons.filter((lesson) => lesson.embedUrl && inferredType(lesson) !== "embed"),
    pdf: lessons.filter((lesson) => lesson.pdfUrl && inferredType(lesson) !== "pdf"),
    code: lessons.filter((lesson) => lesson.codeContent.trim() && inferredType(lesson) !== "code"),
  };

  const rows: InventoryRow[] = [
    { oldType: "Courses", found: courses, newType: "Course", migrated: courses, errors: 0 },
    { oldType: "Chapters/modules", found: modules, newType: "Chapter", migrated: modules, errors: 0 },
    { oldType: "Lessons", found: lessons.length, newType: "Typed lesson", migrated: lessons.length - remainingMisclassified.length, errors: remainingMisclassified.length },
    { oldType: "Lesson slugs", found: slugs, newType: "Stable lesson slug", migrated: slugs, errors: 0 },
    { oldType: "Video resources", found: videos, newType: "Video lesson", migrated: videos - typeErrors.video.length, errors: typeErrors.video.length },
    { oldType: "Website embeds", found: embeds, newType: "Embed lesson", migrated: embeds - typeErrors.embed.length, errors: typeErrors.embed.length },
    { oldType: "PDF resources", found: pdfs, newType: "PDF lesson", migrated: pdfs - typeErrors.pdf.length, errors: typeErrors.pdf.length },
    { oldType: "Attachments", found: attachments, newType: "Attachment", migrated: attachments, errors: attachmentErrors },
    { oldType: "Quiz payloads", found: quizzes, newType: "Lesson quiz", migrated: quizzes, errors: 0 },
    { oldType: "Code resources", found: code, newType: "Code lesson", migrated: code - typeErrors.code.length, errors: typeErrors.code.length },
    { oldType: "Written bodies", found: written, newType: "Learning notes/blocks", migrated: written, errors: 0 },
    { oldType: "Transcripts", found: transcripts, newType: "Transcript", migrated: transcripts, errors: 0 },
    { oldType: "Linked resources", found: links, newType: "Course/resource link", migrated: links, errors: linkErrors },
    { oldType: "Private media refs", found: referencedMediaIds.size, newType: "MediaAsset", migrated: storedMediaIds.size, errors: missingMediaIds.length },
    { oldType: "Progress records", found: progress, newType: "Account progress", migrated: progress, errors: 0 },
  ];

  const errors = [
    ...remainingMisclassified.map((lesson) => ({ id: lesson.id, title: lesson.title, error: `contentType ${lesson.contentType} should be ${inferredType(lesson)}` })),
    ...Object.entries(typeErrors).flatMap(([type, entries]) =>
      entries.map((lesson) => ({ id: lesson.id, title: lesson.title, error: `${type} resource classified as ${inferredType(lesson)}` })),
    ),
    ...(attachmentErrors ? [{ id: "attachments", title: "Attachment metadata", error: `${attachmentErrors} malformed JSON value(s)` }] : []),
    ...(linkErrors ? [{ id: "links", title: "Linked resource metadata", error: `${linkErrors} malformed JSON value(s)` }] : []),
    ...missingMediaIds.map((id) => ({ id, title: "Private media", error: "referenced MediaAsset is missing" })),
  ];

  console.table(rows);
  console.log(JSON.stringify({ apply, rows, contentTypesUpdated: apply ? misclassified.length : 0, errors }, null, 2));
  if (errors.length > 0) process.exitCode = 2;
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await db.$disconnect();
  });

