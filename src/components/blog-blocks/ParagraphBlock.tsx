import type { ParagraphBlock as ParagraphBlockT } from "@/lib/blog-blocks/types";

// Rich text paragraph (design: serif .article-body prose). block.html is
// sanitized at the boundary (admin editor / migration) before storage, so it
// renders as inline HTML (bold/italic/links/inline code). Server component.
export default function ParagraphBlock({ block }: { block: ParagraphBlockT }): React.JSX.Element {
  return <div dangerouslySetInnerHTML={{ __html: block.html }} />;
}

