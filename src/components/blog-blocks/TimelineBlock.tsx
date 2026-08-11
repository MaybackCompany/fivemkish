// Blog OS — vertical dated timeline (Editorial). Server component.
// New block: no existing CSS in blog-os.css. Semantic structure is an ordered
// list of milestones, each a marker dot on a vertical rail, a date eyebrow, a
// title, and optional detail. The integrator styles .blk-timeline and children.
import type { TimelineBlock as TimelineBlockT } from "@/lib/blog-blocks/types";

export default function TimelineBlock({ block }: { block: TimelineBlockT }) {
  return (
    <ol className="blk-timeline">
      {block.items.map((item, i) => (
        <li className="blk-timeline-item" key={`${i}-${item.title}`}>
          <span className="blk-timeline-dot" aria-hidden="true" />
          <div className="blk-timeline-body">
            <div className="blk-timeline-date">{item.date}</div>
            <div className="blk-timeline-title">{item.title}</div>
            {item.detail ? <div className="blk-timeline-detail">{item.detail}</div> : null}
          </div>
        </li>
      ))}
    </ol>
  );
}

