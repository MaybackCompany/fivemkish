// Blog OS — numbered steps with connector rail (Editorial). Server component.
// Reuses .blk-steps from blog-os.css: numbered .n circles joined by a vertical
// line (.step::before), each with a .t title and .d detail.
import type { StepsBlock as StepsBlockT } from "@/lib/blog-blocks/types";

export default function StepsBlock({ block }: { block: StepsBlockT }) {
  return (
    <div className="blk-steps">
      {block.items.map((step, i) => (
        <div className="step" key={`${i}-${step.t}`}>
          <span className="n">{i + 1}</span>
          <div>
            <div className="t">{step.t}</div>
            <div className="d">{step.d}</div>
          </div>
        </div>
      ))}
    </div>
  );
}

