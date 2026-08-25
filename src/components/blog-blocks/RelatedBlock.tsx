import { Link } from "@/i18n/navigation";
import type { RelatedBlock as RelatedBlockT } from "@/lib/blog-blocks/types";

// Proof & Layout — "Read this next" grid of related article links. Server
// component. Reuses the already-styled .related-* classes from blog-os.css.
// Links go to /[locale]/blog/<slug> via the locale-aware Link (auto-prefixes
// the active locale). When no explicit slugs are provided, renders nothing —
// auto same-category resolution is the renderer's job, not this presentational
// block.

const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

function titleFromSlug(slug: string): string {
  const words = slug.split("-").filter(Boolean);
  return words.map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(" ");
}

export default function RelatedBlock({
  block,
  isHrefAllowed,
}: {
  block: RelatedBlockT;
  isHrefAllowed?: (href: string) => boolean;
}): React.ReactElement | null {
  const slugs = (block.slugs ?? [])
    .map((s) => (typeof s === "string" ? s.trim().toLowerCase() : ""))
    .filter((s) => SLUG_RE.test(s))
    .filter((s) => !isHrefAllowed || isHrefAllowed(`/blog/${s}`))
    .slice(0, 6);

  if (slugs.length === 0) return null;

  return (
    <section className="related" aria-label="Related articles">
      <h2 className="related-head">Read this next</h2>
      <div className={`related-grid${slugs.length >= 3 ? " cols3" : ""}`}>
        {slugs.map((slug) => (
          <Link className="related-card" href={`/blog/${slug}`} key={slug}>
            <span className="t">{titleFromSlug(slug)}</span>
          </Link>
        ))}
      </div>
    </section>
  );
}
