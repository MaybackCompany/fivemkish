/**
 * One-time migration: convert each BlogArticle's markdown columns into the
 * block-model `blocksJson` (design: Blog OS). Idempotent — skips rows that
 * already have a non-empty blocksJson. The markdown columns are LEFT INTACT as
 * a backup and as the public render fallback for any unmigrated row.
 *
 *   npx tsx scripts/migrate-blog-to-blocks.ts          # dry run (default) — logs only
 *   npx tsx scripts/migrate-blog-to-blocks.ts --write   # persist blocksJson
 *
 * Requires `prisma db push` to have added the blocksJson column first.
 *
 * Conversion logic lives in src/lib/blog-blocks/from-markdown.ts (shared with
 * the per-article convert-to-blocks API). This file is just the CLI + DB loop.
 */
import { db } from "@/lib/db";
import { articleToBlocks } from "@/lib/blog-blocks/from-markdown";

const WRITE = process.argv.includes("--write");

async function main() {
  const articles = await db.blogArticle.findMany();
  let migrated = 0;
  let skipped = 0;

  for (const a of articles) {
    const existing = (a.blocksJson || "[]").trim();
    if (existing && existing !== "[]") {
      skipped++;
      continue;
    }
    const blocks = articleToBlocks(a);
    const counts = blocks.reduce<Record<string, number>>((m, b) => {
      m[b.type] = (m[b.type] ?? 0) + 1;
      return m;
    }, {});
    console.log(
      `${WRITE ? "WRITE" : "DRY "} ${a.slug.padEnd(42)} ${blocks.length} blocks  ${JSON.stringify(counts)}`,
    );
    if (WRITE) {
      await db.blogArticle.update({ where: { id: a.id }, data: { blocksJson: JSON.stringify(blocks) } });
    }
    migrated++;
  }

  console.log(
    `\n${WRITE ? "Migrated" : "Would migrate"} ${migrated} article(s); skipped ${skipped} already-migrated.${
      WRITE ? "" : "  (dry run — pass --write to persist)"
    }`,
  );
  await db.$disconnect();
}

main().catch(async (e) => {
  console.error(e);
  await db.$disconnect();
  process.exit(1);
});

