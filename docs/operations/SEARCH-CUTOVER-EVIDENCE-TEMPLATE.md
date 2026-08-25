# Search and AI cutover evidence record — template

**Template status:** no production evidence recorded. Copy this file into the
private release record for day 0, 7, and 28; do not complete the template in the
repository with customer, account, payment, log, or secret data.

## Record identity

| Field | Value |
| --- | --- |
| Snapshot | `day-0`, `day-7`, or `day-28` |
| Collection start/end (UTC) | unknown |
| Reporting timezone | unknown |
| Production origin | `https://fivemcoach.com` |
| Commit / build provenance | unknown |
| Expected approved graph | 48 minimum (derive from revision) |
| Observed sitemap count | unknown |
| Operator / independent reviewer | unknown |
| Private evidence bundle ID / SHA-256 | unknown |
| Known-good rollback build | unknown |
| Overall verdict | unknown |

`unknown` is mandatory until a source is successfully queried. Write `0` only
when a complete named source returns zero for the stated window.

## Evidence manifest

Raw/private exports stay outside git. Record an immutable reference and hash;
commit only redacted summaries.

| Evidence ID | System / artifact | Window and timezone | Collected at (UTC) | Private object ID/path | SHA-256 | Redaction checked by | State |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `repo-graph` | Registry count command output | revision snapshot | unknown | unknown | unknown | unknown | unknown |
| `production-crawl` | Sitemap crawl + rendered search surfaces | point-in-time | unknown | unknown | unknown | unknown | unknown |
| `gsc-property-sitemap` | Property verification + sitemap receipt | point-in-time | unknown | unknown | unknown | unknown | unknown |
| `gsc-url-inspection` | Per-URL inspection export/captures | point-in-time | unknown | unknown | unknown | unknown | unknown |
| `gsc-performance` | Page/query performance export | unknown | unknown | unknown | unknown | unknown | unknown |
| `bing-property-sitemap` | Site verification + sitemap receipt | point-in-time | unknown | unknown | unknown | unknown | unknown |
| `bing-url-status` | Per-URL index/crawl evidence | point-in-time | unknown | unknown | unknown | unknown | unknown |
| `bing-ai-performance` | Cited URLs and grounding queries | unknown | unknown | unknown | unknown | unknown | unknown |
| `indexnow` | Submitted manifest + response | point-in-time | unknown | unknown | unknown | unknown | unknown |
| `verified-bot-logs` | CDN/server request export | unknown | unknown | unknown | unknown | unknown | unknown |
| `ai-prompts` | Answers/screenshots/exports | point-in-time | unknown | unknown | unknown | unknown | unknown |
| `analytics` | Consent and acquisition report | unknown | unknown | unknown | unknown | unknown | unknown |
| `conversion-reconcile` | Test/aggregate Stripe + applications | unknown | unknown | unknown | unknown | unknown | unknown |
| `security-auth` | Header and access probes | point-in-time | unknown | unknown | unknown | unknown | unknown |
| `cwv-field` | CrUX/Search Console field data | 28-day window | unknown | unknown | unknown | unknown | unknown |
| `performance-lab` | Repeat lab runs | point-in-time | unknown | unknown | unknown | unknown | unknown |
| `legacy-crawl-logs` | Redirect/410 crawl + request logs | unknown | unknown | unknown | unknown | unknown | unknown |
| `rollback` | Build pointers/drill or incident record | point-in-time | unknown | unknown | unknown | unknown | unknown |

## External gate ledger

State values: `unknown`, `pass`, `fail`, or `not-applicable` with a reason.

