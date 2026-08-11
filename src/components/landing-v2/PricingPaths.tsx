/* ===========================================================================
   Pricing section entry point.

   2026-07-26: the hand-built section that lived here was replaced wholesale by
   the design from MaybackCompany/pricing (owner call). The implementation now
   lives in ./pricing/, which keeps the upstream layout, chips, stepped slider
   and featured-card treatment while resolving every price through our own seam
   and every string through next-intl.

   This file stays as the entry point on purpose:
     - LandingV2 and app/[locale]/pricing/page.tsx both import it by this path,
     - src/__tests__/no-price-literals.test.ts reads this path by name to keep
       the EUR-literal ratchet pointed at the pricing surface.

   What was dropped with the old implementation, all owner-approved:
     - the goal/audience pills (owner 2026-07-26; developer copy still exists in
       the message catalogue, so re-enabling is a component change)
     - the step rung, the guarantee seal, the bonus disclosure and the odometer
       price roll, all superseded by the new card anatomy
   The old .pp-* rules in landing-v2.css are now unused by this section; they
   were left in place rather than swept in the same pass, since other surfaces
   are not yet proven clear of them.
=========================================================================== */
export { FcPricing as PricingPaths, default } from "./pricing/FcPricing";

