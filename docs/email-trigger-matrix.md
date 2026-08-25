# Email trigger matrix

This is the authoritative delivery-policy map. `EmailSender` enforces account suppression and dedupe; user marketing requires durable `User.marketingConsent=true`, while lead/cart flows enforce explicit capture consent before calling the transport.

| Class | Event / campaign | Eligibility and timing | Consent / suppression | Dedupe and retry | CTA | Production caller |
|---|---|---|---|---|---|---|
| Transactional | Receipt, purchase/access confirmation, security verification/reset, service delivery | Immediately after verified provider/auth event | Ignores non-transactional opt-out; still requires a valid recipient | Provider/event key where available; failed transport is retryable | Receipt, access, or security action | Stripe/Whop webhooks; auth routes |
| Transactional | Dunning day 0/3/7 | Verified failed-payment schedule | Ignores non-transactional opt-out | Advisory lock + `EmailLog`; marker after success | Update billing | Stripe webhook / dunning cron |
| Lifecycle | Day-0 member welcome | First successful membership/lifetime grant | Suppressed by account `emailOptOut` | `welcome_day0`; advisory lock; marker after success; raw `welcome` cron retired | Open dashboard | Stripe webhook |
| Marketing | Lead nurture schedule | Due capture from the allowed source list; stop after verified registration or purchase | Requires `metaJson.marketingConsent=true`; suppress when lead unsubscribed/converted | Advisory lock + unique `(leadId,template)` marker after success; failure retries | Asset, dashboard, or offer appropriate to step | Lead nurture cron |
| Marketing | Abandoned checkout recovery | Exactly once, at 10 hours | Requires stored `marketingConsent=true`; suppress account opt-out, lead unsubscribe, recovered/newer cart, malformed or unavailable item | Conditional claim; `emailsSent=1` only after success; failed/stale claims retry | Resume exact checkout/cart | `/api/cron/abandoned-cart` |
| Marketing | Drip, re-engagement, winback, upgrade prompts | Campaign-specific account/membership milestones | Requires durable `User.marketingConsent=true`; account opt-out still suppresses | Campaign-specific `EmailLog` key when configured; marker only after success | Dashboard, plan, or account action | Existing lifecycle crons/triggers |
## Registry inventory

Profiles refer to the policy rows above: `T` transactional, `L` lifecycle,
`M` marketing, `W` member welcome, `D` dunning, `R` re-engagement, `S` service,
and `G` milestone trigger. An active row must name a production caller. Dormant
means the renderer remains for compatibility/testing but no production event
can send it.

