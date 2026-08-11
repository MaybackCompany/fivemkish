import type { ImageBlock as ImageBlockT } from "@/lib/blog-blocks/types";

// Inline figure (design: .article-body figure + figcaption). alt is required by
// the block model (editor enforces before publish). Server component.
export default function ImageBlock({ block }: { block: ImageBlockT }): React.JSX.Element {
  return (
    <figure>
      {/* eslint-disable-next-line @next/next/no-img-element -- remote/admin URLs, intrinsic sizing */}
      <img src={block.src} alt={block.alt} loading="lazy" decoding="async" />
      {block.caption && <figcaption>{block.caption}</figcaption>}
    </figure>
  );
}

