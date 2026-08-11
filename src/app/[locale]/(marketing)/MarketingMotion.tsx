"use client";

import { useRevealOnScroll } from "@/components/landing-v2/utils";

// Mounts the landing's reveal-on-scroll sweep for every marketing page so
// `.reveal` elements animate exactly like they do on the landing. Renders
// nothing; lives in the (marketing) layout.
export function MarketingMotion() {
  useRevealOnScroll();
  return null;
}

