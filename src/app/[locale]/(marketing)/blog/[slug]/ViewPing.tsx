"use client";

import { useEffect } from "react";

// Fire-and-forget view counter ping. No UI; the endpoint rate-limits per
// IP+slug and silently ignores slugs that are not published DB articles.

export function ViewPing({ slug }: { slug: string }) {
  useEffect(() => {
    fetch("/api/blog/view", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ slug }),
      keepalive: true,
    }).catch(() => {});
  }, [slug]);

  return null;
}

