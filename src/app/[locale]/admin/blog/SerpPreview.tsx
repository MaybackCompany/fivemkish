import { META_TITLE_MAX, META_DESC_MIN, META_DESC_MAX } from "@/lib/blog-qa";

// Live Google-style SERP snippet for the editor's SEO area. Renders on a
// fixed white card with Google's literal colors (it previews Google, not
// our theme) plus 3-state length hints that match the blog-qa thresholds.

interface SerpPreviewProps {
  slug: string;
  metaTitle: string;
  metaDescription: string;
}

type HintTone = "missing" | "warn" | "good";

interface LengthHint {
  tone: HintTone;
  text: string;
}

function titleHint(metaTitle: string): LengthHint {
  const len = metaTitle.trim().length;
  if (len === 0) return { tone: "missing", text: "Meta title missing" };
  if (metaTitle.length > META_TITLE_MAX)
    return { tone: "warn", text: `Meta title too long (${metaTitle.length}/${META_TITLE_MAX})` };
  return { tone: "good", text: `Meta title ${metaTitle.length}/${META_TITLE_MAX}` };
}

function descriptionHint(metaDescription: string): LengthHint {
  const len = metaDescription.trim().length;
  if (len === 0) return { tone: "missing", text: "Meta description missing" };
  if (len < META_DESC_MIN)
    return { tone: "warn", text: `Meta description too short (${len}/${META_DESC_MIN}-${META_DESC_MAX})` };
  if (metaDescription.length > META_DESC_MAX)
    return { tone: "warn", text: `Meta description too long (${metaDescription.length}/${META_DESC_MIN}-${META_DESC_MAX})` };
  return { tone: "good", text: `Meta description ${len}/${META_DESC_MIN}-${META_DESC_MAX}` };
}

const HINT_CLS: Record<HintTone, string> = {
  missing: "text-destructive",
  warn: "text-warning",
  good: "text-success",
};

function Hint({ hint }: { hint: LengthHint }) {
  return (
    <li className={"flex items-center gap-1.5 text-[12px] font-medium " + HINT_CLS[hint.tone]}>
      <span aria-hidden="true" className="inline-block h-1.5 w-1.5 rounded-full bg-current" />
      {hint.text}
    </li>
  );
}

export default function SerpPreview({ slug, metaTitle, metaDescription }: SerpPreviewProps) {
  const title = metaTitle.trim() || "Meta title goes here";
  const truncatedTitle = title.length > META_TITLE_MAX ? title.slice(0, META_TITLE_MAX).trimEnd() + "…" : title;
  const desc = metaDescription.trim() || "Meta description goes here. Write one value-led sentence.";
  const truncatedDesc = desc.length > META_DESC_MAX ? desc.slice(0, META_DESC_MAX).trimEnd() + "…" : desc;
  const date = new Date().toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });

  return (
    <div>
      <p className="mb-1 block text-xs font-semibold text-muted-foreground">Google preview</p>
      <div className="rounded-xl border border-border bg-white p-4">
        <div className="flex items-center gap-2.5">
          <span
            aria-hidden="true"
            className="flex h-7 w-7 items-center justify-center overflow-hidden rounded-full border border-[#dadce0] bg-white"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/logos/blog-logo.webp" alt="" width={20} height={20} className="rounded-full" />
          </span>
          <span className="min-w-0 leading-tight">
            <span className="block text-[13px] text-[#202124]">FiveM Coach</span>
            <span className="block truncate text-[12px] text-[#4d5156]">
              fivemcoach.com &rsaquo; blog &rsaquo; {slug || "your-slug"}
            </span>
          </span>
        </div>
        <p className="mt-1.5 truncate text-[17px] leading-snug text-[#1a0dab]">{truncatedTitle}</p>
        <p className="mt-1 text-[13px] leading-snug text-[#4d5156]">
          <span className="text-[#70757a]">{date} · </span>
          {truncatedDesc}
        </p>
      </div>
      <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1">
        <Hint hint={titleHint(metaTitle)} />
        <Hint hint={descriptionHint(metaDescription)} />
      </ul>
    </div>
  );
}

