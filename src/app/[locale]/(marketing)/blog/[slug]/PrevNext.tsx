import Link from "next/link";
import { localePathPrefix } from "@/i18n/config";

// Previous / next article links (design: Blog OS). Neighbors are computed by
// the caller within the same content source (registry <-> registry, DB <-> DB)
// so the order is stable and predictable.

export interface PrevNextRef {
  slug: string;
  title: string;
}

export function PrevNext({
  locale,
  prev,
  next,
}: {
  locale: string;
  prev: PrevNextRef | null;
  next: PrevNextRef | null;
}) {
  if (!prev && !next) return null;
  return (
    <nav className="prevnext" aria-label="More guides">
      {prev ? (
        <Link href={`${localePathPrefix(locale)}/blog/${prev.slug}`} className="pn-card">
          <span className="k">Previous</span>
          <span className="t">{prev.title}</span>
        </Link>
      ) : (
        <span aria-hidden />
      )}
      {next ? (
        <Link href={`${localePathPrefix(locale)}/blog/${next.slug}`} className="pn-card next">
          <span className="k">Next</span>
          <span className="t">{next.title}</span>
        </Link>
      ) : (
        <span aria-hidden />
      )}
    </nav>
  );
}

