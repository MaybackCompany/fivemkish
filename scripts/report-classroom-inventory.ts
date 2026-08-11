import { db } from "../src/lib/db";
import { parseQuizJson } from "../src/lib/classroom-forge/quiz";

async function main() {
  const [courses, modules, lessons, progress, assets] = await Promise.all([
    db.course.count(),
    db.module.count(),
    db.lesson.findMany({
      select: {
        id: true,
        title: true,
        contentType: true,
        videoUrl: true,
        videoAssetId: true,
        pdfUrl: true,
        embedUrl: true,
        attachmentsJson: true,
        quizJson: true,
      },
    }),
    db.lessonProgress.count(),
    db.mediaAsset.count(),
  ]);

  const byType: Record<string, number> = {};
  let videos = 0;
  let pdfs = 0;
  let embeds = 0;
  let attachments = 0;
  let quizzes = 0;
  const errors: Array<{ lessonId: string; title: string; field: string }> = [];

  for (const lesson of lessons) {
    byType[lesson.contentType] = (byType[lesson.contentType] ?? 0) + 1;
    if (lesson.videoUrl || lesson.videoAssetId) videos += 1;
    if (lesson.pdfUrl) pdfs += 1;
    if (lesson.embedUrl) embeds += 1;
    if (lesson.quizJson && parseQuizJson(lesson.quizJson)) quizzes += 1;
    else if (lesson.quizJson) errors.push({ lessonId: lesson.id, title: lesson.title, field: "quizJson" });
    try {
      const files: unknown = JSON.parse(lesson.attachmentsJson || "[]");
      if (!Array.isArray(files)) throw new Error("not an array");
      attachments += files.length;
    } catch {
      errors.push({ lessonId: lesson.id, title: lesson.title, field: "attachmentsJson" });
    }
  }

  console.log(JSON.stringify({
    courses,
    modules,
    lessons: lessons.length,
    byType,
    videos,
    pdfs,
    attachments,
    embeds,
    quizzes,
    progress,
    mediaAssets: assets,
    errors,
  }, null, 2));
  if (errors.length > 0) process.exitCode = 1;
}

main()
  .catch((error: unknown) => {
    console.error(error instanceof Error ? error.message : "Classroom inventory failed");
    process.exitCode = 1;
  })
  .finally(async () => db.$disconnect());

