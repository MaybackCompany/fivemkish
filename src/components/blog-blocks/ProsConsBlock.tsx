// Blog OS — pros and cons verdict (Conversion). Server component. Two columns:
// pros (check icons) and cons (x icons), each with a heading. New CSS:
// .blk-proscons (see manifest.newCssClasses).
import { Icon } from "@/components/blog-blocks/Icon";
import type { ProsConsBlock as ProsConsBlockT } from "@/lib/blog-blocks/types";

export default function ProsConsBlock({ block }: { block: ProsConsBlockT }) {
  return (
    <div className="blk-proscons">
      <div className="pc-col pros">
        <div className="pc-head">{block.prosTitle ?? "Pros"}</div>
        <ul>
          {block.pros.map((item, i) => (
            <li key={`${i}-${item}`}>
              <span className="pc-mark" aria-hidden="true">
                <Icon name="check" size={14} />
              </span>
              <span>{item}</span>
            </li>
          ))}
        </ul>
      </div>
      <div className="pc-col cons">
        <div className="pc-head">{block.consTitle ?? "Cons"}</div>
        <ul>
          {block.cons.map((item, i) => (
            <li key={`${i}-${item}`}>
              <span className="pc-mark" aria-hidden="true">
                <Icon name="x" size={14} />
              </span>
              <span>{item}</span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

