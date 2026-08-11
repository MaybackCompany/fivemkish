import type { Heading2Block as Heading2BlockT } from "@/lib/blog-blocks/types";

// Section heading (design: .article-body h2, scroll-margin for TOC jumps). The
// block id is the TOC anchor target. Server component.
export default function Heading2Block({ block }: { block: Heading2BlockT }): React.JSX.Element {
  return <h2 id={block.id}>{block.text}</h2>;
}

