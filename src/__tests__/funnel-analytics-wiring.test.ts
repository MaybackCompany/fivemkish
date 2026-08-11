/**
 * T1.10 — the funnel events stay wired to their call sites.
 *
 * These four edits are one-line-deletable and their loss is silent: nothing
 * fails, no test goes red, the events simply stop arriving and the gap is only
 * noticed weeks later when someone asks a question the data can no longer
 * answer. That is exactly the failure mode the 60-90 day test cannot absorb,
 * because a missing week of attribution cannot be reconstructed afterwards.
 *
 * So this reads the call sites. It is a coarse instrument — it proves the wiring
 * is present, not that PostHog received anything. Confirming delivery needs the
 * PostHog project (owner task T0.6); until then this is the strongest check
 * available in-repo, and it is honest about which of the two it is.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, it, expect } from "vitest";

const ROOT = join(__dirname, "..");
const read = (rel: string): string => readFileSync(join(ROOT, rel), "utf8");

const QUIZ = "app/[locale]/quiz/QuizClient.tsx";
const CHECKOUT = "app/[locale]/checkout/CheckoutClient.tsx";
const CHECKUP = "components/checkup/ServerCheckup.tsx";
const XRAY_CTA = "app/[locale]/(marketing)/server-xray/XrayCta.tsx";
const HOME_V3_CTA = "components/home-v3/XrayOfferCta.tsx";
const XRAY_WALKTHROUGH = "components/home-v3/XrayWalkthrough.tsx";

describe("T1.10: funnel event wiring", () => {
  it("the quiz emits a per-question step event", () => {
    const src = read(QUIZ);
    expect(src).toContain('trackEvent("intake_step"');
    // Without these the event cannot locate a drop-off, which is its only job.
    const call = src.slice(src.indexOf('trackEvent("intake_step"'));
    expect(call).toContain("questionId");
    expect(call).toContain("step");
    expect(call).toContain("total");
  });

  it("begin_checkout carries the props that join it to the rest of the funnel", () => {
    const src = read(CHECKOUT);
    const call = src.slice(src.indexOf('trackEvent("begin_checkout"'));
    const body = call.slice(0, call.indexOf("});"));

    for (const prop of ["tier", "path", "source", "intakeId"]) {
      expect(body, `begin_checkout lost the "${prop}" property`).toContain(prop);
    }
  });

  it("begin_checkout sends a normalized tier, never raw URL text", () => {
    const src = read(CHECKOUT);
    const call = src.slice(src.indexOf('trackEvent("begin_checkout"'));
    const body = call.slice(0, call.indexOf("});"));

    // rawTier is attacker-controlled and unbounded; shipping it would shatter
    // the funnel into junk variants and make the tier breakdown meaningless.
    expect(body).toContain("tier: initialTier");
    expect(body).not.toContain("tier: rawTier");
  });

  it("the X-Ray CTA emits xray_checkout_clicked with the props that join the two spines", () => {
    // Phase 0 of the offer-lead plan: the quiz spine reports through
    // intake_checkout_clicked; the X-Ray spine must mirror it or the two can
    // never be compared, which is the entire point of the Phase-1 test.
    const src = read(XRAY_CTA);
    expect(src).toContain('trackEvent("xray_checkout_clicked"');
    const call = src.slice(src.indexOf('trackEvent("xray_checkout_clicked"'));
    for (const prop of ["source", "remaining"]) {
      expect(call, `xray_checkout_clicked lost the "${prop}" property`).toContain(prop);
    }
  });

  it("the gated home CTA keeps the X-Ray funnel event wired", () => {
    const src = read(HOME_V3_CTA);
    expect(src).toContain('trackEvent("xray_checkout_clicked"');
    for (const prop of ["source", "remaining"]) {
      expect(src).toContain(prop);
    }
  });

  it("the walkthrough reports the viewed step", () => {
    const src = read(XRAY_WALKTHROUGH);
    expect(src).toContain('trackEvent("xray_walkthrough_step"');
    expect(src).toContain("step:");
  });

  it("begin_checkout identifies WHICH product opened it", () => {
    // Without productId every one-time-product checkout is the same event and
    // an X-Ray checkout cannot be told apart from a dev-time pack. tier does
    // this job for subscriptions; product does it for one-time SKUs.
    const src = read(CHECKOUT);
    const call = src.slice(src.indexOf('trackEvent("begin_checkout"'));
    const body = call.slice(0, call.indexOf("});"));
    expect(body, 'begin_checkout lost the "product" property').toContain("product: productId");
  });

  it("the Checkup tags its checkout hand-off with source=checkup", () => {
    // Assert on the href template, not the file. The first version of this
    // test did `toContain("source=checkup")` over the whole source and passed
    // while the tag was deleted from the URL, because the comment above the
    // line explaining the tag also contains the string. A gate satisfied by
    // its own documentation is worse than no gate: it reports safety it does
    // not provide. Caught by deleting the tag and watching this stay green.
    const src = read(CHECKUP);
    const href = src.slice(src.indexOf("const checkoutHref ="));
    const template = href.slice(0, href.indexOf(";"));

    expect(template).toContain("source=checkup");
  });
});

