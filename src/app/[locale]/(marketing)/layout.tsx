// Marketing route group — every retained public page renders inside the same
// V3 design scope and Tailark-derived header as the landing page. The authed
// app interior (dashboard/classroom/calendar/community/account/...) remains
// outside this group.
import "@/components/landing-v2/landing-v2.css";
import "@/components/landing-v3/landing-v3.css";
import "@/styles/marketing-tokens.css";

import type { ReactNode } from "react";
import HeaderOne from "@/components/header";
import { LandingV3Footer } from "@/components/landing-v3/LandingV3Footer";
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
    <div className="lv2-root lv3-root fcm-marketing-scope">
      <SiteSchema locale={locale} />
      <div className="lv2-content">
        {/* The homepage HeaderOne is the canonical V3 public navigation. Using
            it here keeps Blog, plans, and audience pages on the same menu,
            dropdown motion, locale/theme controls, and live destinations. */}
        <HeaderOne />
        <MarketingMotion />
        {/* Reserve the same header clearance used by secondary V3 surfaces. */}
        <div style={{ paddingTop: 96 }}>{children}</div>
        <LandingV3Footer />
      </div>
      <SiteBannerBar />
    </div>
  );
}