| Campaign ID | Profile | State | Production caller or reason dormant |
|---|---:|---|---|
| `email.sendWelcomeEmail` | T | dormant | Superseded by deduped `welcome.sendWelcome_Day0` |
| `email.sendLikeNotificationEmail` | T | dormant | Notification adapter has no production invocation |
| `email.sendCommentNotificationEmail` | T | dormant | Notification adapter has no production invocation |
| `email.sendEventReminderEmail` | T | active | `api/cron/event-reminders` |
| `email.sendPaymentFailedEmail` | T | dormant | Superseded by the dunning sequence |
| `email.sendReceiptEmail` | T | active | `api/billing/invoices/[id]/resend` |
| `email.sendPurchaseConfirmation` | T | active | Stripe webhook after paid product fulfillment |
| `email.sendMembershipWelcome` | T | dormant | Superseded by `welcome.sendWelcome_Day0` |
| `email.sendActivationReminder` | L | active | `api/cron/check-triggers` |
| `email.sendActivationComplete` | L | active | `api/cron/check-triggers` |
| `email.sendInactiveReminder7d` | L | active | `api/cron/check-triggers` at day 7 |
| `email.sendInactiveReminder14d` | L | active | `api/cron/check-triggers` at day 14 |
| `email.sendPostCancel` | L | dormant | No production caller; cancellation receipts use current billing paths |
| `email.sendActivationReminderDay4` | L | active | `api/cron/check-triggers` at day 4 |
| `email.sendActivationReminderDay6` | L | active | `api/cron/check-triggers` at day 6 |
| `email.sendInactiveReminder21d` | L | active | `api/cron/check-triggers` at day 21 |
| `email.sendInactiveReminder30d` | L | active | `api/cron/check-triggers` at day 30 |
| `email.sendInactiveReminder60d` | L | active | `api/cron/check-triggers` at day 60 |
| `email.sendWinback14d` | M | active | `api/cron/check-triggers`; explicit marketing consent required |
| `email.sendWinback30d` | M | active | `api/cron/check-triggers`; explicit marketing consent required |
| `email.sendWinback60d` | M | active | `api/cron/check-triggers`; explicit marketing consent required |
| `email.sendWinback90d` | M | active | `api/cron/check-triggers`; explicit marketing consent required |
| `email.sendUpgradePrompt14d` | M | active | `api/cron/check-triggers`; explicit marketing consent required |
| `email.sendUpgradePrompt30d` | M | active | `api/cron/check-triggers`; explicit marketing consent required |
| `welcome.sendWelcome_Day0` | W | active | Stripe webhook after verified access grant |
| `welcome.sendWelcome_Day1` | W | active | `api/cron/check-triggers` at day 1 |
| `drip.sendDrip_Day8` | M | active | `api/cron/check-triggers`; explicit marketing consent required |
| `drip.sendDrip_Day10` | M | active | `api/cron/check-triggers`; explicit marketing consent required |
| `drip.sendDrip_Day12` | M | active | `api/cron/check-triggers`; explicit marketing consent required |
| `drip.sendAnnualConversion_Day60` | M | active | `api/cron/check-triggers`; explicit marketing consent required |
| `drip.sendTripwire_ServerAudit` | M | dormant | Retired offer; no production caller |
| `drip.sendTestimonialRequest_Day30` | M | active | `api/cron/check-triggers`; explicit marketing consent required |
| `drip.sendTestimonialRequest_Day60` | M | active | `api/cron/check-triggers`; explicit marketing consent required |
| `conversion.sendYearlyConversionConfirmation` | T | active | Yearly-upgrade route and Stripe webhook after mutation |
| `conversion.sendTierUpgradeConfirmation` | T | active | Tier-upgrade route after mutation |
| `dunning.sendDunning_Day0` | D | active | Stripe invoice-payment-failed webhook immediately |
| `dunning.sendDunning_Day3` | D | active | `api/cron/check-triggers` at day 3 |
| `dunning.sendDunning_Day7` | D | active | `api/cron/check-triggers` at day 7 |
| `reengagement.sendReengagement_Paused` | R | active | `api/cron/check-triggers`; account suppression applies |
| `reengagement.sendReengagement_Stalled` | R | active | `api/cron/check-triggers`; account suppression applies |
| `reengagement.sendReengagement_Concierge` | R | active | `api/cron/check-triggers`; account suppression applies |
| `service.sendServiceDelivery` | S | active | Stripe webhook after verified service purchase |
| `triggers.triggerFirstLessonComplete` | G | active | `lib/email-triggers` after first lesson completion |
| `triggers.triggerFirstMilestoneComplete` | G | active | `lib/email-triggers` after first milestone completion |
| `triggers.triggerReferralUnlocked` | G | active | `lib/email-triggers` after referral unlock |
| `triggers.triggerFrameworkModuleComplete` | G | active | `lib/email-triggers` after framework module completion |
| `triggers.triggerFifthMilestoneComplete` | G | active | `lib/email-triggers` after fifth milestone completion |
| `triggers.triggerFirstCommunityPost` | G | active | `lib/email-triggers` after first community post |
| `enterprise.qualified` | T | active | Enterprise application service after owner decision |
| `enterprise.review` | T | active | Enterprise application service after owner decision |
| `enterprise.notQualified` | T | active | Enterprise application service after owner decision |
| `service.qualified` | T | active | Service application service after owner decision |
| `service.review` | T | active | Service application service after owner decision |
| `service.notQualified` | T | active | Service application service after owner decision |
| `contact.submissionReceived` | T | active | Contact service after a valid public submission |
| `internal.leadAlert` | T | active | Contact/Enterprise service; internal recipient only |

## Direct flows outside the registry

| Email | Class | Trigger and timing | Consent / suppression / retry | CTA and caller |
|---|---|---|---|---|
| Checkup route summary | Transactional | User explicitly requests it after the result | No marketing enrollment; transport failure returns 502 and is retryable | Exact localized plan/apply route; `/api/leads` |
| Lead magnet / intake roadmap | Transactional delivery | User requests the asset | Delivery does not imply marketing consent; nurture is separately gated | Requested asset; `/api/leads` or intake route |
| Server-cost report | Transactional delivery | User requests the report | No automatic nurture; failed transport is retryable | Requested report evidence |
| Lead nurture | Marketing | Schedule in `NURTURE_SCHEDULE` | Explicit consent; converted/unsubscribed suppression; atomic per-template marker | Step-specific asset or offer; lead-nurture cron |
| Abandoned checkout | Marketing | Once after 10 hours | Explicit checkout opt-in; suppress purchase, newer checkout, opt-out, unsubscribe, unavailable item; failed transport retries | Resume exact checkout; abandoned-cart cron |
| Guest account setup | Transactional security | After verified paid webhook | EmailLog dedupe; token consumption verifies inbox | Set password; Stripe webhook |
| Auth verification/reset | Transactional security | Explicit signup/reset request | Token expiry and rate limits; retry by requesting another token | Verify or reset account |
| Enterprise-hours receipt | Transactional | Verified Stripe/Whop purchase | Independent of marketing preference; provider retry path | Confirm scope and scheduling |

`src/lib/email-trigger-matrix.test.ts` fails when a registry campaign is
missing here, an active row loses its production caller, or the explicit
dormant set drifts.
