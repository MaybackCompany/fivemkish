/**
 * SUPPORT CORPUS EXPORT — T1.12.
 *
 * Writes docs/support-faq/ from complete FAQ entries and approved
 * SupportAnswer rows. Empty or partial entries stop the export before any
 * existing reviewed file is changed.
 *
 * Run:  pnpm corpus:export
 *
 * Why a file corpus rather than "just query the DB": the corpus is reviewed in
 * pull requests. An answer that is wrong trains an assistant that is wrong, and
 * a diff is the cheapest place to catch that. It also means the corpus survives
 * the database, which matters for something Fase 4 is gated on.
 *
 * The current FAQ source intentionally has no approved answers, so the export
 * remains disabled until those answers are reviewed and filled in.
 */

import { mkdirSync, readdirSync, unlinkSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import type { PrismaClient } from "../src/generated/prisma/client";
import { FAQ_ITEMS } from "../src/data/faq";

let db: PrismaClient;

const OUT_DIR = join(process.cwd(), "docs", "support-faq");

export interface SupportCorpusEntry {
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

function render(e: SupportCorpusEntry): string {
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
  const entries: SupportCorpusEntry[] = FAQ_ITEMS.map((f) => ({
    id: `faq-${f.key}`,
    question: f.q,
    answer: f.a,
    source: "faq",
    tags: [f.category],
  }));
  validateEntries(entries);

  ({ db } = await import("../src/lib/db"));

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

  const written = writeSupportCorpus(entries, OUT_DIR);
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

function validateEntries(entries: readonly SupportCorpusEntry[]): void {
  if (entries.length === 0) throw new Error("support corpus has no approved entries");
  for (const entry of entries) {
    for (const field of ["id", "question", "answer", "source"] as const) {
      if (!entry[field].trim()) throw new Error(`support corpus entry ${entry.id || "<unknown>"} has an empty ${field}`);
    }
  }
}

export function writeSupportCorpus(
  entries: readonly SupportCorpusEntry[],
  outDir = OUT_DIR,
): number {
  validateEntries(entries);
  const seen = new Set<string>();
  const output = entries.map((entry) => {
    let name = slug(entry.question) || entry.id;
    if (seen.has(name)) name = `${name}-${entry.id.slice(-6)}`;
    seen.add(name);
    return { name: `${name}.md`, body: render(entry) };
  });

  mkdirSync(outDir, { recursive: true });
  for (const entry of readdirSync(outDir, { withFileTypes: true })) {
    if (entry.name === "README.md" || !entry.name.endsWith(".md")) continue;
    if (!entry.isFile()) throw new Error(`${entry.name} is not a regular corpus file`);
    unlinkSync(join(outDir, entry.name));
  }

  for (const file of output) {
    writeFileSync(join(outDir, file.name), file.body, "utf8");
  }
  return output.length;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main()
    .catch((err) => {
      console.error("export-support-corpus failed:", err);
      process.exitCode = 1;
    })
    .finally(() => void db?.$disconnect());
}
