import type { MetadataRoute } from "next";
// Crawler disallow list. Canonical source in the shared route registry so it
// stays in sync with the proxy auth-wall + sitemap emission. Uses the
// hard-block subset — NOT the full PRIVATE_PATHS: noindexed-but-loadable pages
// must stay fetchable or Google never sees their noindex (see
// ROBOTS_BLOCKED_PATHS in public-routes.ts for the split rationale).
import { ROBOTS_BLOCKED_PATHS } from "@/lib/public-routes";

const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL ?? "https://fivemcoach.com").replace(/\/$/, "");

// Search and retrieval user-agents we explicitly allow. B46a: GPTBot and
// Google-Extended are invited too — GEO/AI-citation visibility is a goal, so we
// let the AI crawlers index public pages (private paths stay blocked for all).
// Exported so src/proxy.test.ts can assert RETRIEVAL_BOTS is a subset of the
// proxy's CRAWLER_UA regex. Inviting a bot here that the proxy does not
// recognise leaves it exempt from the locale collapse (see proxy.ts).
export const RETRIEVAL_BOTS = [
  "Googlebot",
  "Bingbot",
  "ChatGPT-User",
  "OAI-SearchBot",
  "GPTBot",
  "PerplexityBot",
  "Perplexity-User",
  "ClaudeBot",
  "Google-Extended",
  "Applebot-Extended",
  "CCBot",
  "anthropic-ai",
  "Amazonbot",
  "cohere-ai",
];

export default function robots(): MetadataRoute.Robots {
  // Copy to a mutable array (registry exports readonly).
  const disallow = [...ROBOTS_BLOCKED_PATHS];
  const rules: MetadataRoute.Robots["rules"] = [
    {
      userAgent: "*",
      allow: "/",
      disallow,
    },
    ...RETRIEVAL_BOTS.map((bot) => ({
      userAgent: bot,
      allow: "/",
      disallow,
    })),
  ];

  return {
    rules,
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}

