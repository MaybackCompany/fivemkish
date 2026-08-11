# CONTEXT — FiveM Coach domain glossary

Canonical terms for the marketing + offer surface. Glossary only: no implementation
detail, no copy drafts. Resolve a term here once; use it consistently everywhere
(pricing card, hero, FAQ, checkout, compare pages, emails, Discord).

Sources of truth: `docs/growth/OFFER-ARCHITECT.md`, `docs/growth/FOUNDER-PLAYBOOK-AUDIT.md`,
`docs/growth/marketing-report.md`. The pricing card itself lives in
`src/components/landing-v2/PricingPaths.tsx` + `src/lib/offer-stack.ts`.

## Audience

- **Owner** — the ICP. A FiveM server OWNER / operator. NOT an aspiring developer and
  NOT a script seller. Code-learning is a secondary perk, never the spine. Every promise
  is framed to the Owner's outcome (a running server players stay in), not to a
  developer career or to reselling scripts.

## Promise + positioning

- **The desire** — what the Owner wants: a FiveM server players do not quit (retention),
  i.e. a populated, live server. This is a RETENTION promise, never an income/earnings
  promise. The hero owns the headline form ("a FiveM server players don't quit"); cards
  nod to it without repeating it verbatim.
- **Villain** — pay-to-rank visibility: the belief that the server list is rigged and
  only bought placement / a backer gets you seen. The brand's flip: retention beats
  bought rank. LOCKED scope: the villain is NOT a section headline or the page's
  signature device (a villain-led hero was rejected via two-gate taste review; the hero
  "clock" is the single signature device). Do NOT use villain taglines as section heads
  or card copy. ALLOWED: an FAQ may directly ANSWER the pay-to-rank objection (it is the
  research-validated #1 limiting belief, so objection-handling it is legitimate). The
  line between the two: answering a buyer's question = fine; leading a section/card with
  the villain = not fine.
- **The three paths** — the tiers as levels of help, not feature bundles:
  Builder = do-it-yourself (tripwire), Elite = done-with-you (the HERO tier, 1:1),
  Enterprise = done-for-you (premium anchor / decoy that makes Elite look cheap).

## Money + guarantees

- **Value kept** — total stack value minus the price paid, shown in whole euros
  (e.g. "you keep EUR 816"). The canonical card value frame. Replaces "% off", which
  collided with the separate yearly "save X%" line. Dollar-kept over percent-off.
- **Save %** — the YEARLY discount only (yearly price vs monthly x 12). Distinct from
  Value kept. Rendered green (savings). Never reuse this number as the value-stack %.
- **Ship It Guarantee** — the Elite + Enterprise risk reversal: we work with you until
  the server is live and running; if it is not there yet we keep going at no extra cost.
  Work-until-live. NO CASH REFUNDS anywhere.
- **Unstuck Promise** — the Builder (self-serve) risk reversal: get stuck, get unstuck
  via the library + operator community until the server runs. Non-cash, open-ended (no
  time-bound, no free-month — Builder is self-serve, so no completion is promised on the
  Owner's behalf). Honors all-sales-final / no cash refunds.
- **Founding price lock** — lock today's rate and it stays your rate for as long as you
  keep the plan. No deadline, no fake cohort.

## Copy rules (house)

- No income / earnings / ROI / guaranteed-player-count claims. Ever (FTC + unprovable).
- No em dashes, no emoji in user-facing copy. Plain ASCII punctuation.
- Voice: Ogilvy show-don't-tell (facts, not adjectives) + plain-spoken ("we do this, we
  do that") + scan-not-read (short, scannable lines).

