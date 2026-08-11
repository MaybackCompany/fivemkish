// Server Component. All interactivity lives in the leaf sections (each its own
// "use client") and in <LandingEffects/> (scroll reveal + animation pausing), so
// LandingV2 itself ships no hydration JS.
//
// landing-v2.css is imported at the server-page level (LandingPage.tsx) so its
// <link> is always present and not bound to any client component's chunk graph.
import Hero from "./Hero";
import ProofStrip from "./ProofStrip";
import { VslSection } from "./VslSection";
// Every section is a STATIC import: all of them are (or sit between) anchor
// targets reached by nav links and CTAs (#process, #paths, #system,
// #proof, #pricing, #get-plan, #faq). Lazy chunks made those jumps land on
// skeleton placeholders that resolved noticeably late. Offscreen render cost
// is already contained by content-visibility:auto on each section.
import HelpLevel from "./HelpLevel";
import TeamPartner from "./TeamPartner";
import PlanFinder from "./PlanFinder";
import FinalCTA from "./FinalCTA";
import QuasarSystem from "./QuasarSystem";
import OnboardingSteps from "./OnboardingSteps";
import Testimonials from "./Testimonials";
import PricingPaths from "./PricingPaths";
import { BentoPerksSection } from "@/components/about/BentoPerksSection";
import { FAQSection } from "@/components/about/FAQSection";
import { LandingEffects } from "./LandingEffects";

// Kept from current site, restyled to new aesthetic
import { LandingNav } from "@/components/about/LandingNav";
import { SiteFooter } from "@/components/SiteFooter";

export function LandingV2() {
  // Anchor scrolling (#pricing etc.) is owned by LenisProvider (root layout) —
  // it re-aims through content-visibility:auto layout shifts. A second handler
  // here fought Lenis and lost, landing short on the bento above the cards.

  return (
    <div className="lv2-root">
      {/* B15: no-JS / non-animating clients must not see opacity:0 sections as a
          blank void. JS users keep the scroll reveal; this only fires without JS. */}
      <noscript>
        <style>{`.reveal{opacity:1 !important;transform:none !important;animation:none !important}`}</style>
      </noscript>
      <LandingEffects />
      <div className="lv2-content">
        <LandingNav />
        <main id="main-content">
          {/* PR3 spine — each section answers the next question a buyer asks:
              is this for me (Hero) → can I trust them (ProofStrip) → can they help
              with MY problem (QuasarSystem) → how much help do I get (HelpLevel) →
              how does it work (OnboardingSteps) → show me (VslSection) → who are
              they (TeamPartner) → what do others say (Testimonials) → what do I get
              (BentoPerks) → what does it cost (PricingPaths) → which one is mine
              (PlanFinder) → my objection (FAQ) → now what (FinalCTA).
              Removed in PR3: LogoSlider (third logo marquee on one page) and
              TeamCommunity (its roster, benefit cards and Discord mock all
              duplicated TeamPartner + QuasarSystem). */}
          <Hero />
          <ProofStrip />
          <QuasarSystem />
          <HelpLevel />
          <OnboardingSteps />
          <VslSection />
          <TeamPartner />
          <Testimonials />
          <BentoPerksSection />
          <PricingPaths />
          <PlanFinder />
          <FAQSection />
          <FinalCTA />
        </main>
        <SiteFooter />
      </div>
    </div>
  );
}

export default LandingV2;

