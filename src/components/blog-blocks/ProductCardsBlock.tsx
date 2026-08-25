// Blog OS — product feature cards (Conversion). Server component. A 2-3 up grid
// of product tiles; each tile shows an optional badge, title, price, blurb, and
// an optional CTA link. New CSS: .blk-productcards (see manifest.newCssClasses).
import Link from "next/link";
import { Icon } from "@/components/blog-blocks/Icon";
import type { ProductCardsBlock as ProductCardsBlockT } from "@/lib/blog-blocks/types";

export default function ProductCardsBlock({
  block,
  isHrefAllowed,
}: {
  block: ProductCardsBlockT;
  isHrefAllowed?: (href: string) => boolean;
}) {
  return (
    <div className="blk-productcards" data-count={block.items.length}>
      {block.items.map((item, i) => (
        <div className="pc-card" key={`${i}-${item.title}`}>
          {item.badge ? <span className="pc-badge">{item.badge}</span> : null}
          <div className="pc-title">{item.title}</div>
          {item.price ? <div className="pc-price">{item.price}</div> : null}
          {item.desc ? <p className="pc-desc">{item.desc}</p> : null}
          {item.href ?
            !isHrefAllowed || isHrefAllowed(item.href) ? (
              <Link className="pc-cta" href={item.href}>
                View details
                <Icon name="chevR" size={14} />
              </Link>
            ) : (
              <span>View details</span>
            )
          : null}
        </div>
      ))}
    </div>
  );
}
