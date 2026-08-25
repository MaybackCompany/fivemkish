# FiveMCoach landing conversion and copy audit

Status: **historical and superseded**. This file records the 2026-08-19
conversion pass, not current claim approval. The active contracts at the top
of `SPEC.md`, `RESEARCH.md`, `TODO.md`, and `STATUS.md` override every conflict.
In particular, Quasar relationship/metric claims remain withheld and AI/CLI is
preview-only. Its testimonial-withholding decision was superseded on 2026-08-20
when the owner approved restoration of the exact 13-record set documented in
`docs/evidence/2026-08-20-owner-approved-testimonials.md`.

## Conversion diagnosis

1. **P0 — The hero sends cold traffic to pricing before helping visitors diagnose fit.** The primary action is `See Plans` even though the existing six-question `/checkup` provides a lower-friction, personalized next step.
2. **P0 — The strongest approved proof is not adjacent to the hero.** The current post-hero logo cloud identifies tools, but it does not establish why the FiveMCoach team is credible. The approved Quasar Store record belongs near the first promise with explicit attribution.
3. **P0 — Real customer proof is absent from the rendered composition.** `ProofAuthority` and the verified testimonial data exist, but `LandingV3` currently renders only the generic `CommunityAuthority` argument.
4. **P0 — AI + CLI is presented as an equal live path even though the repository has no live AI product endpoint, CLI distribution, allowance ledger, or usage enforcement.** The unsupported `Largest FiveM GPT · 200k+ users` line must be removed. AI + CLI may remain only as a clearly labelled preview.
5. **P0 — Personas and levels of service are conflated.** Server Owner and Developer answer “who am I?”, while Membership, VIP, and Enterprise answer “how much help do I want?”. The page must explain both before asking for a plan decision.
6. **P1 — The operating mechanism is implicit.** The page has paths, cards, videos, and support descriptions, but it does not name the repeatable FiveMCoach method: Diagnose, Prioritize, Build, Escalate, Ship.
7. **P1 — Capabilities and ecosystem repeat the same idea at high visual cost.** They should form one narrative stage: problems FiveMCoach helps solve, supported by the tools and contexts members actually use.
8. **P1 — Pricing leads with feature inventory instead of buyer responsibility.** Each tier must state what the buyer keeps owning and what FiveMCoach takes responsibility for, with a route back to `/checkup` for uncertain visitors.
9. **P1 — Trust information is fragmented.** The relationship with Quasar Store, billing boundaries, implementation limits, AI limitations, and no-guarantee position need one concise pre-FAQ layer.
10. **P1 — The final CTA repeats a generic purchase request.** It should resolve the page’s central promise with `Run the Free Server Checkup`, while keeping `See Plans` for high-intent visitors.

## Section map

| Current surface | Decision | Conversion role |
| --- | --- | --- |
| Header-4 | KEEP | Four top-level choices with live dropdown destinations. |
| Hero | REWRITE | Outcome, mechanism, audience, credibility, diagnostic CTA. |
| Ecosystem logo cloud | KEEP | Familiarity signal, not proof or partnership. |
| Problem contrast | REWRITE | Cost of wrong context and repeated trial and error. |
| Expandable feature paths | KEEP + REWRITE | Server Owner and Developer outcomes; AI + CLI labelled preview. |
| Capability bento | MERGE | One “what we help solve” stage with ecosystem context. |
| Product tour | MOVE | After customer proof, with Quasar relationship made explicit. |
| Community authority | MERGE | Use its strongest direction/context/access argument inside method/trust. |
| Ecosystem network | MERGE | Keep its visual as supporting context within the capabilities stage. |
| Pricing | REWRITE | Buyer fit, responsibility boundaries, and checkup fallback. |
| FAQ | REWRITE | Direct objection handling and `/contact` destination. |
| Final CTA | REWRITE | Free diagnostic first, pricing second. |
| Existing `ProofAuthority` | REPLACE | Exact Tailark `testimonials-5` structure with a non-quote evidence-policy state until a story has resolvable proof. |
| Trust layer | ADD | Operator, proof attribution, billing/support boundaries, no guarantees. |
| `/customer-stories` | ADD | Only database testimonials whose stored record is approved and includes display consent. |

## Approved homepage order

1. Header
2. Hero
3. Immediate proof
4. Cost of the status quo
5. Levels of help
6. FiveMCoach method
7. Customer paths
8. Proof / customer stories
9. Product tour
10. Capabilities + ecosystem
11. Pricing
12. Trust
13. FAQ
14. Final CTA
15. Footer

## Final English copy matrix

