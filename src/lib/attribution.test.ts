/**
 * T1.11 — attribution primitives.
 *
 * These are the functions every attribution number is derived from, so a
 * silent bug here does not throw: it just produces confidently wrong channel
 * credit for 90 days. Two of the cases below exist because the first draft of
 * sanitizeUtmValue was wrong in exactly that way.
 */
import { describe, it, expect } from "vitest";
import {
  buildFirstTouch,
  decodeFirstTouch,
  encodeFirstTouch,
  goDestination,
  isGoTarget,
  sanitizeUtmValue,
  firstTouchMetadata,
  parseFirstTouchMetadata,
  GO_TARGETS,
} from "./attribution";

const CTRL = String.fromCharCode(0);
const DEL = String.fromCharCode(127);

describe("sanitizeUtmValue", () => {
  it("keeps the punctuation that appears in real campaign names", () => {
    // Regression: the first version used the character class [<space>-<hyphen>],
    // which is a RANGE covering space through hyphen, so it silently ate
    // !"#$%&'()*+,- and spaces out of every campaign name. It looked like a
    // control-character strip and behaved like a censor.
    expect(sanitizeUtmValue("summer-sale_2026")).toBe("summer-sale_2026");
    expect(sanitizeUtmValue("black friday")).toBe("black friday");
    expect(sanitizeUtmValue("promo!+launch,2026")).toBe("promo!+launch,2026");
  });

  it("strips control characters, which would corrupt the cookie", () => {
    expect(sanitizeUtmValue(`disc${CTRL}ord`)).toBe("discord");
    expect(sanitizeUtmValue(`x${DEL}y`)).toBe("xy");
  });

  it("caps length so a hostile URL cannot bloat the cookie", () => {
    expect(sanitizeUtmValue("a".repeat(500))?.length).toBe(120);
  });

  it("treats empty and non-strings as absent", () => {
    expect(sanitizeUtmValue("   ")).toBeUndefined();
    expect(sanitizeUtmValue(null)).toBeUndefined();
    expect(sanitizeUtmValue(undefined)).toBeUndefined();
  });
});

describe("buildFirstTouch", () => {
  const url = (s: string) => new URL(s, "https://fivemcoach.com");

  it("reads UTM tags when present", () => {
    const t = buildFirstTouch(
      url("/en?utm_source=youtube&utm_medium=video&utm_campaign=xray"),
      null,
    );
    expect(t).toMatchObject({ source: "youtube", medium: "video", campaign: "xray" });
    expect(t?.ts).toBeTruthy();
  });

  it("falls back to the referring host, which is most real traffic", () => {
    // People share bare links far more often than tagged ones. Without this
    // fallback the majority of Discord and YouTube arrivals would be recorded
    // as "direct", which is the exact leak this task exists to close.
    const t = buildFirstTouch(url("/en"), "https://www.youtube.com/watch?v=abc");
    expect(t).toMatchObject({ source: "youtube.com", medium: "referral" });
  });

  it("does not treat our own site as a channel", () => {
    expect(buildFirstTouch(url("/en/pricing"), "https://fivemcoach.com/en")).toBeNull();
  });

  it("returns null for a genuinely direct visit, so it cannot overwrite a better touch", () => {
    expect(buildFirstTouch(url("/en"), null)).toBeNull();
  });

  it("survives a malformed Referer instead of storing garbage", () => {
    expect(buildFirstTouch(url("/en"), "not a url")).toBeNull();
  });
});

describe("first-touch cookie round trip", () => {
  it("encodes and decodes losslessly", () => {
    const t = { source: "youtube", medium: "referral", ts: "2026-08-06T00:00:00.000Z" };
    expect(decodeFirstTouch(encodeFirstTouch(t))).toEqual(t);
  });

  it("returns null on a corrupted cookie rather than throwing into the request", () => {
    expect(decodeFirstTouch("%%%not-json")).toBeNull();
    expect(decodeFirstTouch(encodeURIComponent('"a string"'))).toBeNull();
    expect(decodeFirstTouch(encodeURIComponent("[1,2]"))).toBeNull();
    expect(decodeFirstTouch(undefined)).toBeNull();
  });
});

describe("Stripe metadata round trip", () => {
  it("carries the channel through checkout and back", () => {
    const t = { source: "youtube", medium: "video", campaign: "xray", ts: "2026-08-06T10:00:00.000Z" };
    const meta = firstTouchMetadata(t);

    expect(Object.keys(meta)).toEqual(["utm"]);
    expect(parseFirstTouchMetadata(meta.utm)).toMatchObject({
      source: "youtube",
      medium: "video",
      campaign: "xray",
    });
  });

  it("sends nothing at all for direct traffic", () => {
    // An empty metadata key is noise in every Stripe export forever.
    expect(firstTouchMetadata(null)).toEqual({});
    expect(firstTouchMetadata({})).toEqual({});
  });

  it("stays under Stripe's 500-character value cap", () => {
    // Stripe rejects the whole call if any value exceeds it, which would fail
    // a payment over an analytics field. Truncating is the correct trade.
    const huge = firstTouchMetadata({ source: "a".repeat(200), campaign: "b".repeat(400) });
    expect(huge.utm.length).toBeLessThanOrEqual(500);
  });

  it("a truncated blob degrades to null instead of throwing in the webhook", () => {
    expect(parseFirstTouchMetadata('{"s":"youtu')).toBeNull();
    expect(parseFirstTouchMetadata(undefined)).toBeNull();
    expect(parseFirstTouchMetadata("{}")).toBeNull();
  });
});

describe("goDestination", () => {
  it("tags outbound links so the return trip can be matched", () => {
    const dest = new URL(goDestination("youtube"));
    expect(dest.searchParams.get("utm_source")).toBe("fivemcoach");
    expect(dest.searchParams.get("utm_campaign")).toBe("go_youtube");
  });

  it("supports the Instagram channel with its own campaign", () => {
    const dest = new URL(goDestination("instagram"));
    expect(dest.hostname).toBe("www.instagram.com");
    expect(dest.searchParams.get("utm_campaign")).toBe("go_instagram");
  });

  it("leaves Discord invites untagged, because query params break them", () => {
    expect(goDestination("discord")).not.toContain("utm_");
    expect(goDestination("discord")).toContain("discord.gg/");
  });

  it("every target resolves to an absolute https URL", () => {
    for (const t of GO_TARGETS) {
      expect(() => new URL(goDestination(t))).not.toThrow();
      expect(goDestination(t).startsWith("https://")).toBe(true);
    }
  });

  it("only known targets are accepted", () => {
    expect(isGoTarget("tebex")).toBe(true);
    expect(isGoTarget("evil")).toBe(false);
    // Prototype keys must not resolve as targets.
    expect(isGoTarget("constructor")).toBe(false);
    expect(isGoTarget("toString")).toBe(false);
  });
});
