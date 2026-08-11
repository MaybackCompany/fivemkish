import type { Block, Heading2Block, Heading3Block, TocBlock as TocBlockT } from "@/lib/blog-blocks/types";

// In-body table of contents (design: Blog OS .toc-inline collapsible). Anchors
// resolve to h2/h3 block ids in the same article, matching the editor's TOC
// anchor contract. Server component — the <details> toggle is native HTML.
//
// The dispatcher passes the full block list so the TOC can enumerate headings;
// if it is unavailable the block renders its title only.
export default function TocBlock({
  block,
  blocks = [],
}: {
  block: TocBlockT;
  blocks?: Block[];
}): React.JSX.Element | null {
  const headings = blocks.filter(
    (b): b is Heading2Block | Heading3Block => b.type === "h2" || b.type === "h3",
  );
  if (headings.length === 0) return null;

  return (
    <details className="toc-inline" open>
      <summary>{block.title ?? "On this page"}</summary>
      <nav aria-label={block.title ?? "On this page"}>
        {headings.map((h) => (
          <a key={h.id} href={`#${h.id}`} className={h.type === "h3" ? "lvl3" : undefined}>
            {h.text}
          </a>
        ))}
      </nav>
    </details>
  );
}

