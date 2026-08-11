// Blog OS block model — the article content contract shared by the public
// renderer (RSC), the admin block editor, the API, and the markdown->blocks
// migration. An article body is an ordered `Block[]` stored in
// BlogArticle.blocksJson. Design source: MaybackCompany/blog (data.js
// ARTICLE_BODY + BLOCK_LIBRARY, css/article.css .blk-*).
//
// Every block carries an `id` (stable key for editor DnD + TOC anchors) and an
// optional `settings` envelope (spacing / background / entrance animation /
// device visibility) mirroring the design's per-block Inspector.

export type BlockType =
  // Structure
  | "hero"
  | "toc"
  | "p"
  | "h2"
  | "h3"
  | "image"
  | "gallery"
  | "video"
  | "code"
  // Editorial
  | "quote"
  | "stat"
  | "callout"
  | "timeline"
  | "steps"
  | "beforeafter"
  | "faq"
  // Conversion
  | "leadmagnet"
  | "newsletter"
  | "pricing"
  | "productcards"
  | "comparison"
  | "proscons"
  | "stickycta"
  | "exitintent"
  | "banner"
  // Proof & Layout
  | "bento"
  | "testimonials"
  | "logos"
  | "casestudy"
  | "related"
  | "authorbio"
  | "share";

export type CalloutTone = "info" | "warn" | "ok";
export type BlockSpacing = "s" | "m" | "l" | "xl";
export type BlockBackground = "none" | "tint" | "card";
export type BlockAnimation = "none" | "blurfade" | "rise";

/** Per-block presentation envelope (design Inspector: Spacing/Animation/Visibility). */
export interface BlockSettings {
  spacingTop?: BlockSpacing;
  background?: BlockBackground;
  animation?: BlockAnimation;
  animateOnce?: boolean;
  desktop?: boolean;
  mobile?: boolean;
  /** leadmagnet/newsletter/pricing: hide for logged-in members. */
  hideForSubscribers?: boolean;
}

interface BlockBase<T extends BlockType> {
  id: string;
  type: T;
  settings?: BlockSettings;
}

// ── Structure ────────────────────────────────────────────────
export interface HeroBlock extends BlockBase<"hero"> {
  kicker?: string;
  title: string;
  dek?: string;
  coverImage?: string;
  coverAlt?: string;
}
export interface TocBlock extends BlockBase<"toc"> {
  title?: string;
}
export interface ParagraphBlock extends BlockBase<"p"> {
  /** Rich text as sanitized HTML (bold/italic/links/inline code). */
  html: string;
}
export interface Heading2Block extends BlockBase<"h2"> {
  text: string;
}
export interface Heading3Block extends BlockBase<"h3"> {
  text: string;
}
export interface ImageBlock extends BlockBase<"image"> {
  src: string;
  alt: string; // required before publish (design enforces)
  caption?: string;
}
export interface GalleryBlock extends BlockBase<"gallery"> {
  layout?: "grid" | "carousel";
  images: { src: string; alt: string; caption?: string }[];
}
export interface VideoBlock extends BlockBase<"video"> {
  provider: "youtube" | "file";
  url: string; // youtube id/url or file url
  poster?: string;
  caption?: string;
}
export interface CodeBlock extends BlockBase<"code"> {
  lang?: string;
  code: string;
}

// ── Editorial ────────────────────────────────────────────────
export interface QuoteBlock extends BlockBase<"quote"> {
  text: string;
  who?: string;
}
export interface StatBlock extends BlockBase<"stat"> {
  value: number;
  prefix?: string;
  suffix?: string;
  decimals?: number;
  label: string;
  animate?: boolean;
}
export interface CalloutBlock extends BlockBase<"callout"> {
  tone: CalloutTone;
  title?: string;
  text: string;
}
export interface TimelineBlock extends BlockBase<"timeline"> {
  items: { date: string; title: string; detail?: string }[];
}
export interface StepsBlock extends BlockBase<"steps"> {
  items: { t: string; d: string }[];
}
export interface BeforeAfterBlock extends BlockBase<"beforeafter"> {
  before: { label: string; items: string[] };
  after: { label: string; items: string[] };
}
export interface FaqBlock extends BlockBase<"faq"> {
  items: { q: string; a: string }[];
}

