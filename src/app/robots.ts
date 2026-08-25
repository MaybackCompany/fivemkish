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
  "Claude-SearchBot",
  "Claude-User",
  "Google-Extended",
  "Applebot",
  "Applebot-Extended",
  "CCBot",
  "anthropic-ai",
  "Amazonbot",
  "cohere-ai",
];

/** Convert the internal segment-prefix notation to real robots.txt semantics. */
function emittedRobotsDisallowRules(): string[] {
  return ROBOTS_BLOCKED_PATHS.flatMap((pattern) => {
    const isPrefix = pattern.endsWith("*");
    const root = isPrefix ? pattern.slice(0, -1) : pattern;
    return isPrefix
      ? [`${root}$`, `${root}?`, `${root}/`]
      : [`${root}$`, `${root}?`];
  });
}

export default function robots(): MetadataRoute.Robots {
  // A raw `/admin*` robots rule also matches `/administer`. Emit an anchored
  // root plus a slash-delimited descendant prefix to mirror route semantics.
  const disallow = emittedRobotsDisallowRules();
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
