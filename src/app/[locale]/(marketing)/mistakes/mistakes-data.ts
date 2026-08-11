// Shared data for the "7 Deadly FiveM Server Mistakes" lead magnet.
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
    title: "You launched before you had a hook",
    looksLike: "“Another RP server with custom cars and gangs.”",
    whyKills:
      "Players have tens of thousands of servers to choose from. If they can't tell what makes yours different in 5 seconds, they're gone. You don't have a server problem, you have a differentiation problem.",
    selfCheck:
      "Can a stranger explain what makes your server unique after reading your description once?",
    fix: "Write one sentence a stranger can repeat back. Lead with the single thing only your server does, then put it at the top of every listing and your Discord.",
  },
  {
    id: 2,
    icon: "Wrench",
    title: "You're optimizing scripts while your city is empty",
    looksLike:
      "Tweaking police payouts, adding car packs, debugging a housing script, all for a server with 3 players online.",
    whyKills:
      "You're polishing the engine of a car with no wheels. Players join because of other players, not because your job payouts are perfectly balanced.",
    selfCheck:
      "Are you spending more than half your dev time on things players won't see until they've already committed?",
    fix: "Freeze new scripts. Put 80% of your time into the first-session experience and getting the first 10 real, recurring players in the door.",
  },
  {
    id: 3,
    icon: "UserX",
    title: "You hired the wrong developer (or no developer)",
    looksLike:
      "Paid $500 for a script that broke in 2 weeks. Or spent 6 months learning Lua instead of launching.",
    whyKills:
      "Bad devs cost you money and time. No dev costs you the entire market window. The right developer pays for themselves fast.",
    selfCheck:
      "When was the last time a script you paid for actually shipped and worked without revision?",
    fix: "Hire on proof of shipped, working servers, not promises or portfolios. One vetted builder beats five cheap ones who ghost.",
  },
  {
    id: 4,
    icon: "Wallet",
    title: "You have no monetization plan (or the wrong one)",
    looksLike:
      "“I'll figure out money once people are playing.” Or donation-only with zero donations.",
    whyKills:
      "Servers cost money. If you're not covering costs, your server will die, usually in months 4 to 6 when cash and motivation run out at the same time.",
    selfCheck:
      "Do you have at least one monetization stream that covers your monthly server costs right now?",
    fix: "Pick ONE revenue stream that covers your monthly bill before you scale players. Design it to be fair and TOS-safe from day one.",
  },
  {
    id: 5,
    icon: "DoorOpen",
    title: "Your onboarding experience is hostile",
    looksLike:
      "Player joins, sees 20 rules, spawns in the middle of nowhere, presses alt+F4.",
    whyKills:
      "You spent real time and money to get that player. They decide within 90 seconds whether to stay. If your first 90 seconds don't hook them, everything else you built is wasted.",
    selfCheck:
      "Can a brand new player accomplish something meaningful in their first 5 minutes?",
    fix: "Cut the rules wall. Spawn new players straight into something fun and guided so they win once inside the first 5 minutes.",
  },
  {
    id: 6,
    icon: "Copy",
    title: "You're copying servers that already won",
    looksLike: "“Let's do what the big servers do, but with our own twist.”",
    whyKills:
      "Top servers have years of custom code, full-time teams, and huge communities. You can't out-copy them. You have to out-position them, find the niche they're too big to serve.",
    selfCheck:
      "If someone asked why they should play YOUR server instead of the big ones, do you have an answer that isn't “we have cool scripts”?",
    fix: "Stop copying the giants. Pick a specific audience or theme they're too big to serve well, and build the best server in the world for exactly those players.",
  },
  {
    id: 7,
    icon: "Users",
    title: "You're building alone",
    looksLike: "Solo dev, solo admin, solo everything. Burning out in silence.",
    whyKills:
      "This is the most common killer of FiveM servers. Not bad scripts, not low player counts. Burnout. The owner quits because they're doing 12 jobs alone and nobody knows or cares.",
    selfCheck:
      "Do you have at least ONE person you can call when you're stuck, frustrated, or about to quit?",
    fix: "Get one person in your corner before burnout decides for you, a co-owner, an active community, or a mentor who has already shipped a server.",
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
    label: "Ahead of the pack",
    message: "You're ahead of most server owners. Keep going, and shore up the one leak you flagged.",
  },
  {
    min: 2,
    max: 3,
    label: "Fixable leaks",
    message: "You have fixable leaks. Fix the highest-impact one this week before it compounds.",
  },
  {
    min: 4,
    max: 5,
    label: "Hemorrhaging",
    message: "Your server is hemorrhaging players. Start with onboarding and monetization, in that order.",
  },
  {
    min: 6,
    max: 7,
    label: "Needs help now",
    message: "You need help now. The good news: all of these are fixable, and most of them this week.",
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

