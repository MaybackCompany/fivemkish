// Blog OS — FAQ accordion (Editorial). Server component (native disclosure).
// Reuses .blk-faq from blog-os.css: native <details>/<summary> with a rotating
// plus glyph (CSS ::after). First item open by default, matching the design.
import type { FaqBlock as FaqBlockT } from "@/lib/blog-blocks/types";

export default function FaqBlock({ block }: { block: FaqBlockT }) {
  return (
    <div className="blk-faq">
      {block.items.map((item, i) => (
        <details key={`${i}-${item.q}`} open={i === 0}>
          <summary>{item.q}</summary>
          <div className="a">{item.a}</div>
        </details>
      ))}
    </div>
  );
}

