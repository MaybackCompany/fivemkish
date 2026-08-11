import type { Metadata } from "next";

import { NOINDEX_ROBOTS } from "@/lib/seo-meta";
import {
  NorthStarPreviewBanner,
  NorthStarPreviewFooter,
} from "./_components/PreviewChrome";
import {
  NorthStarPreviewNav,
  NorthStarPreviewSkipLink,
} from "./_components/PreviewNav";
import "./north-star-preview.css";

export const metadata: Metadata = {
  title: {
    default: "North-star preview | Admin",
    template: "%s | North-star preview",
  },
  description: "Protected internal preview of unapproved FiveMCoach architecture hypotheses.",
  robots: NOINDEX_ROBOTS,
};

export default function NorthStarPreviewLayout({ children }: { children: React.ReactNode }) {
  return (
    <div
      className="ns-preview ph-no-capture"
      data-internal-preview="north-star"
      data-preview-analytics="disabled"
    >
      <NorthStarPreviewSkipLink />
      <NorthStarPreviewBanner />
      <NorthStarPreviewNav />
      <div id="north-star-preview-content" className="ns-preview-content" tabIndex={-1}>
        {children}
      </div>
      <NorthStarPreviewFooter />
    </div>
  );
}

