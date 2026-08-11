import type { ReactNode } from "react";
import { LandingNav } from "@/components/about/LandingNav";
import { SiteBannerBar } from "@/components/SiteBannerBar";
import { SiteFooter } from "@/components/SiteFooter";
import { MarketingMotion } from "../(marketing)/MarketingMotion";

/** Public shell for the service catalog routes that live outside `(marketing)`. */
export function PublicServicesShell({ children }: { children: ReactNode }) {
  return (
    <div className="lv2-root">
      <div className="lv2-content">
        <LandingNav />
        <MarketingMotion />
        <div style={{ paddingTop: 96 }}>{children}</div>
        <SiteFooter />
      </div>
      <SiteBannerBar />
    </div>
  );
}