### 1. Header

- Top level: `Product`, `Solutions`, `Plans`, `Blog`.
- Keep: locale, theme, authentication-aware account action, and `Get Started`.
- Product/footer destinations include School, Support, Affiliates, Contact, Customer Stories, and FiveMCoach AI preview where relevant.

### 2. Hero

- Eyebrow: `For FiveM server owners and developers`
- H1: `Know what to do next in FiveM. Then build it properly.`
- Body: `FiveMCoach helps you diagnose the next priority, follow a practical path, and bring in the right level of support when your real project stops matching the tutorial.`
- Primary CTA: `Find My Plan` → `/checkup`
- Secondary CTA: `Explore the Product` → `#tour`
- Microcopy: `Free checkup. No account required.`

### 3. Immediate proof

- Lead: `One membership, two learning paths`
- Proof: `2 paths` and `3 support levels`
- Context: static customer proof remains withheld until exact wording,
  provenance, and display consent resolve to an immutable evidence artifact.

### 4. Cost of the status quo

- Eyebrow: `The cost of uncertainty`
- H2: `The expensive part is not finding information. It is acting on the wrong information.`
- Body: `A tutorial can be correct and still be wrong for your framework, dependencies, launch stage, or existing stack.`
- Without FiveMCoach: conflicting tutorials, outdated Discord answers, framework mismatches, buying scripts before planning, repeated rebuilds.
- With FiveMCoach: diagnose the actual blocker, prioritize the next move, use relevant resources, and escalate when context matters.
- Closing: `The problem is not another answer. It is knowing which answer applies to your build.`
- CTA: `Find My Next Step` → `/checkup`

### 5. Levels of help

- Eyebrow: `Three levels of support`
- H2: `Choose how much of the work you want to keep owning.`
- Body: `Start with the system, add private guidance, or qualify for scoped implementation.`
- Membership: `I build it myself.` / `Use the paths, School, practical resources, community, and standard support to keep ownership of the work.`
- VIP: `I build it with FiveMCoach.` / `Keep ownership while adding private onboarding, recurring calls, structured reviews, and project context.`
- Enterprise: `FiveMCoach builds it for me.` / `Qualify a defined project for hands-on implementation with agreed scope, deliverables, access, timeline, and price.`
- CTA: `Compare Levels of Help` → `#pricing`

### 6. FiveMCoach method

- Eyebrow: `How FiveMCoach works`
- H2: `Make the next correct decision, then keep moving.`
- Body: `FiveMCoach organizes the work around a repeatable operating path instead of another disconnected library.`
- Diagnose: `Identify the real blocker, stage, stack, and constraints.`
- Prioritize: `Choose the next action that removes the most uncertainty.`
- Build: `Use the relevant lesson, checklist, playbook, or project guidance.`
- Escalate: `Bring in community context, private review, or scoped implementation when needed.`
- Ship: `Validate the work, document the decision, and move to the next milestone.`
- CTA: `Run the Free Checkup` → `/checkup`

### 7. Customer paths

- Section label: `Choose the path that matches what you are building.`
- Server Owners: retain the approved outcome-led copy and `/for/server-owners` destination.
- Developers & Creators: retain the approved outcome-led copy and `/for/developers` destination.
- FiveMCoach AI + CLI: label `Preview`; copy: `A FiveM-specific workflow we are developing to bring project-aware guidance into the platform and terminal. It is not yet a live plan benefit.`
- Remove: `Largest FiveM GPT · 200k+ users`.

### 8. Proof / customer stories

- Eyebrow: `Customer stories`
- H2: `Clear direction changes what builders believe they can finish.`
- Body: `Customer stories appear only after their exact wording and display consent are retained.`
- Featured stories: none until an immutable source/wording artifact and display-consent record resolve.
- Link: `See All Customer Stories` → `/customer-stories`

### 9. Product tour

- Eyebrow: `Two-minute product tour`
- H2: `See how FiveMCoach turns an unclear project into a practical next step.`
- Body: `Follow the journey from diagnosis and path selection to relevant resources, support, and a clear escalation point.`
- Quasar context: `The technical showcases below come from Quasar Store, operated by the same team. They demonstrate the team’s FiveM product experience, not third-party endorsements.`
- CTA: existing video interaction.

### 10. Capabilities + ecosystem

- Eyebrow: `What we help you solve`
- H2: `One system for the decisions around a real FiveM build.`
- Body: `Plan the server, build and debug resources, prepare Tebex, organize the community, improve positioning, and understand where AI can support the workflow.`
- Keep six existing outcomes and ecosystem context.
- Disclaimer: third-party marks identify commonly used tools and do not imply endorsement, integration, or partnership.
- CTA: `Find the Right Level of Help` → `/checkup`

