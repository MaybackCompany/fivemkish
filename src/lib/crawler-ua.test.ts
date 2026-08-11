import { describe, expect, it } from "vitest";
import { RETRIEVAL_BOTS } from "@/app/robots";
import { CRAWLER_UA as CRAWLER_UA_PATTERN } from "@/lib/crawler-ua";

/**
 * robots.ts and proxy.ts each keep their own idea of "this is a crawler", and
 * they must agree.
 *
 * A bot listed in RETRIEVAL_BOTS is explicitly invited to crawl the whole
 * public site. If proxy.ts does not ALSO recognise it, that bot:
 *   1. resolves a geo locale instead of the forced {en, EUR},
 *   2. receives Set-Cookie, making its responses uncacheable at the edge, and
 *   3. is exempt from the crawler locale-collapse (proxy.ts) — so it can index
 *      the thin duplicate /de, /pt-BR ... trees that the collapse exists to
 *      keep out of search results.
 *
 * `anthropic-ai` and `cohere-ai` sat in exactly that state until 2026-07-26:
 * neither matches `bot\b`, and `claudebot` does not cover `anthropic-ai`.
 * This test is what stops the two lists drifting apart again.
 */
describe("crawler UA coverage", () => {
  it("every RETRIEVAL_BOTS entry matches the proxy CRAWLER_UA regex", () => {
    const missed = RETRIEVAL_BOTS.filter((bot) => !CRAWLER_UA_PATTERN.test(bot));
    expect(missed).toEqual([]);
  });

  it("matches the real user-agent strings these bots send, not just their names", () => {
    // Name-only matching would pass while the live UA header still slipped
    // through, so assert against representative full UA strings.
    const userAgents = [
      "Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)",
      "Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko; compatible; GPTBot/1.1; +https://openai.com/gptbot)",
      "Mozilla/5.0 (compatible; ClaudeBot/1.0; +claudebot@anthropic.com)",
      "Mozilla/5.0 (compatible; PerplexityBot/1.0; +https://perplexity.ai/perplexitybot)",
      "anthropic-ai",
      "cohere-ai",
      "CCBot/2.0 (https://commoncrawl.org/faq/)",
      "Mozilla/5.0 (compatible; bingbot/2.0; +http://www.bing.com/bingbot.htm)",
    ];
    const missed = userAgents.filter((ua) => !CRAWLER_UA_PATTERN.test(ua));
    expect(missed).toEqual([]);
  });

  it("does not match ordinary browser user-agents", () => {
    // The collapse forces bots to /en. A false positive here would drag real
    // Spanish and French visitors off their localized pages.
    const humans = [
      "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
      "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.6 Safari/605.1.15",
      "Mozilla/5.0 (iPhone; CPU iPhone OS 17_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.6 Mobile/15E148 Safari/604.1",
    ];
    const matched = humans.filter((ua) => CRAWLER_UA_PATTERN.test(ua));
    expect(matched).toEqual([]);
  });
});

