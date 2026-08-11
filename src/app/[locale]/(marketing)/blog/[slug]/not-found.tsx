import "../blog-os.css";

import Link from "next/link";

// Blog-scoped 404 (design: Blog OS). Renders inside the marketing shell when
// a slug matches neither the static registry nor a published DB article.
// No locale param is available here; middleware localizes the bare paths.

export default function BlogPostNotFound() {
  return (
    <div className="blog-os min-h-screen">
      <main id="main-content" className="aurora">
        <div className="bos-404">
          <p className="code">404 · GUIDE NOT FOUND</p>
          <h1>This guide does not exist.</h1>
          <p>
            The link may be old, or the article was unpublished. Every live guide is on
            the blog index.
          </p>
          <div className="row">
            <Link href="/blog" className="bos-btn primary">
              Browse all guides
            </Link>
            <Link href="/" className="bos-btn">
              Back to home
            </Link>
          </div>
        </div>
      </main>
    </div>
  );
}

