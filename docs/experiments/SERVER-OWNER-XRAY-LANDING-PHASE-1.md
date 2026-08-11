# Server Owner X-Ray landing experiment

Status: Phase 1A protected prototype only

Owner approval required before Phase 1B

Last updated: 2026-08-11

## Decision under test

Can one focused Server Owner landing page make the existing diagnostic entry
offer clearer and more credible without changing its commercial terms?

- Audience: FiveM server owners with a live server or active build.
- Problem: "I do not know what to build, fix, or prioritize next."
- Mechanism: diagnosis followed by a prioritized written plan.
- Offer: the current Server X-Ray.
- Primary CTA: "Get my Server X-Ray."
- Artifact: a clearly labelled fictional sample X-Ray report.

Phase 1 tests positioning, information hierarchy, visual trust, artifact
credibility, CTA clarity, and the diagnostic entry mechanism. It does not test
new pricing, memberships, AI, implementation packages, or a homepage rewrite.

## Phase 1A: protected prototype

The prototype lives at `/admin/north-star/server-owners` and inherits the
existing server-side admin authorization. It has no form, public checkout,
payment product, production mutation, attribution write, or conversion event.
Its sample report contains invented data only.

Review the prototype in light and dark modes at 1440, 768, 390, and 320 CSS
pixels. Validate the tab interaction with pointer and keyboard, all FAQ
disclosures, visible focus, native scrolling, 200% zoom, reduced motion, and
the current supported locale prefixes. English is the experiment source copy;
translation rollout remains an owner decision for Phase 1B.

## Phase 1B: smallest safe public-test mechanism

After explicit approval, add one dedicated noindex route such as
`/server-owner-xray-test` inside the existing marketing route group. This is
simpler and easier to remove than a site-wide feature-flag system.

The route should:

1. Be allowlisted as a reachable public page, but omitted from the shared
   navigation, localized sitemap registry, and all cross-links.
2. Export `noindex, nofollow` metadata and remain covered by automated route
   checks.
3. Resolve the live Server X-Ray price, currency, capacity, delivery term, and
   guarantee through the same production seams as `/server-xray`.
4. Send the CTA to the current `/store/server-audit` path and preserve the
   current checkout and fulfillment flow.
5. Accept deliberate campaign and outreach traffic with documented UTM values.
6. Keep a stable experiment id and variant for the full test window.

Use these fixed values for the first approved test window:

- `experiment_id`: `server_owner_xray_phase_1b_2026`
- `variant`: `diagnosis_plan_v1`

Do not reuse either value for later copy, offer, audience, or layout variants.

Do not silently replace the homepage. Do not add the route to public navigation
or search indexing. Do not rely on an obscure URL for security; it is a public
experiment containing no private data. Do not build a general flag platform
for one route.

## Acquisition and denominators

Every traffic source must have a written denominator before interpretation:

| Field | Required record |
|---|---|
| Source | Discord, Tebex email, direct outreach, or another named source |
| Reach | Delivered messages, channel-visible members, or reported impressions |
| Link | One tagged URL per source and campaign |
| Window | Start and end date in UTC |
| Audience rule | Why recipients are believed to be Server Owners |
| Exclusions | Staff, test accounts, bots, and repeat QA sessions |

Do not combine undocumented direct traffic with qualified campaign reach.

## Funnel event contract

Product events and operational events belong to one experiment report but may
come from different systems. Event properties use snake case and never include
raw server credentials, resource lists, customer messages, payment details, or
other sensitive inputs.

### Required identity and join contract

- Every browser event below carries `experiment_id`, `variant`, and a random
  first-party `experiment_session_id`. The session id is created only after the
  applicable consent and expires with the experiment attribution window.
- The checkout attribution handoff preserves those three fields server-side.
  They must not depend on a success-page event or query string surviving the
  payment flow.
- A completed purchase creates a random internal `experiment_case_id`. Store it
  with the purchase attribution row and copy it to the X-Ray service ticket.
- Operational rows use `experiment_case_id` to join qualification, scope-ready,
  delivery, cost, feedback, and next-step outcomes. Do not send this case id to
  browser analytics or third-party marketing tools.
- The experiment report joins browser behavior to purchase through the stored
  attribution row, then purchase to fulfillment through `experiment_case_id`.
  Customer email, payment ids, ticket text, and server credentials stay out of
  the experiment dataset.

### 1. Qualified landing-page visit

`server_owner_landing_qualified_view`

- Fire once per consented browser session only when the visit carries an
  approved campaign/source combination or belongs to a documented moderated
  session.
- Properties: `experiment_id`, `variant`, `experiment_session_id`, `route`, `utm_source`,
  `utm_medium`, `utm_campaign`, `device_class`, `locale`, and, where privacy
  rules permit, `visitor_state` as `new` or `returning`.
- "Qualified" describes the controlled acquisition rule, not an inferred buyer
  quality score.

### 2. Audience and problem recognition

`server_owner_problem_confirmed`

- Record from the moderated-session worksheet or an explicit, optional
  comprehension response. Never infer recognition from time on page.
- Properties: `experiment_id`, `variant`, `experiment_session_id`,
  `session_type`, `recognized_audience`, `recognized_problem`,
  `first_expected_next_step`, and `verbatim_note_id` referencing a restricted
  research record rather than sending verbatim text to product analytics.

