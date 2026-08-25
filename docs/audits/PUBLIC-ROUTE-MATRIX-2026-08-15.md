# FiveMCoach public route matrix

Status: Phase 0 baseline, 2026-08-15
Authority: the active section of `TODO.md`
Scope: public/indexable, public/noindex, redirects, and route families whose runtime behavior must survive the cleanup

## Safety baseline

- The worktree had 200 modified tracked paths and 71 untracked paths when this inventory was captured.
- No route file may be deleted until its redirect exists and every repository reference has been migrated or intentionally retained.
- `/store/[slug]`, `/apply`, `/booked`, `/server-xray`, `/services`, and legal routes are operational infrastructure, not disposable marketing pages.
- Member resources under `/school/*`, admin resource/tool management, and `/api/resources/*` or `/api/tools/*` are not the same surface as the public `/resources`, `/library`, and `/tools` hubs.
- English is the only launch/index focus for the new surface. Existing translated URLs must collapse or redirect coherently until reviewed copy exists.

## Retained indexable acquisition surface

| URL | Decision | Primary job | Required implementation |
| --- | --- | --- | --- |
| `/` | Keep and refine | Landing and offer routing | Preserve Landing V3, current navigation behavior, pricing behavior, analytics, light/dark themes |
| `/mistakes` | Keep and redesign | Lead magnet | Preserve `/api/mistakes/submit`, email result, attribution, scoring, and booking CTA |
| `/for/server-owners` | Replace content/design | Audience offer | Unique server-owner intent, proof, objections, plan guidance, and internal links |
| `/for/developers` | Replace content/design | Audience offer | Unique developer intent, proof, objections, plan guidance, and internal links |
| `/plans/membership` | Create | Membership offer | Single-plan `pricing-5` structure and real Membership checkout parameters |
| `/plans/vip` | Create | VIP offer | Single-plan `pricing-5` structure and real VIP checkout parameters |
| `/plans/enterprise` | Create | Enterprise offer | Single-plan `pricing-5` structure and existing application/intake behavior |
| `/blog` | Keep and redesign | Editorial discovery | Preserve static, database, and Opinly article sources plus newsletter/lead capture |
| `/blog/[slug]` | Keep | Article | Preserve legacy blog redirects, schema, author, related content, conversion blocks, and view tracking |
| `/blog/category/[slug]` | Conditional keep | Substantive archive | Index only archives with unique copy and useful article coverage |
| `/blog/authors/[slug]` | Keep where real | Author entity | Preserve real bios and E-E-A-T data; no fabricated credentials |
| `/authors/kishi` | Keep | Founder entity | Reconcile with blog author entity and Organization schema |

## Retained public but noindex surface

| URL | Reason it remains | Known dependencies |
| --- | --- | --- |
| `/terms` | Contract | Checkout footer and legal consent |
| `/privacy` | Privacy disclosure | Checkout and cookie consent |
| `/refund` | Refund policy | Checkout and purchase expectations |
| `/eula` | Product licence | Checkout/product access |
| `/apply` | Enterprise/application funnel | `/api/enterprise/apply`, campaign links |
| `/booked` | Scheduling confirmation | Cal.com return flow |
| `/services` | Public catalogue and delivery entry | Billing products, account purchases, service APIs |
| `/services/digital` | Digital catalogue | Product discovery and checkout |
| `/store/[slug]` | Canonical product detail/return path | Account purchases, checkout, email delivery links |
| `/audit` | Operational lead funnel | Lead APIs and existing campaign entry points |
| `/checkup` | Operational lead funnel | Lead nurture and result email |
| `/server-xray` | Named audit offer | Tebex/email/Discord links and analytics |
| `/sample-audit` | Proof artifact | Audit funnel and offer explanation |
| Auth/recovery routes | Account access | Auth APIs, callback URLs, recovery emails |
| Checkout/return/success/upsell | Transaction | Stripe, billing intents, attribution, receipts |
| `/calendar` and claim/team entry points | Operational entry | Cal, invitations, post-purchase onboarding |

All rows in this section must be absent from the sitemap. Publicly loadable noindex pages must not be hard-blocked when a crawler needs to observe the `noindex` directive.

## Retired route decisions

