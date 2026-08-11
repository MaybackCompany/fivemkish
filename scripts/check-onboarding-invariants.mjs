// Regression gate for the 2026-07-10 onboarding lockout incident (see
// docs/DECISIONS.md "Onboarding"). Two invariants:
//
//  1. The onboarding wizard must NOT mark completion on view/mount. Exactly
//     one `/api/user/onboarding-complete` call may exist in OnboardingClient
//     (the goToDashboard finish/skip handler). A second call means someone
//     reintroduced the mount-time flag that locked members out with unsaved
//     data.
//
//  2. Every editor of `ninetyDayGoal` must clamp at 191 chars — the DB column
//     is VARCHAR(191) and longer values throw P2000 (500 on save). If the
//     column is widened to TEXT, update LIMIT below alongside the code.
//
// Run: node scripts/check-onboarding-invariants.mjs   (exit 1 on violation)
import { readFileSync } from "fs";

const LIMIT = 191;
let failed = false;
const fail = (msg) => { console.error("FAIL:", msg); failed = true; };

const read = (p) => readFileSync(p, "utf8");

// Invariant 1: single completion call, and it lives in goToDashboard.
const client = read("src/app/[locale]/onboarding/OnboardingClient.tsx");
const completeCalls = client.match(/onboarding-complete/g) ?? [];
if (completeCalls.length !== 1) {
  fail(`OnboardingClient has ${completeCalls.length} onboarding-complete references (want exactly 1, inside goToDashboard)`);
}
if (!/async function goToDashboard[\s\S]{0,400}onboarding-complete/.test(client)) {
  fail("the single onboarding-complete call is not inside goToDashboard");
}

// Invariant 2: goal limits everywhere == LIMIT.
const goalSurfaces = [
  ["src/app/api/user/goal/route.ts", /MAX_GOAL_LEN = (\d+)/],
  ["src/app/[locale]/onboarding/OnboardingClient.tsx", /GOAL_MAX = (\d+)/],
  ["src/components/account/JourneyCard.tsx", /slice\(0, ?(\d+)\)/],
];
for (const [file, re] of goalSurfaces) {
  const m = read(file).match(re);
  if (!m) fail(`${file}: goal limit pattern not found (refactor? update this probe)`);
  else if (Number(m[1]) > LIMIT) fail(`${file}: goal limit ${m[1]} exceeds DB column cap ${LIMIT} (P2000 on save)`);
}

if (failed) process.exit(1);
console.log("OK: onboarding completion fires only on finish/skip; all goal limits <= " + LIMIT);

