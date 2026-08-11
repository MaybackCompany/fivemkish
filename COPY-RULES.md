# COPY-RULES.md — review criterion for every user-facing line

Adopted 2026-08-09 from the external copy audit (Part 5.1), adjusted where the
audit's own drafts conflicted with owner locks. Every new or edited user-facing
string passes the test at the bottom before it ships. Where a rule has a gate,
the gate is named; where it says HONOR SYSTEM, nothing fails automatically and
the reviewer is the gate.

## Root principle

Every promise has a real mechanism behind it in the code, the process, or the
product. If you cannot point at the mechanism, the line does not print.
Short lines. Scan, not read.

## Rule 1 — Abstraction to verifiable condition

Every claim must be finishable with "...and you can check it like this."
Empty words are banned unless followed by their measurable condition.

- Banned alone: "premium support", "expert guidance", "everything you need",
  "world-class", "a team that has your back".
- Allowed: "a Quasar developer replies in Dev Help within 24 hours Monday to
  Friday", "your roadmap delivered 48 hours after kickoff", "delivered as a
  document in your private ticket within 7 days".
- Test: if two competitors can copy the sentence word for word without lying,
  the sentence says nothing. Rewrite it with a number, a deadline, or an
  artifact.

Gate: HONOR SYSTEM.

## Rule 2 — What may be promised

- MAY promise what FiveM Coach controls: response times, document delivery
  deadlines, deliverable artifacts (roadmap, build plan, installed and tested
  server), written scope, code ownership, revision counts inside scope.
- MUST NOT promise: players, income, profitability, retention, or launch dates
  without a written scope. No "players don't quit" as a guarantee. No
  universal "N days to live server" promise; observed outcomes are stated as
  observations with their dependency named ("most owners who follow the
  roadmap...", "depending on scope").
- What cannot be controlled cannot be guaranteed.

Gates: zero-income-claims is a standing lock (docs/DECISIONS.md 2026-06-25);
`src/__tests__/no-unbacked-email-promises.test.ts` enforces it for the lead
drip. Everywhere else: HONOR SYSTEM.

## Rule 3 — The work guarantee. No money remedies, cash OR credit

Owner, 2026-08-09: "we work with you until you reach goal is our policy.
NO CASH REFUNDS."

- Never write "money back", "refund", "cash" as a marketing remedy. The only
  mention of refunds lives in the legal Refund Policy, and it says sales are
  final.
- STRICTER THAN THE AUDIT DRAFT: credit remedies are banned too. "Your next
  month is on us", "fee creditable toward a build", account credit — all of it
  is a monetary remedy wearing a different noun, and none of it has a
  mechanism in the code. The audit's proposed X-Ray line ("your next month of
  Elite is on us... 100% creditable") fails its own Rule 1 and this rule.
- A guarantee is written with three visible pieces: the "done" criterion (the
  result agreed at kickoff), the client's obligation (what they must do for it
  to apply), and the remedy (we keep working at no extra cost until the agreed
  result). Scope bounded in writing; work outside scope is quoted separately.
  Never "until you're happy", never unlimited.

Gate: `src/lib/xray-guarantee-term.test.ts` (`MONEY_REMEDY`, 13 patterns, all
five languages, retired strings kept as liveness fixtures) guards the X-Ray
term. Every other surface: HONOR SYSTEM, swept by substance not by name.

## Rule 4 — Next steps

Maximum two per page: one primary, one secondary. The primary is the same
across the whole page. Any third CTA is removed or demoted to a discreet text
link.

NOTE, unresolved lock conflict: the standing CTA-spine lock says the quiz
(`#get-plan`) is the ONE dominant CTA sitewide; the 2026-08-09 audit proposes
the Server X-Ray as the primary. That is an owner decision. Until it is made,
new pages follow the two-CTA maximum and the home keeps its locked spine.

Gate: HONOR SYSTEM.

## Rule 5 — Scarcity

Only real scarcity, declared as an operating fact with its reason ("we do
these by hand"), never as a pressure counter. No countdowns, no "sale ends
tonight", no fake founding access.

NOTE, open owner call: the X-Ray slot line currently shows the live remaining
count ("N left") next to its reason. The count is real, DB-backed, and closes
checkout (src/lib/xray-slots.ts — "the number CLOSES checkout. It is not
decoration"). The audit recommends dropping the counter format entirely.
Owner decides; do not change `slotCopy` without that decision.

Gate: the count itself is real by construction (xray-slots + DB). Format:
HONOR SYSTEM.

## Rule 6 — Social proof

Each piece of proof sits next to the claim it backs, not in a detached
carousel. Never repeat the same testimonial on one page. Hard numbers (230
reviews, 60,000+ scripts) are cited once with a linked source. No inflation.

Gate: HONOR SYSTEM.

## Rule 7 — The value stack

No fictional prices on components ("€480 value") unless they are real,
verifiable member-store prices. A component without a real sale price is
listed without a number.

NOTE: the home's "€2,800+" stack lives in `src/lib/offer-stack.ts` (single
source, locked 2026-07). Removing or renumbering it is an owner decision
queued from the audit, not a drive-by edit.

Gates: `src/__tests__/no-price-literals.test.ts` (EUR-literal ratchet),
`src/__tests__/no-partner-discount-claims.test.ts`,
`src/messages/pricing-discounts.test.ts`. Stack composition: HONOR SYSTEM.

## Pass/fail test — apply to any line

A line PASSES only if all four hold:

1. Mechanism, number, deadline, or artifact behind it? (no → fail)
2. Can FiveM Coach fulfil it 100% without depending on the client's effort or
   the market? (no → rewrite as mechanism)
3. Would it survive an angry client reading it to their bank as evidence?
   (promised money that does not come back → fail)
4. Short and scannable? (a paragraph → cut it)

## Standing style locks (repo-wide, from docs/DECISIONS.md)

- No emoji, no em dashes in user-facing copy.
- Green = savings only. Brand blue lives on the `--orange` token.
- No arrows on CTAs, ever.
- Prices derive from the seam (pricing-matrix / resolvePrice), never restated
  as literals.
- Numbers the code measures are interpolated, never handwritten
  (`XRAY_SLA_DAYS`, `XRAY_MONTHLY_CAP`, `{days}`, `{cap}`).

