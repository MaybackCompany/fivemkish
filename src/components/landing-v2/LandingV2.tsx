// Server Component. All interactivity lives in the leaf sections (each its own
// "use client") and in <LandingEffects/> (scroll reveal + animation pausing), so
// LandingV2 itself ships no hydration JS.
//
// landing-v2.css is imported at the server-page level (LandingPage.tsx) so its
// <link> is always present and not bound to any client component's chunk graph.
import Hero from "./Hero";
import { WorkflowExplorer } from "./WorkflowExplorer";
import { VslSection } from "./VslSection";
import TeamPartner from "./TeamPartner";
import FinalCTA from "./FinalCTA";
import Testimonials from "./Testimonials";
import PricingPaths from "./PricingPaths";
import { BentoPerksSection } from "@/components/about/BentoPerksSection";
import { FAQSection } from "@/components/about/FAQSection";
import { LandingEffects } from "./LandingEffects";
import { LandingNav } from "@/components/about/LandingNav";
import { SiteFooter } from "@/components/SiteFooter";

export function LandingV2() {
  return (
    <div className="lv2-root">
      <noscript>
        <style>{`.reveal{opacity:1 !important;transform:none !important;animation:none !important}`}</style>
      </noscript>
      <LandingEffects />
      <div className="lv2-content">
        <LandingNav />
        <main id="main-content">
          <Hero />
          <WorkflowExplorer />
          <VslSection />
          <TeamPartner />
          <Testimonials />
          <BentoPerksSection />
          <PricingPaths />
          <FAQSection />
          <FinalCTA />
        </main>
        <SiteFooter />
      </div>
    </div>
  );
}

export default LandingV2;
