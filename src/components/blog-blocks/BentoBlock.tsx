import type { BentoBlock as BentoBlockT } from "@/lib/blog-blocks/types";

// Proof & Layout — asymmetric feature tiles (design js/blocks.jsx BentoDemo).
// Server component: the ambient accent wash is CSS-only (no JS). Each tile may
// claim a wide/tall span; the first tile reads as the gradient hero tile.
// New CSS classes (integrator styles them): blk-bento, bento-tile, bento-hero,
// plus span/accent modifiers listed in the manifest.

export default function BentoBlock({ block }: { block: BentoBlockT }): React.ReactElement | null {
  const tiles = block.tiles?.filter((t) => t && t.title?.trim()) ?? [];
  if (tiles.length === 0) return null;

  return (
    <div className="blk-bento">
      {tiles.map((tile, i) => {
        const span = tile.span && tile.span !== "normal" ? ` bento-${tile.span}` : "";
        const accent = tile.accent ? ` bento-${tile.accent}` : "";
        const hero = i === 0 ? " bento-hero" : "";
        return (
          <div className={`bento-tile${hero}${span}${accent}`} key={i}>
            <div className="bento-title">{tile.title}</div>
            {tile.body && <p className="bento-body">{tile.body}</p>}
          </div>
        );
      })}
    </div>
  );
}

