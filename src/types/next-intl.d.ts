// next-intl module augmentation.
//
// `AppConfig` is a real, exported, empty interface in use-intl
// (node_modules/use-intl/dist/types/core/AppConfig.d.ts) with three optional
// slots — Locale, Messages, Formats — that next-intl re-exports. Filling a slot
// narrows next-intl's own types everywhere.
//
// Locale (2026-07-26): makes LOCALES the COMPILE-TIME source of truth for the
// locale set. After the 9 -> 5 cut, any surviving "ru" / "nl" / "hu" / "ar"
// literal assigned to a Locale is a tsc error rather than a runtime surprise —
// which is what makes the cut self-verifying instead of grep-verified.
//
// Messages is filled separately (P6) so the catalog is typechecked AFTER the
// dead-namespace prune, not against keys that are about to be deleted.

// Messages: NOT filled yet, deliberately. Adding
//   Messages: typeof import("../messages/en.json")
// compiles and does exactly what it should — it was enabled and measured on
// 2026-07-26 and produced 54 errors across 12 files, every one of them the
// same shape: a component maps over an array whose `key` field is typed
// `string`, so `t(\`cards.${c.key}.title\`)` widens to `cards.${string}.title`
// and no longer matches a literal key union.
//
//   13  app/[locale]/(marketing)/about/page.tsx
//    7  components/landing-v2/pricing/FcPricing.tsx
//    6  components/landing-v2/HelpLevel.tsx          (key: string at :16)
//    6  components/about/BentoPerksSection.tsx
//    4  components/landing-v2/OnboardingSteps.tsx
//    4  components/about/FAQSection.tsx
//    4  app/[locale]/LandingPage.tsx
//    3  components/landing-v2/pricing/FcComparison.tsx
//    3  components/landing-v2/TeamPartner.tsx
//    2  components/landing-v2/VslSection.tsx
//    1  components/landing-v2/ProofStrip.tsx
//    1  components/about/AboutStats.tsx
//
// The fix is mechanical and worth doing — narrow each `key: string` to the
// literal union it actually holds — but it touches 12 files, and the two
// pricing components above were being authored in a parallel session at the
// time. Landing it then would have clobbered that work for a type-only gain.
//
// Until it lands, the equivalent runtime guarantee comes from
// src/__tests__/i18n-parity.test.ts, which asserts every key referenced in
// source exists in en.json and in every registered locale. That catches a
// missing or renamed key; it cannot catch a typo at compile time, which is
// what the remaining work buys.

import type { LOCALES } from "@/i18n/config";

declare module "next-intl" {
  interface AppConfig {
    Locale: (typeof LOCALES)[number];
  }
}

export {};

