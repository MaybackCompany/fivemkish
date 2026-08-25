import "./blog-blocks.css";

import type { Block, BlockType, BlockSettings } from "@/lib/blog-blocks/types";
import { isLaunchApprovedArticleHref } from "@/lib/content-launch-policy";

// Structure
import HeroBlock from "@/components/blog-blocks/HeroBlock";
import TocBlock from "@/components/blog-blocks/TocBlock";
import ParagraphBlock from "@/components/blog-blocks/ParagraphBlock";
import Heading2Block from "@/components/blog-blocks/Heading2Block";
import Heading3Block from "@/components/blog-blocks/Heading3Block";
import ImageBlock from "@/components/blog-blocks/ImageBlock";
import GalleryBlock from "@/components/blog-blocks/GalleryBlock";
import VideoBlock from "@/components/blog-blocks/VideoBlock";
import CodeBlock from "@/components/blog-blocks/CodeBlock";
// Editorial
import QuoteBlock from "@/components/blog-blocks/QuoteBlock";
import StatBlock from "@/components/blog-blocks/StatBlock";
import CalloutBlock from "@/components/blog-blocks/CalloutBlock";
import TimelineBlock from "@/components/blog-blocks/TimelineBlock";
import StepsBlock from "@/components/blog-blocks/StepsBlock";
import BeforeAfterBlock from "@/components/blog-blocks/BeforeAfterBlock";
import FaqBlock from "@/components/blog-blocks/FaqBlock";
// Conversion
import LeadMagnetBlock from "@/components/blog-blocks/LeadMagnetBlock";
import NewsletterBlock from "@/components/blog-blocks/NewsletterBlock";
import PricingBlock from "@/components/blog-blocks/PricingBlock";
import ProductCardsBlock from "@/components/blog-blocks/ProductCardsBlock";
import ComparisonBlock from "@/components/blog-blocks/ComparisonBlock";
import ProsConsBlock from "@/components/blog-blocks/ProsConsBlock";
import StickyCtaBlock from "@/components/blog-blocks/StickyCtaBlock";
import ExitIntentBlock from "@/components/blog-blocks/ExitIntentBlock";
import BannerBlock from "@/components/blog-blocks/BannerBlock";
// Proof & Layout
import BentoBlock from "@/components/blog-blocks/BentoBlock";
import TestimonialsBlock from "@/components/blog-blocks/TestimonialsBlock";
import LogosBlock from "@/components/blog-blocks/LogosBlock";
import CaseStudyBlock from "@/components/blog-blocks/CaseStudyBlock";
import RelatedBlock from "@/components/blog-blocks/RelatedBlock";
import AuthorBioBlock from "@/components/blog-blocks/AuthorBioBlock";
import ShareBlock from "@/components/blog-blocks/ShareBlock";

// Blog OS block dispatcher (RSC). Renders an ordered Block[] into the article
// body. Each block is wrapped in an envelope <div> carrying its presentation
// settings (spacing / background / entrance animation / device visibility) as
// data-* attributes + visibility classes that blog-blocks.css scopes under
// :where(.blog-os, .blogos). Article slug is threaded into inline lead forms so
// their API payloads retain article attribution. Share reads window.location;
// TocBlock receives the full block list to build its anchor index.

export interface BlockRendererProps {
  blocks: Block[];
  articleSlug?: string;
  articleTitle?: string;
  articleUrl?: string;
  approvedDynamicSlugs?: ReadonlySet<string>;
}

const SPACING_DEFAULT: NonNullable<BlockSettings["spacingTop"]> = "m";
const BG_DEFAULT: NonNullable<BlockSettings["background"]> = "none";
const ANIM_DEFAULT: NonNullable<BlockSettings["animation"]> = "none";

