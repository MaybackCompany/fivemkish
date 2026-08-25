# FiveMCoach brand, email, and analytics inventory

Status: Phase 0 baseline, 2026-08-15

## Approved incoming assets

| Asset | Intended role | SHA-256 |
| --- | --- | --- |
| `Logo_horizontal-03.svg` | Light-mode horizontal wordmark | `5e3c767497c9b77591561a99acff4225459c751e13b46bbf7343771f83c9c902` |
| `Logo_horizontal-02.svg` | Dark-mode horizontal wordmark | `d340787fffdae7f93ee0be6b769103703441652af14ace5d031b2a5f04faf95a` |
| `logo_squared-01.png` | Compact light surface | `53742c9ce454d5413b0772cc74f99747bb7d3bb673c065b1288dbb9e5f82e8d8` |
| `logo_squared-03.png` | Compact dark surface | `a119a90095be361aac44131e3d0f23cc1a522a14d4e068220240e2c726ae1e9c` |
| `logo_squared-06.svg` | Square/stacked vector composition | `e8e329c3c8a7bfb55ead6f247091da7e328165cdce0383612f83d9f4e629e1d5` |
| `logo_squared-07.png` | Alternate stacked blue mark | `9274c542fc1d29e02c2d7a948c59937c750a832c3c83363055784fbc68662dc1` |
| `fivemArtboard-2-copy-2_1.png` | Dark astronaut artwork, 453×453 | `36ad562148b92ef04a2d1f3d2370db357509f3b5af250204dd2312a2b8fc5c6b` |
| `fivemArtboard-2-copy.png` | Blue cloud artwork, 453×453 | `09d1c8268d8275dac2c56c252f62932442de245a1d461ebac92ea385f43835de` |

SVG assets are preferred for primary wordmarks. PNG assets must retain intrinsic aspect ratio and must not be upscaled as full-bleed backgrounds without a quality check.

## Current brand consumers to migrate

Observed current assets include `public/logos/logoazul.webp`, `logo-navbar.png`, `logonaranja.png`, `quasar-academy-footer.*`, `blog-logo.webp`, `public/og-image.jpg`, and `public/og/default-card.jpg`.

High-priority code consumers:

- Landing V3 navbar, footer, ecosystem center, and shared site footer
- Shared `Navbar`, `LandingNav`, `HomeV3Nav`, `Logo`, loading/global-error/404 components
- Auth, onboarding, checkout summary, store product fallback, and account surfaces
- Manifest, favicon/app icons, Open Graph generation, Organization/Person/Product JSON-LD, and tests
- Email wrappers and golden fixtures
- Blog and admin branding

Migration must distinguish visual-logo replacement from entity-name changes. The verified sending domain `hello@quasaruniversity.com` is an infrastructure constraint and must not be changed until a replacement sender domain is verified.

## Email system inventory

### Delivery architecture

- Provider: Resend through `src/lib/email.ts` and `src/lib/email/sender.ts`.
- Safety behavior: sends are skipped when a real `RESEND_API_KEY` is absent.
- Current sender: `FiveM Coach <hello@quasaruniversity.com>`.
- Canonical campaign registry: `src/lib/email/campaigns.ts`.
- Trigger entry points: cron routes, auth routes, billing/Stripe flows, events, service delivery, lead funnels, and activity triggers.
- Golden rendering fixture: `src/lib/__fixtures__/email-golden.json`.

### Campaign families observed

- Account/transactional: welcome, verification, password reset, payment failed, receipt, purchase confirmation, membership welcome.
- Notifications: likes, comments, event reminders.
- Activation: day 0/1/4/6, activation completion, first lesson, first/fifth milestone, first post, framework completion.
- Retention: inactivity 7/14/21/30/60, paused/stalled/concierge re-engagement, post-cancel.
- Winback: 14/30/60/90 days.
- Conversion: annual conversion, tier upgrade, upgrade prompts, server-audit tripwire.
- Dunning: day 0/3/7.
- Proof/referral: testimonial requests and referral unlocked.
- Lead magnets: checkup, mistakes, server-cost, intake roadmap, and nurture schedule.
- Service delivery and affiliate payout communication.

### Blocking audit findings

