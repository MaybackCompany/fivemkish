# FiveMCoach SEO/GEO production correction plan

## Goal

Make the repository enforce the approved English clean-launch graph across every
search surface, remove legacy commercial and content ambiguity, and leave a
verified cutover package. This plan does not deploy, mutate production data, or
claim confirmed indexation without Google Search Console or Bing Webmaster
Tools evidence.

## Binding specification

- `SPEC.md` is authoritative for product, offers, design, routes, content, and
  verification.
- Public offer names are Membership, VIP, and Enterprise. Builder and Elite may
  survive only as private compatibility aliases.
- English is the only indexable marketing locale until reviewed parity exists.
- One URL owns one primary intent. Retired URLs redirect directly to a
  legitimate equivalent or return 410.
- Every indexable guide must satisfy the content contract in `SPEC.md`.
- Claims require an evidence record. Tests must cover canonical data or rendered
  public output, not only selected source literals.
- AI discovery files are descriptive outputs, not ranking shortcuts.
- Preserve all pre-existing dirty-worktree changes. No reset, commit, push,
  deployment, external message, live payment, or production mutation.

## Baseline evidence — 2026-08-19

- Production sitemap: 232 URLs from the legacy graph.
- Local minimum approved graph: 49 URLs (25 public registry records, 16 public
  School lessons, and 8 launch-ready static posts), plus any dynamic content
  that independently passes the same launch-quality gate.
- Confirmed indexed URLs are unknown without GSC/Bing exports. Public search
  observations are samples, not an index census.
- Production serves legacy `/pricing`, `/learn`, `/resources`, comparison,
  Store, Classroom, and old commercial article surfaces.
- New `/product`, `/solutions`, `/plans`, plan-detail, Tebex-seller, and
  existing-server routes are absent or return 404 to tested AI/search user
  agents on production.
- The Blog hub exposes all 52 static posts while only 8 pass the launch policy.
  DB and Opinly posts can also bypass that quality allowlist.
- One static case-study route is simultaneously published and declared 410.
- Live `llms.txt` still describes Builder/Elite and legacy claims; local AI
  discovery outputs are newer but not deployed.

## Global verification rules

- Write or update a focused failing test before each behavioral fix.
- Run focused Vitest and ESLint after each task.
- Record files, commands, actual results, caveats, and the next task in
  `STATUS.md`.
- Do not close production-only checks using localhost evidence.
- Final gate: `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm check:links`,
  `pnpm qa:blog`, `pnpm seo:audit`, `pnpm seo:crawl`,
  `pnpm audit:billing:strict`, and one `pnpm build`.

## Task 1 — Durable correction baseline

Prepend the approved correction program to `RESEARCH.md`, `SPEC.md`, `TODO.md`,
and `STATUS.md` without deleting historical material. Record the distinction
between confirmed indexed, publicly observed, technically indexable, excluded,
and pending retirement. Add the target audiences, seven query clusters,
canonical commercial owners, statistics-page publishing gate, and environment
limitations.

Acceptance:

- The four documents agree on the 232-live versus 49-minimum-local baseline.
- Previously completed SEO tasks contradicted by the audit are explicitly
  reopened rather than silently left complete.
- No historical evidence is overwritten.

## Task 2 — One content indexability gate

Make the launch-quality decision authoritative for static, database, and
Opinly articles across the Blog hub, article metadata/robots, sitemap, RSS, and
ordinary HTML links. Assign a deterministic non-index disposition to content
that does not pass. Resolve the published-versus-410 case-study contradiction
and its inbound links.

Acceptance:

- Only launch-approved posts are indexable and listed from public discovery
  surfaces.
- DB/Opinly content cannot enter sitemap or indexable output without the same
  explicit quality contract.
- The case-study URL is either retained with evidence or consistently gone;
  no internal link targets a 410.
- Tests prove robots, hub, sitemap, RSS, and dynamic-source parity.

## Task 3 — Canonical route disposition and single-hop migration

Consolidate route dispositions so index, noindex, private, redirect, and gone
states cannot contradict each other. Resolve localized legacy URLs directly to
their final canonical target. Correct the public checklist destination and
retire or consolidate legacy commercial surfaces, including old pricing,
features, memberships, and who-it-is-for intent.

Acceptance:

- Every known public route has one disposition.
- `/en/<legacy>` routes resolve in one redirect hop to the final target.
- No public intent redirects into a private/noindex destination.
- No redirect, 410, private, or incomplete-locale URL appears in sitemap/RSS.

