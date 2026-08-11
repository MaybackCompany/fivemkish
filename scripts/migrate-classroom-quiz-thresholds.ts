import { db } from "../src/lib/db";
import { parseQuizJson } from "../src/lib/classroom-forge/quiz";

const apply = process.argv.includes("--apply");

async function main() {
  const lessons = await db.lesson.findMany({
    where: { quizJson: { not: "" } },
    select: { id: true, title: true, quizJson: true },
    orderBy: { id: "asc" },
  });

  let legacy = 0;
  let current = 0;
  let invalid = 0;
  let updated = 0;
  const errors: Array<{ id: string; title: string; reason: string }> = [];

  for (const lesson of lessons) {
    let stored: unknown;
    try {
      stored = JSON.parse(lesson.quizJson);
    } catch {
      invalid += 1;
      errors.push({ id: lesson.id, title: lesson.title, reason: "Invalid JSON" });
      continue;
    }

    const normalized = parseQuizJson(lesson.quizJson);
    if (!normalized) {
      invalid += 1;
      errors.push({ id: lesson.id, title: lesson.title, reason: "Quiz validation failed" });
      continue;
    }

    const record = stored && typeof stored === "object" && !Array.isArray(stored)
      ? stored as Record<string, unknown>
      : {};
    const isLegacy = typeof record.passThreshold === "number" && typeof record.passPercentage !== "number";
    if (!isLegacy) {
      current += 1;
      continue;
    }

    legacy += 1;
    if (apply) {
      await db.lesson.update({
        where: { id: lesson.id },
        data: { quizJson: JSON.stringify(normalized) },
      });
      updated += 1;
    }
  }

  const report = {
    mode: apply ? "apply" : "dry-run",
    scanned: lessons.length,
    legacy,
    current,
    invalid,
    updated,
    errors,
  };
  console.log(JSON.stringify(report, null, 2));

  if (errors.length > 0) process.exitCode = 1;
}

main()
  .catch((error: unknown) => {
    console.error(error instanceof Error ? error.message : "Quiz migration failed");
    process.exitCode = 1;
  })
  .finally(async () => {
    await db.$disconnect();
  });

