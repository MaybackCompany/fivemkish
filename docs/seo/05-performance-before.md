# Performance baseline

## Method

Build provenance note: the repository's default production `resolveDistDir` policy selected the existing `.next-build430` bundle for this baseline. Final measurement explicitly pins `NEXT_DIST_DIR=.next` to the rebuilt source bundle. This distinction is retained as a limitation rather than hidden from the comparison.

The unchanged production build was measured locally in one headless Chromium instance and one mobile context (390×844, device scale factor 2). Each representative URL used a fresh page, the `load` event plus a 1,250 ms observation window, and first-party requests only. External scripts were blocked to isolate application cost. Network was unthrottled loopback, so these numbers are comparative lab evidence, not field Core Web Vitals or PageSpeed scores.

INP is unavailable because the audit did not manufacture a user interaction proxy. Accessibility, SEO, and best-practice Lighthouse scores are also unavailable; the production VPS constraint ruled out a browser fleet, and the audit does not substitute invented scores.

Raw results: `artifacts/performance-before.json`.

## Results

| Page | LCP ms | CLS | TTFB ms | Load ms | Transfer KB | JS KB | Image KB | DOM nodes | Long-task ms |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Homepage | 1,392 | 0.001 | 115 | 772 | 1,003 | 424 | 185 | 4,223 | 434 |
| Pricing | 1,428 | 0.001 | 45 | 477 | 621 | 374 | 36 | 1,356 | 205 |
| Services | 292 | 0 | 31 | 342 | 571 | 320 | 5 | 1,330 | 140 |
| Hire developer | 304 | 0 | 33 | 372 | 543 | 308 | 28 | 478 | 177 |
| Custom scripts | 292 | 0 | 32 | 338 | 532 | 294 | 28 | 538 | 113 |
| Blog archive | 440 | 0.001 | 57 | 496 | 756 | 303 | 28 | 1,774 | 185 |
| txAdmin article | 416 | 0.001 | 32 | 474 | 819 | 309 | 31 | 621 | 140 |
| Tools hub | 300 | 0 | 15 | 338 | 538 | 300 | 39 | 542 | 123 |
| Server Checkup | 384 | 0 | 28 | 454 | 541 | 316 | 28 | 369 | 112 |
| Course preview | 612 | 0 | 45 | 406 | 1,829 | 336 | 657 | 252 | 135 |

## Findings

- Layout stability is strong in this controlled run; all CLS values are 0.001 or lower.
- Homepage and Pricing have the highest measured LCP and long-task cost. The homepage also has 4,223 DOM nodes and 424 KB transferred JavaScript.
- The course preview transfers 1.8 MB first-party data and 657 KB images despite a small DOM, making media delivery its clearest optimization target.
- Blog pages transfer 756–819 KB, with around 300 KB JavaScript before third parties.
- Services has a large DOM relative to its media weight; fixing its shell should avoid adding a second navigation/footer copy in the client DOM.
- Persistent application/network activity prevented `networkidle` from being a reliable boundary. This is why the documented fixed observation window is used.

## Safe performance scope

This pass will preserve visual and conversion behavior. Safe implementation candidates are removal of duplicated discovery records/markup, correct lazy behavior for course media where source confirms it, and avoiding unnecessary client-shell duplication. More invasive animation, homepage composition, font, and third-party changes require a dedicated visual/analytics performance pass because no field data is available.

