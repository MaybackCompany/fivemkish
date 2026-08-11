// Blog OS — before / after comparison (Editorial). Server component.
// New block: no existing CSS in blog-os.css. Two labelled columns of bullet
// items; the "before" column marks items with an x glyph, the "after" column
// with a check, reinforcing the contrast. Integrator styles .blk-beforeafter.
import { Icon } from "@/components/blog-blocks/Icon";
import type { BeforeAfterBlock as BeforeAfterBlockT } from "@/lib/blog-blocks/types";

export default function BeforeAfterBlock({ block }: { block: BeforeAfterBlockT }) {
  return (
    <div className="blk-beforeafter">
      <div className="blk-beforeafter-col blk-beforeafter-before">
        <div className="blk-beforeafter-label">{block.before.label}</div>
        <ul>
          {block.before.items.map((item, i) => (
            <li key={`b-${i}`}>
              <span className="blk-beforeafter-mark" aria-hidden="true">
                <Icon name="x" size={14} />
              </span>
              {item}
            </li>
          ))}
        </ul>
      </div>
      <div className="blk-beforeafter-col blk-beforeafter-after">
        <div className="blk-beforeafter-label">{block.after.label}</div>
        <ul>
          {block.after.items.map((item, i) => (
            <li key={`a-${i}`}>
              <span className="blk-beforeafter-mark" aria-hidden="true">
                <Icon name="check" size={14} />
              </span>
              {item}
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

