import type { ReactNode } from "react";

/**
 * Shared building blocks for the imported long-form article batch
 * (src/content/blog/posts/*.tsx). Mirrors the in-body components and author
 * personas defined inline in ../posts.tsx so every imported post renders with
 * the same Blog OS styling (blog-os.css, scoped under .blog-os).
 *
 * The BlogPost type stays canonical in ../posts.tsx; here we import it
 * type-only, so there is no runtime import cycle (posts.tsx imports the
 * IMPORTED_POSTS *value* from ./index; nothing here imports a value from
 * posts.tsx).
 */

export type { BlogPost } from "../posts";

export function PullQuote({ children }: { children: ReactNode }) {
  return (
    <blockquote className="blk-quote">
      <p>{children}</p>
    </blockquote>
  );
}

export function KeyFact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <aside className="blk-fact">
      <p className="lab">{label}</p>
      <p className="txt">{children}</p>
    </aside>
  );
}

/** Canonical blog author persona; matches BLOG_AUTHOR in ../posts.tsx. */
export const KISHI_AUTHOR = {
  name: "Kishi",
  role: "Co-Founder, Quasar Store · Lead Mentor, FiveM Coach by Quasar",
  url: "https://fivemcoach.com/about",
  image: "/landing-v2-assets/operators/kishi.webp",
} as const;

