import HeaderSeven from "@/components/header";
import { LandingEffects } from "@/components/landing-v2/LandingEffects";
import { FaqFinalV3 } from "./FaqFinalV3";
import { EcosystemNetworkSection } from "./EcosystemNetworkSection";
import { EcosystemLogoCloud } from "./EcosystemLogoCloud";
import { LandingV3Hero } from "./LandingV3Hero";
import { LandingV3Footer } from "./LandingV3Footer";
import { LandingV3Journey } from "./LandingV3Journey";
import { PricingV3 } from "./PricingV3";
import { ProblemContrast } from "./ProblemContrast";
import { CommunityAuthority } from "./CommunityAuthority";
import { SupportLevers } from "./SupportLevers";
import TestimonialsSection from "@/components/testimonials-5";
import {
  FiveMCoachMethod,
  HelpLevels,
  ImmediateProof,
  TrustSection,
} from "./ConversionSections";

export function LandingV3() {
  return (
    <div className="lv2-root lv3-root fcm-marketing-scope">
      <noscript><style>{`.reveal{opacity:1!important;transform:none!important;animation:none!important}`}</style></noscript>
      <LandingEffects />
      <div className="lv2-content">
        <HeaderSeven />
        <main id="main-content">
          <LandingV3Hero />
          <EcosystemLogoCloud />
          <div role="group" aria-label="Immediate proof" data-landing-stage="immediate-proof">
            <ImmediateProof />
          </div>
          <LandingV3Journey />
          <ProblemContrast />
          <CommunityAuthority />
          <FiveMCoachMethod />
          <HelpLevels />
          <TestimonialsSection />
          <div role="group" aria-label="Capabilities and ecosystem" data-landing-stage="capabilities-ecosystem">
            <SupportLevers />
            <EcosystemNetworkSection />
          </div>
          <PricingV3 />
          <TrustSection />
          <FaqFinalV3 />
        </main>
        <LandingV3Footer />
      </div>
    </div>
  );
}

export default LandingV3;
