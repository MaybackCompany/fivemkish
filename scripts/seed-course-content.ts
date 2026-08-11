import "dotenv/config";
import { PrismaClient } from "../src/generated/prisma/client.js";
import { PrismaMariaDb } from "@prisma/adapter-mariadb";
import { COURSE_CONTENT } from "../prisma/content/courses.js";

// Applies the authored course catalog to an existing database. For each course
// it updates metadata and rewrites lesson content, matching lessons by
// POSITION so lesson ids (and therefore member progress) survive even when a
// draft course is renamed into a new audience track. Idempotent — safe to
// re-run after editing content in prisma/content/.

const url = new URL(process.env.DATABASE_URL!);
const adapter = new PrismaMariaDb({
  host: url.hostname,
  port: url.port ? Number(url.port) : 3306,
  user: decodeURIComponent(url.username),
  password: decodeURIComponent(url.password),
  database: url.pathname.replace(/^\//, ""),
  connectionLimit: 10,
});
const prisma = new PrismaClient({ adapter });

const withModules = {
  modules: { orderBy: { position: "asc" as const }, include: { lessons: true } },
};

async function applyCourse(c: (typeof COURSE_CONTENT)[number]): Promise<void> {
  let course = await prisma.course.findFirst({ where: { slug: c.slug }, include: withModules });
  let migratedFrom: string | null = null;
  if (!course && c.oldSlug) {
    course = await prisma.course.findFirst({ where: { slug: c.oldSlug }, include: withModules });
    if (course) migratedFrom = c.oldSlug;
  }
  if (!course) {
    console.warn(`Course "${c.slug}" not found (no oldSlug match) — run the main seed first. Skipping.`);
    return;
  }

  await prisma.course.update({
    where: { id: course.id },
    data: {
      slug: c.slug,
      title: c.title,
      description: c.description,
      permissionLevel: c.permissionLevel,
      published: c.published,
      position: c.position,
    },
  });

  let mod = course.modules[0];
  if (!mod) {
    mod = { ...(await prisma.module.create({
      data: { courseId: course.id, title: "Getting Started", position: 0 },
    })), lessons: [] };
  }
  const existing = [...mod.lessons].sort((a, b) => a.position - b.position);

  for (const l of c.lessons) {
    const data = {
      title: l.title,
      position: l.position,
      contentType: l.contentType,
      blocksJson: JSON.stringify(l.blocks),
    };
    const match = existing.find((e) => e.position === l.position);
    if (match) {
      await prisma.lesson.update({ where: { id: match.id }, data });
    } else {
      await prisma.lesson.create({ data: { ...data, moduleId: mod.id } });
    }
  }

  const keep = new Set(c.lessons.map((l) => l.position));
  const surplus = existing.filter((e) => !keep.has(e.position));
  for (const s of surplus) {
    await prisma.lesson.delete({ where: { id: s.id } });
  }

  const verb = migratedFrom ? `Migrated ${migratedFrom} →` : "Updated";
  console.log(`${verb} ${c.slug}: ${c.lessons.length} lesson(s)${surplus.length ? `, removed ${surplus.length} surplus` : ""}.`);
}

async function main() {
  for (const c of COURSE_CONTENT) {
    await applyCourse(c);
  }
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());

