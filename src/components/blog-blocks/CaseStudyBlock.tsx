import { Icon } from "@/components/blog-blocks/Icon";
import { Link } from "@/i18n/navigation";
import type { CaseStudyBlock as CaseStudyBlockT } from "@/lib/blog-blocks/types";

// Proof & Layout — case study card: headline result + metric stat + pull quote
// + optional link. Server component (no interactivity). External hrefs open in a
// new tab; in-app hrefs use the locale-aware Link so the path keeps its [locale]
// prefix. New CSS classes (integrator styles them): blk-casestudy, cs-metric,
// cs-result, cs-quote, cs-link.

function isExternal(href: string): boolean {
  return /^https?:\/\//.test(href);
}

export default function CaseStudyBlock({
  block,
  linkAllowed = true,
}: {
  block: CaseStudyBlockT;
  linkAllowed?: boolean;
}): React.ReactElement | null {
  const result = block.result?.trim();
  if (!result) return null;

  const href = block.href?.trim();
  const label = block.label?.trim() || "Read the case study";

  return (
    <figure className="blk-casestudy">
      {block.metric && <div className="cs-metric">{block.metric}</div>}
      <p className="cs-result">{result}</p>
      {block.quote && <blockquote className="cs-quote">&ldquo;{block.quote}&rdquo;</blockquote>}
      {href &&
        (linkAllowed ?
          isExternal(href) ? (
          <a className="cs-link" href={href} target="_blank" rel="noopener noreferrer">
            {label}
            <Icon name="external" size={14} />
          </a>
        ) : (
          <Link className="cs-link" href={href}>
            {label}
            <Icon name="chevR" size={14} />
          </Link>
        ) : (
          <span>{label}</span>
        ))}
    </figure>
  );
}
