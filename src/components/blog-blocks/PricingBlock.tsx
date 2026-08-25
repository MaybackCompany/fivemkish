// Blog OS — pricing CTA (Conversion). Server component. Reuses
// .blk-pricing.beam from blog-os.css: a centered .pr-head (badge + heading +
// subtitle) over a three-up .tiers grid. Each .tier carries .nm name, .pr price
// with an optional <small> period, and a check-marked feature .ul; the featured
// tier adds .hot + a .flag ribbon. The .beam ring is opt-in via block.beam.
import type { PricingBlock as PricingBlockT } from "@/lib/blog-blocks/types";
import { publicOfferLabelForLegacyPlanLabel } from "@/lib/offer-pages";

export default function PricingBlock({ block }: { block: PricingBlockT }) {
  const className = block.beam === false ? "blk-pricing" : "blk-pricing beam";
  return (
    <div className={className}>
      {block.badge || block.heading || block.subtitle ? (
        <div className="pr-head">
          {block.badge ? <span className="bos-badge">{block.badge}</span> : null}
          {block.heading ? <h3>{block.heading}</h3> : null}
          {block.subtitle ? <p>{block.subtitle}</p> : null}
        </div>
      ) : null}
      <div className="tiers">
        {block.tiers.map((tier, i) => (
          <div className={tier.hot ? "tier hot" : "tier"} key={`${i}-${tier.name}`}>
            {tier.flag ? <span className="flag">{tier.flag}</span> : null}
            <span className="nm">{publicOfferLabelForLegacyPlanLabel(tier.name)}</span>
            <span className="pr">
              {tier.price}
              {tier.period ? <small> {tier.period}</small> : null}
            </span>
            <ul>
              {tier.features.map((f, j) => (
                <li key={`${j}-${f}`}>{f}</li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </div>
  );
}
