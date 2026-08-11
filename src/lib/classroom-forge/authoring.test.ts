import { describe, expect, it } from "vitest";
import {
  buildLessonBlocksJson,
  buildTranscriptsJson,
  parseTranscriptToJson,
} from "@/lib/classroom-forge/authoring";

/**
 * These guard the two destructive round-trips the structured lesson editor could
 * otherwise cause: rewriting `blocksJson` (which holds imported QU course
 * content) and rewriting `transcriptsJson` (which holds authored timestamps and
 * translations) from form fields that cannot represent all of it.
 */

const QU_BLOCKS = JSON.stringify([
  { id: "hero", type: "lesson-hero", data: { title: "Imported lesson" } },
  { id: "steps", type: "step-group", data: { steps: [{ num: 1, body: "<p>Do the thing</p>" }] } },
  { id: "note", type: "callout", data: { style: "info", content: "Keep me" } },
  { id: "code1", type: "code", data: { language: "lua", code: "print('hi')" } },
]);

describe("buildLessonBlocksJson", () => {
  it("is a no-op when neither summary nor SOP is authored", () => {
    // The dangerous case: an admin opens an imported lesson and saves an
    // unrelated field. blocksJson must come back byte-identical.
    expect(buildLessonBlocksJson(QU_BLOCKS, "", "")).toBe(QU_BLOCKS);
    expect(buildLessonBlocksJson(QU_BLOCKS, "   ", "\n")).toBe(QU_BLOCKS);
  });

  it("preserves every non-owned block verbatim and in order when adding a summary", () => {
    const out = JSON.parse(buildLessonBlocksJson(QU_BLOCKS, "The gist", "")) as { id: string; type: string }[];
    expect(out.map((b) => b.type)).toEqual(["lesson-hero", "step-group", "callout", "code", "callout"]);
    expect(out.slice(0, 4)).toEqual(JSON.parse(QU_BLOCKS));
    expect(out[4]).toMatchObject({ type: "callout", data: { style: "summary", content: "The gist" } });
  });

  it("replaces its own summary/SOP callouts instead of duplicating them", () => {
    const once = buildLessonBlocksJson(QU_BLOCKS, "v1", "steps v1");
    const twice = buildLessonBlocksJson(once, "v2", "steps v2");
    const out = JSON.parse(twice) as { type: string; data: Record<string, unknown> }[];
    expect(out.filter((b) => b.data.style === "summary")).toHaveLength(1);
    expect(out.filter((b) => b.data.style === "sop")).toHaveLength(1);
    expect(out.find((b) => b.data.style === "summary")?.data.content).toBe("v2");
    // The foreign info callout must survive both round-trips.
    expect(out.find((b) => b.data.style === "info")?.data.content).toBe("Keep me");
  });

  it("tolerates malformed/empty stored blocks", () => {
    expect(JSON.parse(buildLessonBlocksJson("not json", "s", ""))).toHaveLength(1);
    expect(JSON.parse(buildLessonBlocksJson("[]", "s", ""))).toHaveLength(1);
  });
});

describe("parseTranscriptToJson", () => {
  it("returns empty string for blank input", () => {
    expect(parseTranscriptToJson("")).toBe("");
    expect(parseTranscriptToJson("   \n ")).toBe("");
  });

  it("stores plain text as a single untimed EN line", () => {
    expect(JSON.parse(parseTranscriptToJson("just some words"))).toEqual({
      EN: [{ t: "", text: "just some words" }],
    });
  });

  it("imports WebVTT cues with normalized start times", () => {
    const vtt = ["WEBVTT", "", "00:00:05.000 --> 00:00:07.000", "Hello there", "", "00:01:30.500 --> 00:01:33.000", "Second cue"].join("\n");
    expect(JSON.parse(parseTranscriptToJson(vtt))).toEqual({
      EN: [
        { t: "00:05", text: "Hello there" },
        { t: "01:30", text: "Second cue" },
      ],
    });
  });

  it("imports SRT (comma millis) and skips sequence numbers", () => {
    const srt = ["1", "00:00:05,000 --> 00:00:07,000", "First", "", "2", "01:02:03,000 --> 01:02:05,000", "Later"].join("\n");
    expect(JSON.parse(parseTranscriptToJson(srt))).toEqual({
      EN: [
        { t: "00:05", text: "First" },
        { t: "1:02:03", text: "Later" },
      ],
    });
  });
});

describe("buildTranscriptsJson", () => {
  const MULTI = JSON.stringify({
    EN: [{ t: "01:30", text: "English line" }],
    ES: [{ t: "01:30", text: "Linea espanola" }],
  });

  it("preserves other languages when the primary one is edited", () => {
    // Regression: the editor only shows ONE language as plain text, so a naive
    // rewrite dropped every translation.
    const out = JSON.parse(buildTranscriptsJson(MULTI, "New english")) as Record<string, unknown>;
    expect(Object.keys(out)).toEqual(["EN", "ES"]);
    expect(out.ES).toEqual([{ t: "01:30", text: "Linea espanola" }]);
    expect(out.EN).toEqual([{ t: "", text: "New english" }]);
  });

  it("drops only the primary language when its text is cleared", () => {
    const out = JSON.parse(buildTranscriptsJson(MULTI, "")) as Record<string, unknown>;
    expect(Object.keys(out)).toEqual(["ES"]);
  });

  it("returns empty string when clearing the only language", () => {
    expect(buildTranscriptsJson(JSON.stringify({ EN: [{ t: "", text: "x" }] }), "")).toBe("");
  });

  it("seeds EN when there was no stored transcript", () => {
    expect(JSON.parse(buildTranscriptsJson("", "fresh"))).toEqual({ EN: [{ t: "", text: "fresh" }] });
  });
});

