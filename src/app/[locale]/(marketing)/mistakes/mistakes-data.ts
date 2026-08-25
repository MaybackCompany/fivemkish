// Shared data for the seven-pattern FiveM server diagnostic.
// Pure data (no React / no lucide) so it can be imported by the client page,
// the API route, and the email template without pulling UI deps server-side.
//
// Honesty rule (project-locked): every mistake describes a REAL pattern seen in
// client servers. No income claims, no fabricated outcomes, no fake scarcity.

export interface Mistake {
  /** 1-based id; also the value stored in the lead's `mistakes` array. */
  id: number;
  /** Lucide icon name — mapped to a component in the client. */
  icon: string;
  /** Punchy mistake name. */
  title: string;
  /** Relatable "what it looks like" — makes the owner nod. */
  looksLike: string;
  /** Direct, honest "why it kills your server". */
  whyKills: string;
  /** Yes/no self-check question. */
  selfCheck: string;
  /** Concrete first fix (used on-page + in the report email). */
  fix: string;
}

export const MISTAKES: readonly Mistake[] = [
  {
    id: 1,
    icon: "Crosshair",
    title: "Your server description is too generic",
    looksLike: "“Another RP server with custom cars and gangs.”",
    whyKills:
      "A generic description does not help a visitor understand who the server is for or what makes its experience distinct.",
    selfCheck:
      "Can a stranger explain what makes your server unique after reading your description once?",
    fix: "Write one specific sentence about the intended player and experience, then use the same wording in listings and Discord.",
  },
  {
    id: 2,
    icon: "Wrench",
    title: "You prioritize scripts before the first-session path",
    looksLike:
      "Adding vehicles and jobs while the join, character, spawn, and first-task flow is still unclear.",
    whyKills:
      "Technical polish and first-session clarity solve different problems. New scripts do not correct an unclear onboarding path by themselves.",
    selfCheck:
      "Are you spending more than half your dev time on things players won't see until they've already committed?",
    fix: "Pause new additions for one review cycle. Map and test the first session before choosing the next script task.",
  },
  {
    id: 3,
    icon: "UserX",
    title: "Your development scope is not verifiable",
    looksLike:
      "Work starts without written deliverables, dependencies, acceptance checks, ownership, or a support boundary.",
    whyKills:
      "Without a written scope, the buyer and developer cannot verify completion or distinguish a defect from a new request.",
    selfCheck:
      "When was the last time a script you paid for actually shipped and worked without revision?",
    fix: "Write the expected behavior, dependencies, acceptance checks, ownership, and support boundary before work begins.",
  },
  {
    id: 4,
    icon: "Wallet",
    title: "Your operating costs and monetization rules are undocumented",
    looksLike:
      "“I'll figure out money once people are playing.” Or donation-only with zero donations.",
    whyKills:
      "Hosting, tools, scripts, and support create ongoing costs. Monetization also has platform and community constraints that need review before launch.",
    selfCheck:
      "Do you have at least one monetization stream that covers your monthly server costs right now?",
    fix: "Document recurring costs, then review one optional monetization model against current Cfx.re and Tebex terms. Do not treat revenue as guaranteed.",
  },
  {
    id: 5,
    icon: "DoorOpen",
    title: "Your first-session path is unclear",
    looksLike:
      "Player joins, sees 20 rules, spawns in the middle of nowhere, presses alt+F4.",
    whyKills:
      "A long rules wall, unclear controls, or no first task adds avoidable friction before a new player understands the server.",
    selfCheck:
      "Can a first-time player find the next required action without asking staff?",
    fix: "Run a fresh-account walkthrough. Record every blocked or ambiguous step, then fix the earliest one first.",
  },
  {
    id: 6,
    icon: "Copy",
    title: "You copy visible features without defining your audience",
    looksLike: "“Let's do what the big servers do, but with our own twist.”",
    whyKills:
      "Copying visible features does not reproduce another server's community, operations, positioning, or technical constraints.",
    selfCheck:
      "If someone asked why they should play YOUR server instead of the big ones, do you have an answer that isn't “we have cool scripts”?",
    fix: "Name one specific audience and the experience you intend to serve, then remove features that do not support that choice.",
  },
  {
    id: 7,
    icon: "Users",
    title: "The project depends on one person",
    looksLike: "Solo dev, solo admin, solo everything. Burning out in silence.",
    whyKills:
      "When every operational decision and credential depends on one person, ordinary interruptions can stop support, moderation, and development work.",
    selfCheck:
      "Do you have at least ONE person you can call when you're stuck, frustrated, or about to quit?",
    fix: "Document responsibilities, secure access, and one backup owner for each critical operational task.",
  },
] as const;

export interface ScoreTier {
  /** Inclusive lower bound of flagged count. */
  min: number;
  /** Inclusive upper bound of flagged count. */
  max: number;
  label: string;
  message: string;
}

export const SCORE_TIERS: readonly ScoreTier[] = [
  {
    min: 0,
    max: 1,
    label: "Review the details",
    message: "Few patterns are selected. Verify the remaining assumptions before changing the stack.",
  },
  {
    min: 2,
    max: 3,
    label: "Prioritize the next review",
    message: "Several patterns are selected. Start with the earliest dependency in the build or operating flow.",
  },
  {
    min: 4,
    max: 5,
    label: "Map the dependencies",
    message: "Multiple patterns overlap. Confirm the problem and dependency order before adding new work.",
  },
  {
    min: 6,
    max: 7,
    label: "Plan the recovery sequence",
    message: "Most patterns are selected. Use the report as a planning heuristic, then verify each item against the actual server.",
  },
] as const;

export function scoreTierFor(count: number): ScoreTier {
  return (
    SCORE_TIERS.find((t) => count >= t.min && count <= t.max) ??
    SCORE_TIERS[SCORE_TIERS.length - 1]
  );
}

/** Stable slug used as the lead's `leadMagnet` value + analytics id. */
export const MISTAKES_MAGNET_SLUG = "7-deadly-mistakes";

/**
 * Fix-impact order (mistake ids, highest impact first). Used to rank a lead's
 * flagged mistakes in the report email so the "#1 thing to fix now" is the
 * highest-leverage one, not just the first they happened to check.
 */
export const PRIORITY_ORDER: readonly number[] = [1, 5, 4, 2, 7, 6, 3] as const;

/** Return the flagged ids sorted by fix-impact (highest first). */
export function sortByPriority(ids: readonly number[]): number[] {
  return [...ids].sort(
    (a, b) => PRIORITY_ORDER.indexOf(a) - PRIORITY_ORDER.indexOf(b),
  );
}

/** Look up a mistake by id (returns undefined for out-of-range ids). */
export function mistakeById(id: number): Mistake | undefined {
  return MISTAKES.find((m) => m.id === id);
}
