import type { ReactNode } from "react";
import Header from "@/components/header";
import { SiteBannerBar } from "@/components/SiteBannerBar";
import { LandingV3Footer } from "@/components/landing-v3/LandingV3Footer";
import { MarketingMotion } from "../(marketing)/MarketingMotion";
import "@/styles/marketing-tokens.css";

/** Public shell for the service catalog routes that live outside `(marketing)`. */
export function PublicServicesShell({ children }: { children: ReactNode }) {
  return (
    <div className="lv2-root lv3-root fcm-marketing-scope">
      <div className="lv2-content">
        <Header />
        <MarketingMotion />
        <div id="main-content" style={{ paddingTop: 96 }}>
          {children}
        </div>
        <LandingV3Footer />
      </div>
      <SiteBannerBar />
    </div>
  );
}
