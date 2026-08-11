import type { Heading3Block as Heading3BlockT } from "@/lib/blog-blocks/types";

// Sub-section heading (design: .article-body h3, scroll-margin for TOC jumps).
// The block id is the TOC anchor target. Server component.
export default function Heading3Block({ block }: { block: Heading3BlockT }): React.JSX.Element {
  return <h3 id={block.id}>{block.text}</h3>;
}

