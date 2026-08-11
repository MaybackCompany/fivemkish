/**
 * SUPPORT CORPUS EXPORT — T1.12.
 *
 * Writes docs/support-faq/ from two sources:
 *   1. src/data/faq.ts        the published, owner-approved site FAQ
 *   2. SupportAnswer rows     answers logged from Dev Help, once approved
 *
 * Run:  pnpm corpus:export
 *
 * Why a file corpus rather than "just query the DB": the corpus is reviewed in
 * pull requests. An answer that is wrong trains an assistant that is wrong, and
 * a diff is the cheapest place to catch that. It also means the corpus survives
 * the database, which matters for something Fase 4 is gated on.
 *
 * The FAQ is included because it is real, published, owner-approved answering
 * that already exists — the corpus should not start empty when we have 24 of
 * these on the site. It is tagged `source: faq` so nobody mistakes it for
 * captured Dev Help traffic. Real Dev Help volume only appears once the team
 * starts logging via POST /api/admin/support-answers.
 */

import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import type { PrismaClient } from "../src/generated/prisma/client";
import { FAQ_ITEMS } from "../src/data/faq";

let db: PrismaClient;

const OUT_DIR = join(process.cwd(), "docs", "support-faq");

interface Entry {
  question: string;
  answer: string;
  source: string;
  tags: string[];
  id: string;
}

/** YAML-safe scalar: quote and escape, so an answer with a colon cannot break the frontmatter. */
function y(s: string): string {
  return `"${s.replace(/\\/g, "\\\\").replace(/"/g, '\\"').replace(/\r?\n/g, " ")}"`;
}

function render(e: Entry): string {
  return [
    "---",
    `id: ${y(e.id)}`,
    `source: ${y(e.source)}`,
    `tags: [${e.tags.map(y).join(", ")}]`,
    "---",
    "",
    `# ${e.question}`,
    "",
    e.answer.trim(),
    "",
  ].join("\n");
}

function slug(s: string): string {
  return s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
}

async function main(): Promise<void> {
  ({ db } = await import("../src/lib/db"));

  const entries: Entry[] = FAQ_ITEMS.map((f) => ({
    id: `faq-${f.key}`,
    question: f.q,
    answer: f.a,
    source: "faq",
    tags: [f.category],
  }));

  // Only approved rows. Unreviewed answers stay out by design: a wrong answer
  // in the corpus is worse than a missing one, because it looks authoritative.
  const logged = await db.supportAnswer.findMany({
    where: { approvedAt: { not: null } },
    orderBy: { createdAt: "asc" },
    select: { id: true, question: true, answer: true, source: true, tags: true },
  });

  for (const l of logged) {
    entries.push({
      id: l.id,
      question: l.question,
      answer: l.answer,
      source: l.source,
      tags: l.tags ? l.tags.split(",").filter(Boolean) : [],
    });
  }

  mkdirSync(OUT_DIR, { recursive: true });

  const seen = new Set<string>();
  let written = 0;
  for (const e of entries) {
    let name = slug(e.question) || e.id;
    // Two questions can slug identically; suffix rather than silently overwrite,
    // which would shrink the corpus without any error.
    if (seen.has(name)) name = `${name}-${e.id.slice(-6)}`;
    seen.add(name);
    writeFileSync(join(OUT_DIR, `${name}.md`), render(e), "utf8");
    written++;
  }

  const bySource = entries.reduce<Record<string, number>>((acc, e) => {
    acc[e.source] = (acc[e.source] ?? 0) + 1;
    return acc;
  }, {});

  console.log(`support corpus: ${written} entries -> docs/support-faq/`);
  for (const [s, n] of Object.entries(bySource)) console.log(`  ${s.padEnd(10)} ${n}`);

  const pending = await db.supportAnswer.count({ where: { approvedAt: null } });
  if (pending > 0) {
    console.log(`\n${pending} logged answer(s) awaiting approval (not exported).`);
  }
  if (!bySource.dev_help) {
    console.log(
      "\nNo Dev Help answers captured yet. The flywheel only turns once the team\n" +
        "logs answers via POST /api/admin/support-answers — see docs/support-faq/README.md.",
    );
  }
}

main()
  .catch((err) => {
    console.error("export-support-corpus failed:", err);
    process.exitCode = 1;
  })
  .finally(() => void db?.$disconnect());