### 3. Artifact viewed

`server_owner_artifact_viewed`

- Fire once when at least 50% of the sample report is visible continuously for
  two seconds.
- Properties: `experiment_id`, `variant`, `experiment_session_id`,
  `artifact_id`, `artifact_version`, `device_class`, and `locale`.

### 4. Artifact meaningfully engaged

`server_owner_artifact_engaged`

- Fire on the first non-default report tab selected by pointer or keyboard.
- Properties: `experiment_id`, `variant`, `experiment_session_id`,
  `artifact_id`, `from_tab`, `to_tab`, and `input_method` when it
  can be determined without fingerprinting.
- Do not count animation, passive dwell time, or decorative hover as engagement.

### 5. Primary CTA click

`server_owner_xray_cta_clicked`

- Fire immediately before navigation to the live product path.
- Properties: `experiment_id`, `variant`, `experiment_session_id`,
  `placement` (`hero` or `final`), `price_minor`, `currency`,
  `remaining_capacity`, `utm_source`, `utm_campaign`, and `locale`.
- Reuse the current X-Ray event vocabulary where practical, but keep the
  experiment id so controlled traffic can be isolated from `/server-xray`.

### 6. Checkout started

`begin_checkout`

- Keep the existing checkout event and attach `experiment_id`, `variant`,
  `experiment_session_id`, `product_slug`, `source_route`, `price_minor`, and
  `currency` through the approved attribution handoff.
- The event must correspond to the current `server-audit` product intent.

### 7. Checkout completed

`purchase`

- Keep the existing purchase event and server-side payment record as the money
  source of truth.
- Join through the existing purchase/attribution seam, not a browser-only
  success-page count.
- Persist `experiment_id`, `variant`, and `experiment_session_id` on the
  attribution row and create the server-only `experiment_case_id` used by the
  fulfillment report.

### 8. Customer qualified

`xray_customer_qualified`

- Operational event or report row recorded after intake review.
- Required fields: `experiment_id`, `variant`, `experiment_case_id`, active/live project, access available, resource list
  available, stated problem, expected help (`education`, `advice`,
  `implementation`, or `all_three`), and qualification result.

### 9. Delivered on time

`xray_delivered_on_time`

- Derived from the documented scope-ready timestamp and delivery timestamp.
- Required fields: `experiment_id`, `variant`, `experiment_case_id`, `sla_days`, `scope_ready_at`, `delivered_at`, labor hours,
  estimated fulfillment cost, and whether rework was required.
- Payment time is not the scope-ready time when required access is still missing.

### 10. Recommended next step accepted or declined

`xray_next_step_decided`

- Operational event recorded after the recommendation is discussed.
- Properties: `experiment_id`, `variant`, `experiment_case_id`, next-step category, accepted/declined/pending, stated interest in
  education/advice/implementation, and a bounded objection code.

### 11. Objection or abandonment reason

`xray_abandonment_reason_recorded`

- Optional, obtained through a permissioned follow-up, support conversation, or
  moderated session. Never block checkout to force an answer.
- Use bounded codes: price, timing, trust, access requirements, unclear output,
  wants implementation, wrong project stage, payment failure, or other.
- Store `experiment_id`, `variant`, and `experiment_case_id` with the bounded
  code in the internal operational report.

## Required report

Report counts and denominators by source, device, and locale:

1. Qualified visits.
2. Confirmed audience/problem recognition.
3. Artifact view and engagement.
4. CTA clicks.
5. Checkout starts and purchases.
6. Customer qualification.
7. Delivery time, labor, cost, and rework.
8. Questions asked before buying.
9. Expected help type: education, advice, implementation, or all three.
10. Recommended next step and upsell interest.
11. Objections, abandonment reasons, and conflicts with the proposed architecture.

Show raw denominators alongside rates. Do not optimize for time on page,
animation engagement, generic scroll depth, or superficial clicks.

## Evidence gate

Wider rollout requires all of the following:

- five representative Server Owner sessions with recorded comprehension and
  artifact feedback;
- documented qualified traffic with reach by source;
- at least three X-Ray sales;
- at least one correctly scoped, on-time delivery;
- recorded objections, customer feedback, fulfillment time/cost, and next-step
  interest.

Meeting the gate triggers an owner review. It does not activate the homepage,
pricing redesign, or another audience route automatically.

## Representative-session script

Ask one participant at a time to use the page without coaching:

1. After five seconds, who is this page for?
2. What problem does FiveMCoach solve here?
3. What do you think you receive?
4. Inspect the sample report. Which part feels real, and which part feels vague?
5. What happens after pressing the main CTA?
6. What is included, and what is excluded?
7. What would stop you from buying today?

Record comprehension before asking opinion. Do not explain the intended answer
until the participant has committed to an interpretation.

## Remaining decisions before Phase 1B

- Final public test route name.
- Approved acquisition source and documented reach.
- Whether the first controlled window is English-only or includes translated
  variants reviewed by a native speaker.
- Final sample artifact wording after five representative reviews.
- Qualification owner and where operational events are recorded.
- How checkout attribution carries the experiment id through Stripe and the
  purchase record without overwriting first-touch attribution.
- Test window length and the date on which a zero-sale result returns to the
  owner.

