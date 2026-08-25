# FiveMCoach clean-launch performance evidence

Reviewed on 2026-08-16 from `artifacts/performance-final-production.json`,
whose captured run timestamp is 2026-08-15T20:35:49.853Z.

## Verdict

The focused local performance gate passed for all ten representative public
routes. Every route returned HTTP 200, reported zero layout shift, rendered no
images without dimensions, produced no observed long tasks, and emitted no
console, runtime, or first-party response failures during the measurement
window.

This is local lab evidence, not a Core Web Vitals field result or a guarantee of
production performance. INP is intentionally unreported because the run did
not include a representative user interaction sequence.

## Measurement profile

- Viewport: 390 x 844 CSS pixels at device scale factor 2.
- Network: unthrottled local loopback.
- Cache: shared browser context with a new page for each route.
- Boundary: load event plus 1,250 ms.
- External requests: blocked to isolate first-party runtime and asset cost.
- Routes: landing, mistakes, two audience pages, three plan pages, Blog, a
  launch-playbook article, and the canonical author page.

## Observed range

- LCP proxy: 108-184 ms; the largest value was the landing-page H1.
- CLS: 0 on all ten routes.
- Long tasks: 0 observed on all ten routes.
- Largest transferred first-party resource total: 1,118,829 bytes on `/`.
- Largest JavaScript resource total: 486,197 bytes on
  `/blog/7-day-fivem-server-launch-playbook`.
- Largest CSS resource total: 450,250 bytes on `/`.
- Images without explicit dimensions: 0.

## Production optimization backlog

The run clears the release-stability gate but does not make the asset budget
small. The landing page transferred about 1.12 MB of first-party resources and
about 450 KB of CSS in this local profile. The article route loaded about
486 KB of JavaScript. These are the first candidates for post-launch bundle
analysis and route-level CSS reduction. Production field data should determine
priority after the 28-day baseline is available.

## Evidence boundary

The raw route-by-route timings, resource totals, detected LCP elements, error
arrays, and DOM checks remain in `artifacts/performance-final-production.json`.
Production cutover must still verify CDN behavior, real fonts/images, consent
and analytics traffic, representative interactions, and field Core Web Vitals.
