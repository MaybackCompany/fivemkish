# Human actions and external dependencies

## Before deployment

1. Review the Services public-shell change on real desktop and mobile devices, including cart, variant picker, booking modal, and login state.
2. Confirm the active product catalog: any active service without a storefront definition is now noindex and omitted from XML until it has a public discovery surface.
3. Confirm the 13 published course previews are intentionally public and that titles/descriptions do not expose paid lesson content.
4. Resolve or explicitly accept the pre-existing abandoned-cart test failure (`invalid tierSlug` returns 200 instead of the expected 400).
5. Triage the pre-existing lint baseline (11 errors, 222 warnings), especially the application errors outside vendored/design files.

## Deployment and search operations

1. Deploy through the normal production pipeline; do not copy local `.next` output manually.
2. Verify production `/sitemap.xml`, `/robots.txt`, `/en/services`, one course preview, one product, sign-up, and checkout success after deploy.
3. Submit the sitemap in Google Search Console and Bing Webmaster Tools. Use IndexNow only through the existing verified workflow.
4. Inspect a representative homepage, article, course, and product in schema validators after production deployment.
5. Verify CDN/Cloudflare rules for HTTP apex and `www`. Repository code handles the branded host/root branch, but edge rules remain outside this audit.

## Data needed for the next evidence pass

- Search Console: Pages, Queries, Links, Core Web Vitals, indexing exclusions; include dates and filters.
- Analytics: organic landing pages, conversion events, device split, and date range.
- Backlink tool: raw referring-domain and anchor export with export date.
- Real-user performance: p75 LCP, CLS, and INP by page group/device.
- Product/course owner decisions for inactive, hidden, retired, or funnel-only offers.

## Editorial review queue

- Review meaningful content images with empty alt text; keep decorative images empty.
- Review the public classroom/school hybrid shell with members and anonymous visitors before changing it. It is intentionally both preview/discovery and application UX, so an automatic shell swap was not treated as safe.
- Recheck txAdmin, monetization, Tebex, Cfx.re, and platform-policy articles against primary sources on a dated cadence.
- Use the overlap candidates in `artifacts/content-similarity-before.json` as a review queue, not an automatic merge list.

