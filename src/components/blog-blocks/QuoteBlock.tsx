// Blog OS — pull quote (Editorial). Server component.
// Reuses .blk-quote from blog-os.css (accent bar, 24px italic serif, curly quotes
// supplied by `.blk-quote p::before/::after`, attribution in `.who`).
import type { QuoteBlock as QuoteBlockT } from "@/lib/blog-blocks/types";

export default function QuoteBlock({ block }: { block: QuoteBlockT }) {
  return (
    <blockquote className="blk-quote">
      <p>{block.text}</p>
      {block.who ? <span className="who">{block.who}</span> : null}
    </blockquote>
  );
}

