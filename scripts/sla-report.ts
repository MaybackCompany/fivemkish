/**
 * ELITE DELIVERY SLA REPORT — read-only.
 *
 * T1.9. Elite is sold on two timed promises:
 *   - "your personalized roadmap within 48 hours of onboarding"
 *   - "a private ticket lane, priority answers from the team"
 *
 * Neither had a number behind it. This script produces one, weekly, from the
 * timestamps T1.9 added. It writes nothing.
 *
 * Run:  pnpm report:sla                 last 7 days
 *       pnpm report:sla -- --days 30    any window
 *       pnpm report:sla -- --json       machine-readable, for the scorecard
 *
 * READ THIS BEFORE QUOTING THE OUTPUT ANYWHERE PUBLIC
 *
 * firstResponseAt records when a human on the team picked a ticket up in the
 * admin UI — moved it off "pending" or linked its Discord thread. The reply
 * itself is sent in Discord, which this system cannot observe. So the response
 * figures are a lower bound on attentiveness and NOT evidence that a client
 * received an answer. Publishing them as a response-time guarantee would
 * recreate exactly the kind of unbacked promise the T1.1/T1.16 batch deleted.
 *
 * The plan's own gate applies: an SLA may only be printed on the site once
 * compliance is >=95% over 30 days, measured from a source that sees actual
 * replies. This script is not yet that source; it is the instrument that tells
 * you whether building one is worth it.
 */

// A real top-level import is load-bearing beyond the type it pulls in: without
// one TS treats this file as a script, not a module, and its top-level
// declarations land in the global scope where `main` collides with the `main`
// in scripts/seed-addon-products.ts. (Hence runReport, not main, below.)
import type { PrismaClient } from "../src/generated/prisma/client";

// Assigned once at the top of runReport, not at module scope: tsx transpiles to
// CJS, where a top-level await is a hard build error even though tsc accepts
// it. Lazy and relative matches scripts/billing-integrity.ts, and going through
// src/lib/db is required rather than stylistic — Prisma 7 needs the explicit
// MariaDB driver adapter that module wires up.
let db: PrismaClient;

/** Elite's advertised kickoff-roadmap turnaround. */
const ROADMAP_SLA_HOURS = 48;
/** No response SLA is advertised; this is the internal target being tested. */
const TICKET_TARGET_HOURS = 24;

const HOUR_MS = 3600_000;

interface Args {
  days: number;
  json: boolean;
}

function parseArgs(argv: string[]): Args {
  const i = argv.indexOf("--days");
  const raw = i >= 0 ? Number(argv[i + 1]) : 7;
  const days = Number.isFinite(raw) && raw > 0 ? Math.floor(raw) : 7;
  return { days, json: argv.includes("--json") };
}

const hoursBetween = (from: Date, to: Date): number =>
  (to.getTime() - from.getTime()) / HOUR_MS;

/** Median, not mean: one forgotten ticket must not hide a healthy queue. */
function median(xs: number[]): number | null {
  if (xs.length === 0) return null;
  const s = [...xs].sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
}

const pct = (n: number, d: number): number | null =>
  d === 0 ? null : Math.round((n / d) * 1000) / 10;

const fmtH = (h: number | null): string => (h === null ? "n/a" : `${h.toFixed(1)}h`);
const fmtPct = (p: number | null): string => (p === null ? "n/a" : `${p}%`);

interface Section {
  eligible: number;
  answered: number;
  withinTarget: number;
  medianHours: number | null;
  compliance: number | null;
  outstanding: number;
}

async function roadmapSection(since: Date): Promise<Section> {
  // Only roadmaps whose clock actually started (signed-in intake). Anonymous
  // leads never triggered a kickoff obligation, and counting them would invent
  // breaches out of people who never bought anything.
  const rows = await db.personalizedRoadmap.findMany({
    where: { slaStartedAt: { not: null, gte: since } },
    select: { slaStartedAt: true, deliveredAt: true },
  });

  const durations = rows
    .filter((r) => r.deliveredAt && r.slaStartedAt)
    .map((r) => hoursBetween(r.slaStartedAt!, r.deliveredAt!));
  const withinTarget = durations.filter((h) => h <= ROADMAP_SLA_HOURS).length;

  return {
    eligible: rows.length,
    answered: durations.length,
    withinTarget,
    medianHours: median(durations),
    compliance: pct(withinTarget, rows.length),
    outstanding: rows.length - durations.length,
  };
}