| Gate | Exact closure evidence | Evidence IDs | State | Reviewer / UTC | Caveat or next action |
| --- | --- | --- | --- | --- | --- |
| Revision and graph | Intended commit; 24 static + 16 lessons + 8 approved articles; built sitemap exact count and hash | unknown | unknown | unknown | unknown |
| Production surfaces | 200 first-hop canonicals; robots/RSS/canonicals/hreflang/schema/AI files match graph | unknown | unknown | unknown | unknown |
| Google property and sitemap | Verified property/method; submitted sitemap URL/time/status/discovered count | unknown | unknown | unknown | unknown |
| Google URL status | Every launch canonical plus redirect/410/noindex/private probes; chosen/user canonical, crawl/fetch/exclusion | unknown | unknown | unknown | unknown |
| Bing property and sitemap | Verified site; submitted sitemap URL/time/status/discovered count | unknown | unknown | unknown | unknown |
| IndexNow | Exact manifest hash; submission time/response/batches; later discovery kept separate | unknown | unknown | unknown | unknown |
| Bing AI Performance | Window, availability, cited URLs, grounding queries, market/surface | unknown | unknown | unknown | unknown |
| Verified bot access | Private logs; provider verification method/result; path/status/last seen | unknown | unknown | unknown | unknown |
| AI prompts | Fixed prompt/version; engine/model/market; answer hash; citations and mentions separated | unknown | unknown | unknown | unknown |
| Consent and analytics | Denied/consented tests; seven allowlisted events; no unnecessary PII | unknown | unknown | unknown | unknown |
| Referral and conversion | Human referrers separate from bots/prompts; verified outcomes deduplicated | unknown | unknown | unknown | unknown |
| Security/private indexing | Production headers, cookies, role/auth checks, no private discovery/index leakage | unknown | unknown | unknown | unknown |
| Field CWV | CrUX/GSC 28-day LCP/INP/CLS scope and availability; lab separate | unknown | unknown | unknown | unknown |
| Legacy migration | Every declared redirect one hop; every gone route 410/noindex; day-window logs | unknown | unknown | unknown | unknown |
| Rollback readiness | Known-good pointer, trigger owner, procedure evidence, post-rollback probes if exercised | unknown | unknown | unknown | unknown |

## Per-URL inspection register

Create one row for every approved canonical and representative redirect, 410,
public-noindex, and private/auth probe. Add rows; do not replace unknown fields
with inferred values.

| URL | Inspected at (UTC) | Expected disposition | HTTP / final URL | In sitemap | Page robots | User/rendered canonical | Google index status | Google-selected canonical | Google last crawl | Google page fetch | Google indexing allowance | Google exclusion reason | Referring sitemap | Bing index status | Bing-selected canonical | Bing last crawl / fetch | Bing exclusion reason | AI citation evidence | Unlinked mention evidence | Consented sessions / window | Verified conversions / window | Evidence IDs | Verdict |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `https://fivemcoach.com/...` | unknown | unknown | unknown | unknown | unknown | unknown | unknown | unknown | unknown | unknown | unknown | unknown | unknown | unknown | unknown | unknown | unknown | unknown | unknown | unknown | unknown | unknown | unknown |

For Google record the exact URL Inspection values shown by the provider. For
Bing record only fields the product exposes; unavailable fields stay unknown.

## Sitemap and IndexNow submission

| Field | Google | Bing | IndexNow |
| --- | --- | --- | --- |
| Property/site or endpoint | unknown | unknown | unknown |
| Verification method/state | unknown | unknown | not applicable |
| Submitted URL / manifest ID | unknown | unknown | unknown |
| Manifest count / SHA-256 | unknown | unknown | unknown |
| Submitted at (UTC) | unknown | unknown | unknown |
| Immediate response/status | unknown | unknown | unknown |
| Discovered/known count | unknown | unknown | unknown |
| Later crawl/index evidence ID | unknown | unknown | unknown |

An accepted submission is a receipt, not evidence of crawl, indexation,
ranking, citation, traffic, conversion, or removal.

## Organic search performance observations

| Query | Engine / property | Market | Device | Window / timezone | Impressions | Clicks | CTR | Average position | Landing URL | Evidence ID / SHA-256 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| unknown | unknown | unknown | unknown | unknown | unknown | unknown | unknown | unknown | unknown | unknown |

Preserve the source's query anonymization and row limits. An absent query row
or incomplete export remains unknown; it is not evidence of zero impressions,
clicks, CTR, or rank.

## Verified bot observations

| Provider / bot class | Verification method and result | Canonical paths / statuses | UTC first/last seen | Requests in complete window | Log evidence ID | State |
| --- | --- | --- | --- | --- | --- | --- |
| Google search | unknown | unknown | unknown | unknown | unknown | unknown |
| Bing search | unknown | unknown | unknown | unknown | unknown | unknown |
| OpenAI search retrieval / user fetch / training (separate) | unknown | unknown | unknown | unknown | unknown | unknown |
| Anthropic retrieval / training (separate) | unknown | unknown | unknown | unknown | unknown | unknown |
| Perplexity retrieval / user fetch (separate) | unknown | unknown | unknown | unknown | unknown | unknown |

User-agent text alone does not verify a bot. If no complete verified log source
exists, leave request counts unknown.

## AI answer observations

