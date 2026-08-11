import type { GalleryBlock as GalleryBlockT } from "@/lib/blog-blocks/types";

// Image gallery (design: figure grid). layout "grid" (default) lays tiles in a
// responsive grid; "carousel" lays them in a horizontal scroll-snap rail (no
// autoplay — native scroll keeps it keyboard/touch accessible, so this stays a
// server component). Each tile is a <figure> with required alt + optional
// caption. New CSS: .blk-gallery (+ .grid / .carousel modifiers, .blk-gallery figure).
export default function GalleryBlock({ block }: { block: GalleryBlockT }): React.JSX.Element {
  const layout = block.layout ?? "grid";
  return (
    <div className={`blk-gallery ${layout}`} role="group" aria-label="Image gallery">
      {block.images.map((img, i) => (
        <figure key={`${img.src}-${i}`}>
          {/* eslint-disable-next-line @next/next/no-img-element -- remote/admin URLs, intrinsic sizing */}
          <img src={img.src} alt={img.alt} loading="lazy" decoding="async" />
          {img.caption && <figcaption>{img.caption}</figcaption>}
        </figure>
      ))}
    </div>
  );
}