## Task 4 — Claims and commercial-output gate

Make Membership/VIP/Enterprise and the canonical offer registry control public
labels. Replace source-file literal scanning with checks against canonical
claim data and rendered public output. Remove or explicitly attribute every
unsupported legacy number, guarantee, award, turnaround, review, and identity
claim.

Acceptance:

- Public output contains no unintended Builder/Elite language.
- Quantified claims require an approved evidence ID and visible attribution.
- Imported values cannot bypass the claim tests.
- AI discovery outputs use the same current commercial truth.

## Task 5 — Search and AI surface parity

Align crawler recognition, `robots.txt`, sitemap, RSS, canonicals, metadata,
schema, IndexNow safeguards, and AI discovery outputs. Share bot definitions
where feasible, block private roots and descendants, prevent transient dynamic
source failure from looking like mass URL removal, and remove schema that is
not backed by visible content.

Acceptance:

- Search and AI user-agent policies agree and have parity tests.
- Private exact roots and descendants are excluded.
- Dynamic sitemap failure fails safely and cannot trigger false IndexNow
  removals.
- `speakable` and other schema selectors exist in visible rendered content or
  are removed.
- Generated `llms.txt` and AI JSON contain current routes, names, and claims.

## Task 6 — Intent ownership and internal authority

Apply the seven pillar owners already defined in
`src/lib/content-launch-policy.ts`. Resolve duplicate query ownership, ensure
each retained page has audience, cluster, intent, parent, author/reviewer,
evidence, next learning step, and one appropriate commercial step. Keep the
server-hardware intent withheld until measured evidence exists.

Acceptance:

- No two indexable pages own the same declared primary query.
- Every retained spoke links to its pillar, two siblings, a learning step, and
  a suitable commercial page; every pillar links to retained spokes.
- Branded pricing/features content resolves to `/plans`, `/product`, or
  `/solutions`, not competing articles.
- Content-quality and link-contract tests pass.

## Task 7 — Evidence-gated statistics asset contract

Add the maintainable research and publishing contract for the evergreen
candidate `/blog/fivem-server-statistics`. Target FiveM server statistics,
player count, online server count, trends, and framework adoption, but do not
publish or index the route until an authorized dataset passes privacy,
methodology, sample, period, definition, deduplication, and reproducibility
checks.

Acceptance:

- The evergreen URL never contains a year; title/H1 may contain the current
  year only when data is current.
- Sources and derived values have an adjacent methodology and update date.
- The route remains absent/noindex until the data gate passes.
- `/for/server-owners` is the primary contextual money page and
  `/plans/membership` the secondary commercial step.

## Task 8 — Measurement and cutover runbook

Update the launch baseline and runbook for GSC, Bing Webmaster Tools AI
Performance, verified bot logs, AI referrals, analytics events, sitemap
submission, IndexNow, 0/7/28-day reviews, security/CWV checks, rollback, and
legacy monitoring. Preserve the difference between citations, rankings,
indexation, traffic, and conversions.

Acceptance:

- The runbook names the exact evidence needed to close every external gate.
- No unobserved production action is marked complete.
- A dated URL-inspection template captures Google/Bing status, chosen
  canonical, last crawl, exclusion reason, citations, and conversions.

## Task 9 — Repository and browser verification

Run focused suites throughout, then the complete repository gate once. Run a
local production build and crawl representative public, retired, private,
checkout, article, School, and commercial routes. Verify desktop/mobile,
light/dark, keyboard, reduced motion, rendered text, metadata, canonical,
robots, JSON-LD, redirects, and 410 behavior.

Acceptance:

- All required commands pass, or every pre-existing/environment-only failure
  is isolated with reproducible evidence.
- The local crawl matches the approved graph and contains no forbidden URL.
- Browser checks produce no blocking console, hydration, overflow,
  accessibility, or destination errors.

## Task 10 — Independent review and readiness verdict

Run independent spec and code-quality review over the complete correction
diff. Resolve all Critical/Important findings, repeat affected verification,
and update `STATUS.md` with the repository-readiness decision, remaining
external gates, rollback notes, and production cutover sequence.

Acceptance:

- Independent review returns accept or all residual findings have explicit,
  visible rulings.
- Repository readiness is not represented as production deployment.
- The handoff identifies GSC/Bing, production credentials, data authorization,
  deployment, and live smoke tests that remain external.