| Prompt number/version | Product/model | Market/account mode | Run at (UTC) | Cited canonical URL + position | Unlinked brand mention | Answer accuracy/limitations | Artifact ID/SHA-256 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| unknown | unknown | unknown | unknown | unknown | unknown | unknown | unknown |

A citation requires a clickable canonical URL. Do not translate a citation or
mention into a ranking, indexation, referral, or conversion claim.

## Consent-aware analytics and conversion reconciliation

| Check | Window/test ID | Expected | Observed | Private evidence ID | State |
| --- | --- | --- | --- | --- | --- |
| Denied-consent storage/event behavior | unknown | No prohibited client storage or events | unknown | unknown | unknown |
| Consented seven-event journey | unknown | Only allowlisted event/context fields | unknown | unknown | unknown |
| First/current-touch continuity | unknown | Canonical path, referrer/source, hub/cluster/audience preserved | unknown | unknown | unknown |
| AI referral sessions | unknown | Human sessions by consented referrer/source, bots excluded | unknown | unknown | unknown |
| Purchase reconciliation | unknown | Verified payment and fulfillment, deduplicated by private order ID | unknown | unknown | unknown |
| Enterprise/lead reconciliation | unknown | Verified application/lead outcome without committed PII | unknown | unknown | unknown |

Record per-channel sessions, events, and verified outcomes separately. Missing
consent or an incomplete export means unknown, not zero.

## Security, authentication, and private indexing

| Probe | URL family | Required result | Header/access evidence ID | Search inspection evidence ID | State |
| --- | --- | --- | --- | --- | --- |
| HTTPS/HSTS/CSP/frame/referrer/permissions | public + auth + checkout + member + admin + API | Approved policy present | unknown | not applicable | unknown |
| Cookies/cache | auth + checkout + private | Secure attributes and no private cache leakage | unknown | not applicable | unknown |
| Anonymous role guards | member + account + admin | No protected content; safe approved redirect/status | unknown | unknown | unknown |
| Authorized role guards | member + admin test roles | Only expected access/mutations | unknown | not applicable | unknown |
| Public-noindex | checkout/auth funnel sample | Loadable where intended, noindex, absent from discovery | unknown | unknown | unknown |
| Private | account/admin/API sample | Protected, blocked/noindex as designed, absent from discovery | unknown | unknown | unknown |
| Redirect/410 | legacy sample | Safe target or 410/noindex; no reflection/chain | unknown | unknown | unknown |

## Performance evidence

| URL/scope | Source/tool version | Field or lab | Window/device/location | LCP | INP (field) or stated lab proxy | CLS | Availability/sample | Artifact ID/SHA-256 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| unknown | unknown | unknown | unknown | unknown | unknown | unknown | unknown | unknown |

Never substitute lab responsiveness for field INP. Insufficient CrUX/Search
Console data remains unknown.

## Legacy redirect and 410 register

| Source URL | Expected status/target | Observed first-hop status/location | Final status/canonical | Query preserved | No chain/loop | No sitemap/RSS/AI discovery | Day-window verified requests/referrers | Evidence ID | Verdict |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| unknown | unknown | unknown | unknown | unknown | unknown | unknown | unknown | unknown | unknown |

## Rollback record

| Field | Value |
| --- | --- |
| Trigger threshold and monitoring owner | unknown |
| Candidate / prior build pointers | unknown |
| Database backup / restore-test reference | unknown |
| Trigger observed at / evidence ID | unknown |
| Decision owner / decision time | unknown |
| Commands/actions taken | unknown |
| Root and readiness probes after action | unknown |
| Auth/checkout/search-surface probes after action | unknown |
| Data impact and incident reference | unknown |
| Rollback verdict | unknown |

## Day 0 / 7 / 28 review sign-off

| Review | Required comparison | Evidence bundle ID/SHA-256 | Findings and corrective actions | Owner / due date | Reviewer / UTC | State |
| --- | --- | --- | --- | --- | --- | --- |
| Day 0 | Deployment, graph, submissions, inspections, prompts, consent, security, lab, rollback target | unknown | unknown | unknown | unknown | unknown |
| Day 7 | Change from day 0; index/exclusion, bot, citation/mention, referral/conversion, legacy, incidents | unknown | unknown | unknown | unknown | unknown |
| Day 28 | First complete comparable search/Bing/analytics/bot/prompt/legacy/field-CWV baseline | unknown | unknown | unknown | unknown | unknown |

Final sign-off must state separate verdicts for repository readiness, deployment,
submission, crawl, indexation, ranking, citation, mention, traffic, conversion,
field performance, and rollback readiness.