function renderBlock(
  block: Block,
  allBlocks: Block[],
  articleSlug?: string,
  approvedDynamicSlugs?: ReadonlySet<string>,
): React.ReactNode {
  const isHrefAllowed = (href: string) =>
    approvedDynamicSlugs === undefined ||
    isLaunchApprovedArticleHref(href, approvedDynamicSlugs);

  // The switch is exhaustive over BlockType; each branch narrows `block` to its
  // concrete interface so the component receives the exact prop shape.
  switch (block.type) {
    case "hero":
      return <HeroBlock block={block} />;
    case "toc":
      return <TocBlock block={block} blocks={allBlocks} />;
    case "p":
      return (
        <ParagraphBlock
          block={block}
          approvedDynamicSlugs={approvedDynamicSlugs}
        />
      );
    case "h2":
      return <Heading2Block block={block} />;
    case "h3":
      return <Heading3Block block={block} />;
    case "image":
      return <ImageBlock block={block} />;
    case "gallery":
      return <GalleryBlock block={block} />;
    case "video":
      return <VideoBlock block={block} />;
    case "code":
      return <CodeBlock block={block} />;
    case "quote":
      return <QuoteBlock block={block} />;
    case "stat":
      return <StatBlock block={block} />;
    case "callout":
      return <CalloutBlock block={block} />;
    case "timeline":
      return <TimelineBlock block={block} />;
    case "steps":
      return <StepsBlock block={block} />;
    case "beforeafter":
      return <BeforeAfterBlock block={block} />;
    case "faq":
      return <FaqBlock block={block} />;
    case "leadmagnet":
      return <LeadMagnetBlock block={block} articleSlug={articleSlug} />;
    case "newsletter":
      return <NewsletterBlock block={block} articleSlug={articleSlug} />;
    case "pricing":
      return <PricingBlock block={block} />;
    case "productcards":
      return <ProductCardsBlock block={block} isHrefAllowed={isHrefAllowed} />;
    case "comparison":
      return <ComparisonBlock block={block} />;
    case "proscons":
      return <ProsConsBlock block={block} />;
    case "stickycta":
      return (
        <StickyCtaBlock block={block} linkAllowed={isHrefAllowed(block.href)} />
      );
    case "exitintent":
      return (
        <ExitIntentBlock block={block} linkAllowed={isHrefAllowed(block.href)} />
      );
    case "banner":
      return (
        <BannerBlock
          block={block}
          linkAllowed={!block.href || isHrefAllowed(block.href)}
        />
      );
    case "bento":
      return <BentoBlock block={block} />;
    case "testimonials":
      return <TestimonialsBlock block={block} />;
    case "logos":
      return <LogosBlock block={block} />;
    case "casestudy":
      return (
        <CaseStudyBlock
          block={block}
          linkAllowed={!block.href || isHrefAllowed(block.href)}
        />
      );
    case "related":
      return <RelatedBlock block={block} isHrefAllowed={isHrefAllowed} />;
    case "authorbio":
      return <AuthorBioBlock block={block} />;
    case "share":
      return <ShareBlock block={block} />;
    default:
      // Exhaustiveness guard: any unhandled type is a compile error here.
      return assertNever(block);
  }
}

function assertNever(block: never): null {
  // Unknown/forward-compat block type stored in older articles — render nothing
  // rather than crash the page. `_type` is read purely to satisfy `never`.
  const _type: BlockType = (block as Block).type;
  void _type;
  return null;
}

export function BlockRenderer({
  blocks,
  articleSlug,
  approvedDynamicSlugs,
}: BlockRendererProps): React.ReactElement {
  return (
    <>
      {blocks.map((block) => {
        const s = block.settings ?? {};
        const desktop = s.desktop ?? true;
        const mobile = s.mobile ?? true;
        const visibility = [!desktop ? "blk-hide-desktop" : "", !mobile ? "blk-hide-mobile" : ""]
          .filter(Boolean)
          .join(" ");
        return (
          <div
            key={block.id}
            className={`blk-wrap${visibility ? ` ${visibility}` : ""}`}
            data-spacing={s.spacingTop ?? SPACING_DEFAULT}
            data-bg={s.background ?? BG_DEFAULT}
            data-anim={s.animation ?? ANIM_DEFAULT}
          >
            {renderBlock(block, blocks, articleSlug, approvedDynamicSlugs)}
          </div>
        );
      })}
    </>
  );
}

export default BlockRenderer;
