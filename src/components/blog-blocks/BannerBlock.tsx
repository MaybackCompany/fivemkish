// Blog OS — slim inline offer banner (Conversion). Server component. A compact
// mid-article strip with offer copy and an optional CTA link. New CSS:
// .blk-banner (see manifest.newCssClasses).
import Link from "next/link";
import { Icon } from "@/components/blog-blocks/Icon";
import type { BannerBlock as BannerBlockT } from "@/lib/blog-blocks/types";

export default function BannerBlock({
  block,
  linkAllowed = true,
}: {
  block: BannerBlockT;
  linkAllowed?: boolean;
}) {
  return (
    <div className="blk-banner">
      <span className="bn-icon" aria-hidden="true">
        <Icon name="flag" size={15} />
      </span>
      <span className="bn-text">{block.text}</span>
      {block.href && block.label ?
        linkAllowed ? (
          <Link className="bn-cta" href={block.href}>
            {block.label}
            <Icon name="chevR" size={14} />
          </Link>
        ) : (
          <span>{block.label}</span>
        )
      : null}
    </div>
  );
}
