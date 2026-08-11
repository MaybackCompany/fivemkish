// Marketing route group — every public (non-app) page renders inside the
// landing's design scope. `.lv2-root` re-points the canvas to pure black and
// every brand/semantic token to the electric-blue landing palette, and
// landing-v2.css provides the shared section/typography/card/button system.
// The shell (fixed LandingNav + SiteFooter) lives here once, so pages export
// body content only. The authed app interior (dashboard/classroom/calendar/
// community/account/...) intentionally stays OUTSIDE this group.
import "@/components/landing-v2/landing-v2.css";

import type { ReactNode } from "react";
import { LandingNav } from "@/components/about/LandingNav";
import { SiteFooter } from "@/components/SiteFooter";
import { SiteSchema } from "@/components/seo/SiteSchema";
import { SiteBannerBar } from "@/components/SiteBannerBar";
import { MarketingMotion } from "./MarketingMotion";

export default async function MarketingLayout({
  children,
  params,
}: {
  children: ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  return (
    <div className="lv2-root">
      <SiteSchema locale={locale} />
      <div className="lv2-content">
        <LandingNav />
        <MarketingMotion />
        {/* Clear the fixed nav (14px offset + ~78px bar); pages keep their own
            internal rhythm below this, landing hero sits at 144px for parity. */}
        <div style={{ paddingTop: 96 }}>{children}</div>
        <SiteFooter />
      </div>
      <SiteBannerBar />
    </div>
  );
}

