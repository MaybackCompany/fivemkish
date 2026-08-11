// Shared model for the Blog OS BlockEditor: the block library palette grouped
// into the design's four sections, the bottom-dock quick-insert set, default
// prop factories per block type, and a deterministic id generator. Kept free of
// JSX so both the editor shell and the inspector can import it.

import type { Block, BlockType } from "@/lib/blog-blocks/types";
import { BLOCK_LABELS } from "@/lib/blog-blocks/types";
import type { IconName } from "@/components/blog-blocks/Icon";

// ── deterministic-ish id generator ────────────────────────────
// Stable across a session: counter seeded from the article id so two editors on
// different articles never collide, and ids stay readable for debugging.

export function makeIdFactory(articleId: string): () => string {
  let seq = 0;
  const seed = articleId.replace(/[^a-z0-9]/gi, "").slice(-6) || "blk";
  return () => `${seed}-${(seq++).toString(36)}-${Date.now().toString(36).slice(-4)}`;
}

// ── default props per block type ──────────────────────────────
// Returns a fresh Block (minus id, which the editor assigns) with sensible
// placeholder content so an inserted block previews immediately.

// Distributive Omit: applied to each union member individually so the literal
// in defaultBlock is checked against the matching member's shape (a plain
// Omit<Block,"id"> collapses the union and rejects member-specific props).
type DistributiveOmit<T, K extends keyof T> = T extends unknown ? Omit<T, K> : never;
export type BlockDraft = DistributiveOmit<Block, "id">;

export function defaultBlock(type: BlockType): BlockDraft {
  switch (type) {
    case "hero":
      return { type, title: "Article title", kicker: "Category", dek: "One-line promise." };
    case "toc":
      return { type, title: "On this page" };
    case "p":
      return { type, html: "Start writing here. Select to edit the rich text." };
    case "h2":
      return { type, text: "Section heading" };
    case "h3":
      return { type, text: "Subsection heading" };
    case "image":
      return { type, src: "", alt: "", caption: "" };
    case "gallery":
      return { type, layout: "grid", images: [{ src: "", alt: "" }] };
    case "video":
      return { type, provider: "youtube", url: "", caption: "" };
    case "code":
      return { type, lang: "ts", code: "// code here" };
    case "quote":
      return { type, text: "A quote worth pulling.", who: "Source" };
    case "stat":
      return { type, value: 42, suffix: "%", label: "Describe what this number means and why it matters.", animate: true };
    case "callout":
      return { type, tone: "warn", title: "Heads up", text: "Something the reader shouldn't miss." };
    case "timeline":
      return { type, items: [{ date: "2026", title: "Milestone", detail: "What happened." }] };
    case "steps":
      return { type, items: [{ t: "First step", d: "What the reader does." }] };
    case "beforeafter":
      return {
        type,
        before: { label: "Before", items: ["Pain point one", "Pain point two"] },
        after: { label: "After", items: ["Outcome one", "Outcome two"] },
      };
    case "faq":
      return { type, items: [{ q: "New question?", a: "Answer it clearly in 2-3 sentences." }] };
    case "leadmagnet":
      return {
        type,
        title: "Get the free resource",
        blurb: "One sentence on what they get.",
        magnet: "",
        formType: "dl",
        phone: false,
        consent: true,
        utm: true,
      };
    case "newsletter":
      return { type, title: "Join the newsletter", blurb: "Tactics in your inbox every week." };
    case "pricing":
      return {
        type,
        badge: "Pricing",
        heading: "Pick a plan",
        subtitle: "",
        beam: true,
        highlightMiddle: true,
        tiers: [
          { name: "Starter", price: "$0", period: "/mo", features: ["Feature one", "Feature two"] },
          { name: "Pro", price: "$29", period: "/mo", features: ["Everything in Starter", "Feature three"], hot: true, flag: "Popular" },
          { name: "Elite", price: "$99", period: "/mo", features: ["Everything in Pro", "Feature four"] },
        ],
      };
    case "productcards":
      return { type, items: [{ title: "Product", price: "$0", desc: "What it does.", href: "" }] };
    case "comparison":
      return {
        type,
        columns: ["", "Option A", "Option B"],
        rows: [{ label: "Feature", cells: [true, false] }],
      };
    case "proscons":
      return { type, prosTitle: "Pros", consTitle: "Cons", pros: ["Upside"], cons: ["Downside"] };
    case "stickycta":
      return { type, hook: "Ready to start?", label: "Get started", href: "" };
    case "exitintent":
      return { type, title: "Wait — before you go", offer: "Grab the free checklist.", label: "Send it", href: "" };
    case "banner":
      return { type, text: "Inline announcement.", label: "Learn more", href: "" };
    case "bento":
      return { type, tiles: [{ title: "Tile", body: "Short supporting line." }] };
    case "testimonials":
      return { type, items: [{ name: "Client", who: "Server owner", quote: "It worked." }] };
    case "logos":
      return { type, items: [{ name: "Brand" }] };
    case "casestudy":
      return { type, result: "Result headline", metric: "+38%", quote: "", href: "", label: "Read the case study" };
    case "related":
      return { type, slugs: [] };
    case "authorbio":
      return { type, name: "Author name", role: "FiveM Coach", bio: "", initials: "" };
    case "share":
      return { type, label: "Share this article" };
    default:
      return { type, html: "New block." } as BlockDraft;
  }
}