| Source URL/family | Permanent destination | Migration notes |
| --- | --- | --- |
| `/pricing` | `/#pricing` | Remove localized registry and static sitemap row; update all internal/email/webhook links |
| `/about`, `/about-us` | `/` | Preserve truthful founder/entity information on `/authors/kishi` and Organization schema |
| `/company-information` | `/authors/kishi` | Move real company facts to Organization/Person surfaces before redirect |
| `/contact` | `/plans/enterprise` | Replace generic contact intent with the scoped Enterprise next step |
| `/partners` | `/#ecosystem` | Keep no-integration/no-endorsement language; migrate partner analytics references intentionally |
| `/affiliates` | `/` | Preserve `/affiliates/dashboard` and referral APIs; exact-match redirect only |
| `/learn`, `/learn-fivem` | `/blog` | Remove learn sitemap/`llms.txt` generation and editor pillar assumptions |
| `/learn/how-to-start-a-fivem-server` | `/blog/how-to-make-a-fivem-server-2026` | Update blog/editor and internal references |
| `/learn/qbcore-vs-qbox-vs-esx` | `/blog/qbcore-vs-qbox-vs-esx-framework-fit` | Also retarget legacy blog redirect currently pointing to this learn URL |
| `/learn/fivem-server-optimization` | `/blog/fix-fivem-server-lag-high-resmon-usage` | Preserve optimization intent |
| `/learn/fivem-tebex-monetization` | `/blog/fivem-monetization-rules` | Preserve monetization/compliance intent |
| `/learn/how-to-get-players-fivem-server` | `/blog/how-to-advertise-fivem-server` | Preserve acquisition intent |
| `/learn/best-fivem-scripts-stack` | `/blog/best-fivem-scripts-esx-qbcore-standalone` | Preserve script-selection intent |
| `/learn/ai-for-fivem-server-owners` | `/blog` | No sufficiently equivalent retained article observed |
| `/learn/best-fivem-inventory-scripts` | `/blog/how-to-install-ox-inventory` | Closest retained inventory article |
| Other `/learn/[slug]` pillars | `/blog` | Enumerate all generated slugs in redirect tests before deleting the route |
| `/resources`, `/library`, `/tools` | `/blog` | Do not alter `/school/resources/*`, `/toolkit`, admin resources/tools, or APIs |
| `/resources/server-launch-checklist` | `/blog/7-day-fivem-server-launch-playbook` | Also replace activation-task links |
| `/resources/framework-setup-guide` | `/blog/qbcore-vs-qbox-vs-esx-framework-fit` | Also replace activation-task links |
| Remaining `/resources/[slug]` | `/blog` | Enumerate the nine manuals and migrate related/next-action links before removal |
| `/custom-fivem-scripts` | `/plans/enterprise` | Enterprise is the retained scoped-build offer |
| `/hire-fivem-developer` | `/plans/enterprise` | Enterprise is the retained human-delivery offer |
| `/fivem-server-cost` | `/blog/how-much-does-a-fivem-server-cost` | Preserve `/api/server-cost/submit` only if still used by another retained funnel; otherwise retire separately after data review |
| `/fivem-server-for-sale` | `/for/server-owners` | Audience page is the closest truthful intent |
| `/best-fivem-scripts` | `/blog/best-fivem-scripts-esx-qbcore-standalone` | Preserve buyer-guide intent |
| `/quasar-store-vs-custom-fivem-scripts` | `/plans/enterprise` | Replace comparison with scoped offer |
| `/launch-checklist` | `/blog/7-day-fivem-server-launch-playbook` | Update links in retained content and resource manuals |
| `/start-here` | `/for/server-owners` | New audience page becomes the guided starting point |
| `/compare` | `/blog` | Remove compare hub from sitemap, nav, and generated checks |
| `/compare/youtube`, `/compare/udemy`, `/compare/discord` | `/blog` | A specific article may replace this fallback only if verified before implementation |
| `/compare/freelancers` | `/blog/hire-a-fivem-freelancer-or-coach` | Preserve freelancer-decision intent |
| `/compare/cfx-marketplace` | `/blog` | No direct retained equivalent observed |
| `/compatibility` | `/blog/qbcore-vs-qbox-vs-esx-framework-fit` | Remove generated compatibility sitemap and `llms.txt` entries |
| `/compatibility/framework/[framework]` | `/blog/qbcore-vs-qbox-vs-esx-framework-fit` | Framework-specific targets may be upgraded to matching setup articles |
| `/compatibility/[pair]` | `/blog/qbcore-vs-qbox-vs-esx-framework-fit` | Preserve comparison intent with one canonical article |

## Essential private/application surface

Keep every route family below unless a separate application migration is approved:

- `/account`, `/account/purchases`, `/billing`, `/receipts`, `/onboarding`
- `/dashboard`, `/calendar`, `/classroom`, `/school`, `/lessons`, `/quiz`, `/toolkit`
- `/services/tickets`, `/support-boundaries`, `/share-your-win`, `/settings`
- `/affiliates/dashboard`
- `/admin/*`, including blog, leads, CRM, products, resources, tools, clients, tickets, classroom, analytics, and settings
- `/api/*`, `/go/[target]`, `/r/[code]`, RSS, OG generation, webhooks, and scheduled jobs

## Coordinated code changes required

1. `src/lib/public-routes.ts`: replace broad historical allowlists, cache prefixes, localized paths, private/index lists, and static sitemap rows with the approved policy.
2. `src/lib/legacy-redirects.ts`: add exact permanent redirects and generated family handling without catching preserved child routes such as `/affiliates/dashboard` and `/store/[slug]`.
3. `src/app/sitemap.ts`: remove learn, public resource, compatibility, retired static page, legal, operational, product/store, and course emissions that do not belong to the index allowlist.
4. `scripts/gen-llms-txt.mjs`: stop generating learn and compatibility URLs; emit only approved canonical evidence surfaces.
5. Route/i18n/SEO scripts: remove assumptions that `/pricing`, `/learn`, `/tools`, retired offer pages, or old translations remain indexable.
6. Navigation/footer: replace Company and retired hub links with audience, plan, mistakes, blog, retained operational, and legal destinations.
7. Emails, webhooks, activation tasks, blog admin editor defaults, content registries, tests, and fixtures: migrate old destinations before route removal.

## Validation contract

- Every source URL above returns a permanent redirect to a canonical 200 destination.
- No redirect destination redirects again.
- No preserved private/operational child route is shadowed by a broad redirect.
- Sitemap contains only approved indexable canonical 200 URLs.
- No retained component, email, API payload, activation task, admin editor, schema node, or generated AI file points to a retired URL.
- Route-link, localized-route, sitemap, robots, schema, SEO, and browser checks record exact pass evidence in `STATUS.md`.