### 11. Pricing

- Eyebrow: `Membership, guidance, or implementation`
- H2: `Choose what you want to keep owning.`
- Body: `Use Membership to build with the system, VIP to add recurring private guidance, or Enterprise when you want the team to implement an agreed scope.`
- Membership fit: `You have the time to build. You need the right order, resources, and standard support.`
- VIP fit: `You are actively building and want someone reviewing important decisions with your project context.`
- Enterprise fit: `You want to hand over a qualified scope and receive the agreed implementation.`
- Checkup fallback: `Not sure? Find your plan in six questions.` → `/checkup`
- Do not count AI/CLI as a live paid benefit until the product and allowance enforcement exist.

### 12. Trust

- Eyebrow: `Clear before you buy`
- H2: `Know who you are working with, what is included, and where the boundary is.`
- Operator: `FiveMCoach is the consulting, education and implementation division operated by the same team behind Quasar Store.`
- Billing: `Prices, billing periods, cancellation terms, and refund boundaries are shown before payment.`
- Support: `Membership includes standard support. VIP adds recurring private guidance. Neither includes unlimited development.`
- Implementation: `Enterprise work starts only after qualification and a written scope.`
- AI: `AI + CLI remains a preview until its live availability, limits, and validation workflow are published.`
- Outcomes: `We do not promise players, revenue, rankings, sales, or instant results.`
- Links: Terms, Privacy, Refund Policy, Contact.

### 13. FAQ

- Eyebrow: `Straight answers before you join`
- H2: `Know exactly what you are buying.`
- Body: `Clear access, clear limits, and no promise of revenue, players, rankings, or sales.`
- Retain the eight current commercial questions, rewritten in direct language.
- AI answer must state preview status.
- Contact CTA: `Still have a question? Contact us` → `/contact`.

### 14. Final CTA

- Eyebrow: `Your next step`
- H2: `Not sure which level fits? Start with the checkup.`
- Body: `Answer six questions about your project and get a practical starting point before you choose a plan.`
- Primary CTA: `Run the Free Server Checkup` → `/checkup`
- Secondary CTA: `See Plans` → `#pricing`
- Microcopy: `No account required. Your basic result appears immediately.`

### 15. Footer

- Keep the exact approved public footer composition, live destinations, locale control, social links, legal links, and payment/security context.
- Add `Customer Stories` and `Trust` only when their routes are live.

## Claim audit

| Claim | Decision | Evidence / wording rule |
| --- | --- | --- |
| `60,000+ scripts sold` | WITHHOLD | No immutable evidence record in the active claim ledger. |
| `6× Tebex Legends` | WITHHOLD | No immutable evidence record in the active claim ledger. |
| FiveMCoach is the consulting, education and implementation division of the same team | WITHHOLD | A redirect or prior assertion does not prove same-entity provenance. |
| ReemExtreme transformation and avatar | WITHHOLD | No retained immutable artifact currently resolves both the exact approved wording and display consent. |
| Existing static member testimonials | WITHHOLD | The legacy root URL and local avatars do not prove exact wording or display consent; constructed evidence IDs are prohibited. |
| `Largest FiveM GPT · 200k+ users` | REMOVE | No traceable evidence in the repository. |
| FiveMCoach AI/CLI as a live plan benefit | REMOVE / PREVIEW | No live endpoint, CLI distribution, usage ledger, or allowance enforcement exists. |
| `30,000+ community members` | HOLD | Not included in the owner’s current proof approval. |
| Revenue, player, ranking, sales, or timeline guarantees | PROHIBITED | No supported guarantee exists. |
| Third-party logo relationship | DISCLOSE | Identification only unless a separately verified relationship exists. |

## High-confidence implementation boundary

Implement now:

- Landing copy, CTA destinations, evidence-safe proof state, section order,
  trust layer, AI preview correction, testimonial withholding, and
  `/customer-stories` evidence policy.
- Existing analytics events updated only where destinations change.
- Exact Tailark `testimonials-5` composition with a truthful non-quote evidence-policy state, three tabs, automatic rotation, pause on interaction, and a static reduced-motion state.
- Focused route, accessibility, type, lint, and browser checks.

Defer until separately verified:

- Publishing AI/CLI as a paid feature.
- New quantitative claims.
- Production email sends, Cal/Stripe live proof, or external deployment.
- Additional lead magnets beyond the existing `/checkup`, `/mistakes`, and contextual blog resources.
