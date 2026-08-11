// Blog OS — tone callout (Editorial). Server component.
// Reuses .blk-callout + tone modifier (info|warn|ok) from blog-os.css. Leading
// alert icon tinted to the tone token, optional uppercase .ttl, then body text.
import { Icon } from "@/components/blog-blocks/Icon";
import type { CalloutBlock as CalloutBlockT } from "@/lib/blog-blocks/types";

export default function CalloutBlock({ block }: { block: CalloutBlockT }) {
  return (
    <div className={`blk-callout ${block.tone}`}>
      <span style={{ marginTop: 2, color: `var(--bos-${block.tone})`, flex: "none" }}>
        <Icon name="alert" size={16} />
      </span>
      <div>
        {block.title ? <div className="ttl">{block.title}</div> : null}
        {block.text}
      </div>
    </div>
  );
}

