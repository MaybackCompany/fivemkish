import type { HeroBlock as HeroBlockT } from "@/lib/blog-blocks/types";

// Centered article hero (design: Blog OS .art-hero). Kicker pill + display
// title + dek + optional wide cover breakout (design .art-cover). Server
// component — no interactivity.
export default function HeroBlock({ block }: { block: HeroBlockT }): React.JSX.Element {
  return (
    <>
      <header className="art-hero">
        {block.kicker && (
          <div className="kicker">
            <span className="bos-badge">{block.kicker}</span>
          </div>
        )}
        <h1>{block.title}</h1>
        {block.dek && <p className="dek">{block.dek}</p>}
      </header>
      {block.coverImage && (
        <div className="art-cover">
          {/* eslint-disable-next-line @next/next/no-img-element -- remote/admin URLs, explicit dims */}
          <img
            src={block.coverImage}
            alt={block.coverAlt ?? ""}
            width={1200}
            height={525}
            loading="lazy"
            decoding="async"
          />
        </div>
      )}
    </>
  );
}