// ── Conversion ───────────────────────────────────────────────
export type LeadFormType = "dl" | "nl" | "call" | "demo" | "wait" | "disc";
export interface LeadMagnetBlock extends BlockBase<"leadmagnet"> {
  title: string;
  blurb?: string;
  magnet?: string; // resource label captured on the Lead
  formType?: LeadFormType;
  phone?: boolean;
  consent?: boolean;
  utm?: boolean;
  webhook?: string;
  buttonLabel?: string;
}
export interface NewsletterBlock extends BlockBase<"newsletter"> {
  title?: string;
  blurb?: string;
}
export interface PricingTier {
  name: string;
  price: string;
  period?: string;
  features: string[];
  hot?: boolean;
  flag?: string;
}
export interface PricingBlock extends BlockBase<"pricing"> {
  badge?: string;
  heading?: string;
  subtitle?: string;
  tiers: PricingTier[];
  ctaHref?: string;
  beam?: boolean;
  highlightMiddle?: boolean;
}
export interface ProductCardsBlock extends BlockBase<"productcards"> {
  items: { title: string; price?: string; desc?: string; href?: string; badge?: string }[];
}
export interface ComparisonBlock extends BlockBase<"comparison"> {
  columns: string[]; // header row (first cell is the row-label column)
  rows: { label: string; cells: (string | boolean)[] }[];
}
export interface ProsConsBlock extends BlockBase<"proscons"> {
  prosTitle?: string;
  consTitle?: string;
  pros: string[];
  cons: string[];
}
export interface StickyCtaBlock extends BlockBase<"stickycta"> {
  hook: string;
  label: string;
  href: string;
}
export interface ExitIntentBlock extends BlockBase<"exitintent"> {
  title: string;
  offer?: string;
  label: string;
  href: string;
}
export interface BannerBlock extends BlockBase<"banner"> {
  text: string;
  label?: string;
  href?: string;
}

// ── Proof & Layout ───────────────────────────────────────────
export interface BentoTile {
  title: string;
  body?: string;
  accent?: "indigo" | "emerald" | "amber" | "blue";
  span?: "tall" | "wide" | "normal";
}
export interface BentoBlock extends BlockBase<"bento"> {
  tiles: BentoTile[];
}
export interface TestimonialsBlock extends BlockBase<"testimonials"> {
  items: { name: string; who?: string; quote: string }[];
}
export interface LogosBlock extends BlockBase<"logos"> {
  items: { name: string; src?: string }[];
}
export interface CaseStudyBlock extends BlockBase<"casestudy"> {
  result: string;
  metric?: string;
  quote?: string;
  href?: string;
  label?: string;
}
export interface RelatedBlock extends BlockBase<"related"> {
  /** explicit slugs; empty = auto same-category at render time. */
  slugs?: string[];
}
export interface AuthorBioBlock extends BlockBase<"authorbio"> {
  name: string;
  role?: string;
  bio?: string;
  avatar?: string;
  initials?: string;
}
export interface ShareBlock extends BlockBase<"share"> {
  // url + title resolved from article context at render time
  label?: string;
}

export type Block =
  | HeroBlock
  | TocBlock
  | ParagraphBlock
  | Heading2Block
  | Heading3Block
  | ImageBlock
  | GalleryBlock
  | VideoBlock
  | CodeBlock
  | QuoteBlock
  | StatBlock
  | CalloutBlock
  | TimelineBlock
  | StepsBlock
  | BeforeAfterBlock
  | FaqBlock
  | LeadMagnetBlock
  | NewsletterBlock
  | PricingBlock
  | ProductCardsBlock
  | ComparisonBlock
  | ProsConsBlock
  | StickyCtaBlock
  | ExitIntentBlock
  | BannerBlock
  | BentoBlock
  | TestimonialsBlock
  | LogosBlock
  | CaseStudyBlock
  | RelatedBlock
  | AuthorBioBlock
  | ShareBlock;

/** Human label for a block type (editor outline, block tag, library cards). */
export const BLOCK_LABELS: Record<BlockType, string> = {
  hero: "Hero header",
  toc: "Table of contents",
  p: "Rich text",
  h2: "Heading 2",
  h3: "Heading 3",
  image: "Image",
  gallery: "Image gallery",
  video: "Video embed",
  code: "Code block",
  quote: "Pull quote",
  stat: "Statistic",
  callout: "Callout",
  timeline: "Timeline",
  steps: "Steps",
  beforeafter: "Before / after",
  faq: "FAQ accordion",
  leadmagnet: "Lead magnet",
  newsletter: "Newsletter",
  pricing: "Pricing CTA",
  productcards: "Product cards",
  comparison: "Comparison table",
  proscons: "Pros & cons",
  stickycta: "Sticky CTA bar",
  exitintent: "Exit-intent offer",
  banner: "Inline banner",
  bento: "Bento grid",
  testimonials: "Testimonial marquee",
  logos: "Logo cloud",
  casestudy: "Case study",
  related: "Related articles",
  authorbio: "Author bio",
  share: "Social share",
};

/** Parse a stored blocksJson string into a typed Block[]; never throws. */
export function parseBlocks(blocksJson: string | null | undefined): Block[] {
  if (!blocksJson) return [];
  try {
    const parsed: unknown = JSON.parse(blocksJson);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (b): b is Block =>
        typeof b === "object" && b !== null && typeof (b as { type?: unknown }).type === "string",
    );
  } catch {
    return [];
  }
}

