import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { getPostBySlug, type BlogPost } from "@/content/blog/posts";
import { LAUNCH_READY_STATIC_SLUGS } from "@/lib/content-launch-policy";

function searchableCopy(post: BlogPost): string {
  return [
    post.title,
    post.description,
    post.excerpt,
    post.aiAnswerTarget,
    ...post.faq.flatMap((item) => [item.q, item.a]),
    renderToStaticMarkup(post.body()),
  ].join(" ");
}

function retainedPost(slug: string): BlogPost {
  const post = getPostBySlug(slug);
  expect(post, slug).toBeDefined();
  return post as BlogPost;
}

describe("retained article evidence wording", () => {
  it("describes the launch sequence as unmeasured operating guidance", () => {
    const copy = searchableCopy(retainedPost("7-day-fivem-server-launch-playbook"));

    expect(copy).toContain("not a measured success-rate claim");
    expect(copy).not.toMatch(
      /actually keep the players who show up|blank Tebex is a conversion killer|most FiveM servers die|every alternative order fail|single biggest predictor|kills most new servers|servers that survive their first month|prevents week-two churn|average survival-grade server|launch-week survival|locks in the next year|days 4.?7 compound|high quality|immediate RP breaker|tomorrow-you(?:'|&apos;)s ticket queue|reach Day 7 with zero Lua|VPS bought before the pitch is a pure cost burn/i,
    );
  });

  it("keeps the fix order diagnostic and avoids unsupported cost comparisons", () => {
    const copy = searchableCopy(retainedPost("fivem-server-fix-order-before-buying-scripts"));

    expect(copy).toMatch(/diagnostic (?:method|sequence)/i);
    expect(copy).not.toMatch(
      /exact blocker|actually broken|usually cost owners more than the script price|expensive mistake|support level that actually fits/i,
    );
  });

  it("does not present framework catalog size or migration effort as measured facts", () => {
    const copy = searchableCopy(retainedPost("qbcore-vs-qbox-vs-esx-framework-fit"));

    expect(copy).toContain("planning heuristics");
    expect(copy).not.toMatch(
      /largest (?:legacy|ready-made|overall) script catalog|most paid and free scripts target it first|migration cost is lower|high to leave|port with light adjustment|lower from QBCore/i,
    );
  });

  it("uses a quote-your-own-stack worksheet instead of unsourced market prices", () => {
    const copy = searchableCopy(retainedPost("how-much-does-a-fivem-server-cost"));

    expect(copy).toContain("planning heuristics, not a market-price dataset");
    expect(copy).not.toMatch(
      /EUR 15 to 60|market-range estimates|current-quote|commonly stretches across weeks|largest unbudgeted line|hosting is the smallest number|payroll line nobody budgets|spend less time firefighting|every euro in this guide/i,
    );
  });

  it("labels advertising advice as an unmeasured heuristic without acquisition outcomes", () => {
    const copy = searchableCopy(retainedPost("how-to-advertise-fivem-server"));

    expect(copy).toMatch(/unmeasured operating heuristic/i);
    expect(copy).not.toMatch(
      /channels? that compound|what compounds|compound(?:s|ing)? every week|retention rate worth amplifying|under two minutes|by day 7|500 to 5k followers|beat one big streamer|keep pulling players|pulling searches for months|borrowed trust|bring some launch-week traffic|low intent|churn faster|cold traffic (?:converts poorly|rarely survives)|same budget.+creator sponsorships|two to three clips|held for two months outperforms|consistency beats bursts|what we see work across member servers|every gap.+is churn|advertising is a multiplier/i,
    );
  });

  it("keeps monetization guidance to dated policy interpretation without business or enforcement predictions", () => {
    const copy = searchableCopy(retainedPost("fivem-monetization-rules"));

    expect(copy).toMatch(/plain-language (?:reading|interpretation)/i);
    expect(copy).toMatch(/not legal advice/i);
    expect(copy).not.toMatch(
      /most owners have never read|what happens to stores that guess wrong|selling power reliably costs more retention|standard practice on serious servers|in practice stores usually die|stores rarely die|power selling spikes once|bleeds the population|almost every store misses|typically delivered through asset escrow|has nothing to fear|charges back less|keeps compounding|competitors rebuild from zero|two independent hammers/i,
    );
  });

  it("keeps author identity canonical across every retained article", () => {
    for (const slug of LAUNCH_READY_STATIC_SLUGS) {
      const post = retainedPost(slug);
      expect(`${post.author.role} ${post.reviewedBy?.role ?? ""}`, slug).not.toMatch(
        /quasar|marketplace|tebex legend/i,
      );
      expect(searchableCopy(post), slug).not.toMatch(/academy member servers/i);
    }
  });

  it("does not turn the ZeroTrust relationship disclosure into adoption, ROI, or efficacy proof", () => {
    const copy = searchableCopy(retainedPost("best-fivem-anticheat-2026"));

    expect(copy).toContain("commercial relationship");
    expect(copy).not.toMatch(
      /most servers with real player counts|earns its cost back|catches what gets past everything else|almost every (?:one|conversation)|first executor menu|discord full of refund requests|every established server already knows|undoes months of work in a single night|cheat menus change constantly|cheating rarely announces itself|they tend to cluster|cheat developers actively target|two or more showing up in the same week|most owners skip|quality and support vary enormously|skipping any one.+leaves a gap|audit before launch catches it before players do|fit with the servers we help|team we already trust/i,
    );
  });

  it("keeps the public partnership announcement to disclosed, documented facts", () => {
    const copy = searchableCopy(retainedPost("fivemcoach-partners-with-zerotrust-anticheat"));

    expect(copy).toContain("Partnership disclosure");
    expect(copy).toContain("official documentation");
    expect(copy).not.toMatch(
      /FiveM Coach by Quasar|without stitching together vendors|moment real players show up|undo months|refund requests|real signal instead of guesswork|continuous updates|Georgia State RP|Nightfall RP|Vision V2|Riptide RP|Horizons RP|undone in a single night|almost every conversation|lives and breathes FiveM security|protection sits right beside it/i,
    );
  });

  it("keeps Resmon guidance conditional and avoids universal thresholds or fix-time claims", () => {
    const copy = searchableCopy(retainedPost("fix-fivem-server-lag-high-resmon-usage"));

    expect(copy).toContain("Measure before and after");
    expect(copy).not.toMatch(
      /almost always|under fifteen minutes|15-minute diagnosis|spend fifteen minutes|over 1 to 2 ms|over 5 ms|30 ms of work|usually resolves it in one session|persistent high tick time.+confirm|would be fine at|server feels fine at launch and sluggish months later|resources initialize in parallel|more often a client-side problem|idle cores cannot help|marginal at best|most common.+topic we see|every fix below should move|it did not help/i,
    );
  });
});
