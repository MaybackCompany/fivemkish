/**
 * Quiz outcome snapshot.
 *
 * Enumerates the answer combinations a real person can actually reach through
 * QUESTIONS/showWhen and records what deriveResult returns for each, so a change
 * to the routing logic can be diffed instead of argued about.
 *
 * REACHABLE, NOT 2^n. server_status only exists when goal is server_owner and
 * coding_level only when goal is developer, so the cartesian product over all
 * questions invents combinations no answer sequence produces and would report
 * changes to rows that cannot happen. The walk below mirrors the component's own
 * gate (`!q.showWhen || q.showWhen(responses)`), applied to the answers chosen
 * so far, exactly as QuizClient does when it picks the next question.
 *
 * Written and baselined BEFORE the free-branch change: a snapshot captured after
 * the edit proves nothing.
 *
 * Usage:
 *   npx tsx scripts/quiz-snapshot.ts > artifacts/quiz-snapshot.txt
 *   npx tsx scripts/quiz-snapshot.ts --stats
 *
 * It is a .ts and not the .mjs the plan named because QUESTIONS and deriveResult
 * live in QuizClient.tsx; a .mjs cannot import them, and moving the logic to a
 * plain module before a baseline exists would be a refactor with no golden.
 */
import { QUESTIONS, deriveResult } from "../src/app/[locale]/quiz/QuizClient";

type Responses = Record<string, string>;

/** Depth-first over the questions a given answer set actually unlocks. */
function enumerate(): Responses[] {
  const out: Responses[] = [];

  function next(responses: Responses, index: number): void {
    // Same predicate the component uses to decide what to show next.
    const question = QUESTIONS.slice(index).find(
      (q) => !q.showWhen || q.showWhen(responses),
    );
    if (!question) {
      out.push(responses);
      return;
    }
    const at = QUESTIONS.indexOf(question);
    for (const answer of question.answers) {
      next({ ...responses, [question.id]: answer.value }, at + 1);
    }
  }

  next({}, 0);
  return out;
}

/** Stable key: questions in declaration order, so the diff is line-comparable. */
function key(r: Responses): string {
  return QUESTIONS.filter((q) => q.id in r)
    .map((q) => `${q.id}=${r[q.id]}`)
    .join(" ");
}

function main(): void {
  const combos = enumerate();
  const rows = combos
    .map((r) => {
      const d = deriveResult(r);
      const outcome = [
        `path=${d.path}`,
        `tier=${d.tier}`,
        `framework=${d.framework}`,
        `experience=${d.experience}`,
        `hours=${d.hours ?? "-"}`,
      ].join(" ");
      return `${key(r)}  ->  ${outcome}`;
    })
    .sort();

  if (process.argv.includes("--stats")) {
    const tiers: Record<string, number> = {};
    for (const r of combos) {
      const t = deriveResult(r).tier;
      tiers[t] = (tiers[t] ?? 0) + 1;
    }
    const total = combos.length;
    console.log(`reachable combinations: ${total}`);
    for (const [t, n] of Object.entries(tiers).sort()) {
      console.log(`  ${t}: ${n} (${((n / total) * 100).toFixed(1)}%)`);
    }
    return;
  }

  for (const row of rows) console.log(row);
}

main();

