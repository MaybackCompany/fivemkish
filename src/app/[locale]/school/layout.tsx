import type { Metadata } from "next";
import { LandingV3Footer } from "@/components/landing-v3/LandingV3Footer";
import { SchoolRouteShell } from "@/components/school/SchoolRouteShell";
import "@/components/landing-v3/landing-v3.css";
import "@/styles/marketing-tokens.css";
import "@/styles/fqs-design-system.css";
// Scoped (.lesson-content) styles for the legacy-HTML hub pages (starter-kit day labs).
import "@/styles/fqs-lesson-content.css";
// Dark-mode landing-style backdrop for the whole guides section.
import "@/styles/dark-canvas.css";
import "./school-public.css";

export const metadata: Metadata = {
  title: {
    default: "FiveM School",
    template: "%s",
  },
};

/**
 * The indexable School hub is a public acquisition surface and therefore uses
 * the canonical Landing V3 shell. Deeper learning routes keep the member
 * navbar and the existing editorial lesson system. The route-aware boundary
 * changes presentation only; access checks and paywalls remain page-owned.
 */
export default function SchoolLayout({ children }: { children: React.ReactNode }) {
  return (
    <SchoolRouteShell publicFooter={<LandingV3Footer />}>
      {children}
    </SchoolRouteShell>
  );
}
