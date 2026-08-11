// Crawler user-agent detection, shared by the edge middleware and its test.
//
// EDGE-SAFE / DEPENDENCY-FREE, same contract as public-routes.ts: src/proxy.ts
// runs in the Next.js Edge middleware runtime, so this module must export PLAIN
// DATA only — no imports at all. It also has to be importable from vitest,
// which is why it does not live in proxy.ts (importing that pulls next-intl's
// middleware, which cannot resolve `next/server` outside Next).
//
// CONTRACT: every entry in RETRIEVAL_BOTS (src/app/robots.ts) must match this
// regex. A bot we invite in robots.txt but do not recognise here resolves a geo
// locale instead of the forced {en, EUR}, receives Set-Cookie (making its
// response uncacheable at the edge), and is EXEMPT from the crawler
// locale-collapse — i.e. free to index the thin duplicate locale trees the
// collapse exists to suppress. `anthropic-ai` and `cohere-ai` were in exactly
// that state until 2026-07-26: neither matches `bot\b`, and `claudebot` does
// not cover `anthropic-ai`.
//
// src/lib/crawler-ua.test.ts asserts the two lists agree, against full UA
// strings rather than bot names, and that real browsers do NOT match (a false
// positive would drag Spanish and French visitors off their localized pages).
export const CRAWLER_UA =
  /bot\b|crawl|spider|slurp|googlebot|bingbot|gptbot|oai-searchbot|chatgpt-user|perplexity|claudebot|anthropic-ai|cohere-ai|google-extended|applebot|ccbot|bytespider|amazonbot|facebookexternalhit|embedly|telegrambot|whatsapp|discordbot/i;