async function ticketSection(since: Date): Promise<Section> {
  // Clock starts at the client's brief, not at purchase: the ticket is created
  // empty at checkout, and we cannot answer a question nobody has asked yet.
  const rows = await db.serviceTicket.findMany({
    where: { clientMessageAt: { not: null, gte: since } },
    select: { clientMessageAt: true, firstResponseAt: true, status: true },
  });

  const durations = rows
    .filter((r) => r.firstResponseAt && r.clientMessageAt)
    .map((r) => hoursBetween(r.clientMessageAt!, r.firstResponseAt!));
  const withinTarget = durations.filter((h) => h <= TICKET_TARGET_HOURS).length;

  return {
    eligible: rows.length,
    answered: durations.length,
    withinTarget,
    medianHours: median(durations),
    compliance: pct(withinTarget, rows.length),
    outstanding: rows.length - durations.length,
  };
}

/** Tickets sold with a deadline that has passed unanswered. Needs eyes today. */
async function breaches(now: Date) {
  return db.serviceTicket.findMany({
    where: {
      slaDueAt: { not: null, lt: now },
      firstResponseAt: null,
      status: { notIn: ["completed", "cancelled"] },
    },
    select: { id: true, slaDueAt: true, clientMessageAt: true },
    orderBy: { slaDueAt: "asc" },
    take: 50,
  });
}

function printSection(title: string, s: Section, targetHours: number): void {
  console.log(`\n${title}`);
  console.log(`  started in window   ${s.eligible}`);
  console.log(`  delivered/answered  ${s.answered}`);
  console.log(`  still outstanding   ${s.outstanding}`);
  console.log(`  median time         ${fmtH(s.medianHours)}`);
  console.log(`  within ${targetHours}h          ${s.withinTarget}/${s.eligible}  (${fmtPct(s.compliance)})`);
}

async function runReport(): Promise<void> {
  ({ db } = await import("../src/lib/db"));

  const { days, json } = parseArgs(process.argv.slice(2));
  const now = new Date();
  const since = new Date(now.getTime() - days * 24 * HOUR_MS);

  const [roadmaps, tickets, overdue] = await Promise.all([
    roadmapSection(since),
    ticketSection(since),
    breaches(now),
  ]);

  if (json) {
    console.log(
      JSON.stringify(
        {
          window: { days, since: since.toISOString(), until: now.toISOString() },
          roadmaps,
          tickets,
          overdueUnanswered: overdue.length,
          // Consumers must not silently treat this as a client-facing SLA.
          caveat:
            "firstResponseAt = team picked the ticket up in admin, not a confirmed client reply (replies happen in Discord, unobserved).",
        },
        null,
        2,
      ),
    );
    return;
  }

  console.log(`\nELITE DELIVERY SLA — last ${days} day(s)`);
  console.log(`${since.toISOString()}  ->  ${now.toISOString()}`);

  printSection(`KICKOFF ROADMAPS (advertised: ${ROADMAP_SLA_HOURS}h)`, roadmaps, ROADMAP_SLA_HOURS);
  printSection(`TICKET FIRST RESPONSE (internal target: ${TICKET_TARGET_HOURS}h)`, tickets, TICKET_TARGET_HOURS);

  console.log(`\nOVERDUE, NEVER ANSWERED  ${overdue.length}`);
  for (const t of overdue.slice(0, 10)) {
    console.log(`  ${t.id}  due ${t.slaDueAt?.toISOString()}`);
  }
  if (overdue.length > 10) console.log(`  ... and ${overdue.length - 10} more`);

  if (roadmaps.eligible === 0 && tickets.eligible === 0) {
    console.log(
      "\nNo instrumented work in this window. Expected until T1.9 has been " +
        "deployed long enough for new tickets and roadmaps to carry the new " +
        "timestamps — rows created before it have none and are excluded rather " +
        "than backfilled with guesses.",
    );
  }

  console.log(
    "\nCAVEAT: firstResponseAt means the team picked the ticket up in admin. " +
      "The reply is sent in Discord, which this system cannot see. Do not " +
      "publish these as a client-facing response-time guarantee.",
  );
}

runReport()
  .catch((err) => {
    console.error("sla-report failed:", err);
    process.exitCode = 1;
  })
  // Guarded: if the dynamic import itself failed, db was never assigned.
  .finally(() => void db?.$disconnect());