// ── block library, grouped (design BLOCK_LIBRARY ordering) ─────

export interface LibItem {
  type: BlockType;
  name: string;
  desc: string;
  icon: IconName;
}
export interface LibGroup {
  group: string;
  items: LibItem[];
}

const ICONS: Record<BlockType, IconName> = {
  hero: "layout",
  toc: "list",
  p: "type",
  h2: "hash",
  h3: "hash",
  image: "image",
  gallery: "grid",
  video: "play",
  code: "code",
  quote: "quote",
  stat: "chart",
  callout: "alert",
  timeline: "history",
  steps: "list-num",
  beforeafter: "columns",
  faq: "help",
  leadmagnet: "magnet",
  newsletter: "mail",
  pricing: "tag",
  productcards: "package",
  comparison: "table",
  proscons: "scale",
  stickycta: "pin",
  exitintent: "door",
  banner: "flag",
  bento: "bento",
  testimonials: "smile",
  logos: "cloud",
  casestudy: "file",
  related: "link",
  authorbio: "user",
  share: "share",
};

const DESCS: Record<BlockType, string> = {
  hero: "Title, kicker and cover",
  toc: "Auto anchor list",
  p: "Rich text paragraph",
  h2: "Section heading",
  h3: "Subsection heading",
  image: "Figure with caption",
  gallery: "Grid or carousel",
  video: "YouTube or file embed",
  code: "Syntax block",
  quote: "Accent pull quote",
  stat: "Count-up metric",
  callout: "Info, warning, success",
  timeline: "Dated milestones",
  steps: "Numbered process",
  beforeafter: "Two-column contrast",
  faq: "FAQ schema accordion",
  leadmagnet: "Capture form",
  newsletter: "Email signup",
  pricing: "Three-tier CTA",
  productcards: "Linked offers",
  comparison: "Feature matrix",
  proscons: "Upsides vs downsides",
  stickycta: "Floating CTA bar",
  exitintent: "Exit offer modal",
  banner: "Inline banner",
  bento: "Mixed tile grid",
  testimonials: "Quote marquee",
  logos: "Logo cloud",
  casestudy: "Result + metric",
  related: "Internal links",
  authorbio: "Byline card",
  share: "Social share row",
};

function mk(type: BlockType): LibItem {
  return { type, name: BLOCK_LABELS[type], desc: DESCS[type], icon: ICONS[type] };
}

export const BLOCK_LIBRARY: LibGroup[] = [
  { group: "Structure", items: (["hero", "toc", "p", "h2", "h3", "image", "gallery", "video", "code"] as BlockType[]).map(mk) },
  { group: "Editorial", items: (["quote", "stat", "callout", "timeline", "steps", "beforeafter", "faq"] as BlockType[]).map(mk) },
  {
    group: "Conversion",
    items: (["leadmagnet", "newsletter", "pricing", "productcards", "comparison", "proscons", "stickycta", "exitintent", "banner"] as BlockType[]).map(mk),
  },
  { group: "Proof & Layout", items: (["bento", "testimonials", "logos", "casestudy", "related", "authorbio", "share"] as BlockType[]).map(mk) },
];

// ── bottom dock quick-insert ──────────────────────────────────

export interface DockItem {
  type: BlockType;
  tip: string;
  icon: IconName;
}

export const DOCK_ITEMS: DockItem[] = [
  { type: "p", tip: "Text", icon: "type" },
  { type: "image", tip: "Image", icon: "image" },
  { type: "quote", tip: "Quote", icon: "quote" },
  { type: "stat", tip: "Stat", icon: "hash" },
  { type: "callout", tip: "Callout", icon: "alert" },
  { type: "leadmagnet", tip: "Lead magnet", icon: "magnet" },
  { type: "pricing", tip: "Pricing", icon: "tag" },
  { type: "faq", tip: "FAQ", icon: "help" },
];

// ── per-block settings defaults (inspector envelope) ──────────

export const SPACING_OPTS = ["s", "m", "l", "xl"] as const;
export const SPACING_LABELS: Record<(typeof SPACING_OPTS)[number], string> = { s: "S", m: "M", l: "L", xl: "XL" };
export const BG_OPTS = ["none", "tint", "card"] as const;
export const BG_LABELS: Record<(typeof BG_OPTS)[number], string> = { none: "None", tint: "Tint", card: "Card" };
export const ANIM_OPTS = ["none", "blurfade", "rise"] as const;
export const ANIM_LABELS: Record<(typeof ANIM_OPTS)[number], string> = { none: "None", blurfade: "Blur fade", rise: "Rise" };

export const LEAD_FORM_LABELS: { value: string; label: string }[] = [
  { value: "dl", label: "Download lead magnet" },
  { value: "nl", label: "Newsletter signup" },
  { value: "call", label: "Book a call" },
  { value: "demo", label: "Request demo" },
  { value: "wait", label: "Join waitlist" },
  { value: "disc", label: "Claim discount" },
];

