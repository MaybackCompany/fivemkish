import "dotenv/config";
import { PrismaClient } from "../src/generated/prisma/client.js";
import { PrismaMariaDb } from "@prisma/adapter-mariadb";

// ─── Community seed ──────────────────────────────────────────
//
// Creates the pinned "Introduce yourself" thread so new members
// land on a feed with a reply target instead of an empty room.
// Authored by an existing admin (or a created "Quasar Team"
// account if none exists), with one welcome comment from the
// same account. No fabricated member activity.
//
// Idempotent: keyed on the fixed INTRO_TITLE + isPinned, the
// team user is upserted by email, the comment is only created
// when the author has none on the thread.
//
// Run: npx tsx scripts/seed-community.ts

const url = new URL(process.env.DATABASE_URL!);
const adapter = new PrismaMariaDb({
  host: url.hostname,
  port: url.port ? Number(url.port) : 3306,
  user: decodeURIComponent(url.username),
  password: decodeURIComponent(url.password),
  database: url.pathname.replace(/^\//, ""),
  connectionLimit: 5,
});
const db = new PrismaClient({ adapter });

const INTRO_TITLE = "Introduce yourself";
const TEAM_EMAIL = "team@fivemcoach.com";

// Post.content and Post.contentJson are VARCHAR(191) in the current schema
// (no @db.Text), so the intro must stay under that limit and the Tiptap JSON
// stays at its "{}" default.
const INTRO_CONTENT_HTML =
  "<p>Welcome in. Say hi below with your name, your server (or the one you want to build), and the one thing you are stuck on right now. We read every reply.</p>";

// Comments render as plain text, so no HTML here.
const WELCOME_COMMENT =
  "I'll go first: welcome in. Tell us your name, your server, and where you are stuck. Short is fine.";

async function getAuthor(): Promise<{ id: string; displayName: string }> {
  const admin = await db.user.findFirst({
    where: { role: "admin" },
    orderBy: { createdAt: "asc" },
    select: { id: true, displayName: true },
  });
  if (admin) return admin;

  const team = await db.user.upsert({
    where: { email: TEAM_EMAIL },
    update: { role: "admin" },
    create: {
      email: TEAM_EMAIL,
      name: "Quasar Team",
      username: "quasar-team",
      displayName: "Quasar Team",
      role: "admin",
    },
    select: { id: true, displayName: true },
  });
  return team;
}

async function getCategoryId(): Promise<string> {
  const general = await db.category.findUnique({
    where: { slug: "general" },
    select: { id: true },
  });
  if (general) return general.id;

  const first = await db.category.findFirst({
    orderBy: { position: "asc" },
    select: { id: true },
  });
  if (first) return first.id;

  const created = await db.category.create({
    data: { name: "General", slug: "general", position: 0 },
    select: { id: true },
  });
  return created.id;
}

async function main() {
  const author = await getAuthor();
  console.log(`Author: ${author.displayName || author.id}`);

  let post = await db.post.findFirst({
    where: { title: INTRO_TITLE, isPinned: true },
    select: { id: true },
  });

  if (post) {
    console.log(`Pinned intro thread already exists (${post.id}), skipping create.`);
  } else {
    const categoryId = await getCategoryId();
    post = await db.post.create({
      data: {
        authorId: author.id,
        categoryId,
        title: INTRO_TITLE,
        content: INTRO_CONTENT_HTML,
        postType: "discussion",
        isPinned: true,
      },
      select: { id: true },
    });
    console.log(`Created pinned intro thread (${post.id}).`);
  }

  const existingComment = await db.comment.findFirst({
    where: { postId: post.id, authorId: author.id },
    select: { id: true },
  });

  if (existingComment) {
    console.log("Welcome comment already exists, skipping.");
  } else {
    await db.comment.create({
      data: {
        postId: post.id,
        authorId: author.id,
        content: WELCOME_COMMENT,
      },
    });
    await db.post.update({
      where: { id: post.id },
      data: { commentCount: { increment: 1 }, lastActivityAt: new Date() },
    });
    console.log("Created welcome comment.");
  }

  console.log("Done.");
}

main()
  .catch((err) => {
    console.error("seed-community failed:", err);
    process.exitCode = 1;
  })
  .finally(() => db.$disconnect());