1. **Offer taxonomy drift:** campaign copy and URLs still use `Builder`, `Elite`, old dollar prices, and `tier=elite`, while the approved public architecture uses Membership, VIP, and Enterprise.
2. **Retired destinations:** templates link to `/about`, `/pricing`, old checkout tier parameters, and other URLs scheduled for redirect. These must be migrated intentionally before route deletion.
3. **Brand drift:** email headers and subjects repeatedly say “FiveM Coach by Quasar” and use legacy blue/amber visual systems instead of the approved FiveMCoach wordmarks and `design.md` tokens.
4. **Unsubscribe inconsistency (resolved in repository):** account messages retain `/api/user/unsubscribe`; lead/mistakes/server-cost marketing now uses tokenized `/api/leads/unsubscribe` confirmation and persistent lead suppression. A verified physical postal address is still an operations input and was not invented.
5. **Unverified quantitative claims:** existing campaign copy includes claims such as top-percent/member-retention and reply-time statistics. Every such claim needs traceable evidence or removal.
6. **Sender-domain mismatch:** the visible brand is FiveMCoach while the verified sender domain remains `quasaruniversity.com`. Preserve delivery until a verified FiveMCoach sender is explicitly configured; improve display name and reply context without breaking deliverability.

No live send, schedule, or ESP mutation is authorized. Repository-only rendering, link, logic, and fixture changes are in scope.

### Repository implementation checkpoint — 2026-08-15

- Resolved in code: approved FiveMCoach wordmarks and display name, cyan/stone email tokens, mobile spacing/CTA behavior, supported dark-mode overrides, useful logo alt text, retained destination URLs, and explicit `transactional | lifecycle | marketing` campaign classification.
- Preserved: all registry IDs, golden case IDs, dedup keys, account opt-out checks, tokenized account unsubscribe links, Resend skip behavior, and the verified `quasaruniversity.com` sender domain.
- Lead emails are marketing. Registry winback and upgrade messages are marketing; account notices, receipts, dunning, purchase confirmations, and service delivery are transactional; onboarding/progress/re-engagement messages are lifecycle unless explicitly overridden.
- No cold/outbound email implementation was found in the scoped repository paths.
- Lead suppression remediation: `Lead` now has a unique unsubscribe token and `unsubscribedAt`; the additive migration backfills tokens, the confirmation route avoids scanner-triggered mutation on `GET`, nurture selection and per-send checks exclude suppressed leads, and focused/full tests pass. The migration must be applied in the target environment before release. A verified physical postal address was not present and was not invented.

## Analytics and funnel continuity

### Core implementation

- PostHog is initialized lazily through `src/lib/analytics.ts`.
- Opinly receives a controlled subset of standard conversion events.
- North Star preview traffic is explicitly excluded.
- Referral and UTM first-touch cookies are handled in `src/proxy.ts` and must survive URL consolidation.

### Landing V3 events to preserve or deliberately alias

- Hero, problem, capability, proof, ecosystem, pricing, FAQ, video, showcase, and final CTA events
- `landing_v3_billing_period_selected`
- `landing_v3_team_toggle`
- `landing_v3_offer_cta_click`

### Transaction events to preserve

- `begin_checkout`
- `checkout_leg_completed`
- `order_bump_toggle`
- `upsell_accept`, `upsell_decline`
- `purchase`

### Lead events to preserve

- `lead_magnet_view`
- `lead_magnet_scored`
- `lead_magnet_submit`
- `lead_magnet_audit_booked`
- Existing intake and quiz lead events mapped to Opinly `generate_lead`

New audience and plan pages should reuse stable funnel vocabulary with page/offer properties rather than inventing unrelated event names. Historical continuity takes priority over cosmetic renaming.

## Phase 1 migration order

1. Place approved assets in stable `/public/brand/fivemcoach/` paths with deterministic names.
2. Introduce one theme-aware brand component for horizontal and compact variants.
3. Migrate the Landing V3 navbar/footer first and verify both themes and mobile.
4. Migrate metadata, schema, manifest, favicon/OG assets, emails, auth, checkout, member, and admin surfaces incrementally.
5. Update brand consolidation and structured-data tests with real dimensions and canonical URLs.
6. Remove legacy assets only after a repository-wide consumer search returns no unintended references.

## Validation contract

- Correct logo variant is readable in both themes and at mobile/desktop sizes.
- No image is stretched or upscaled beyond acceptable quality.
- Metadata and JSON-LD reference a stable crawlable logo and image.
- All email templates render without broken links, inaccessible CTAs, missing preferences/unsubscribe behavior, or unsubstantiated claims.
- Existing attribution and conversion events still fire with compatible names and useful properties.
