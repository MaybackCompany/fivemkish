import { describe, expect, it } from "vitest";

import {
  extractSource,
  getPlayableVideo,
  isTrustedVideoEmbedUrl,
  normalizeEmbedUrl,
  normalizeImageUrl,
  normalizeWebsiteEmbedUrl,
  parseSafeUrl,
  videoThumbnail,
} from "@/lib/classroom-forge/media";

describe("classroom media normalization", () => {
  it("extracts only the iframe source and decodes HTML ampersands", () => {
    expect(extractSource('<iframe src="https://www.youtube.com/embed/abc?x=1&amp;y=2" onload="bad()"></iframe>'))
      .toBe("https://www.youtube.com/embed/abc?x=1&y=2");
  });

  it("rejects executable and insecure remote protocols", () => {
    expect(parseSafeUrl("javascript:alert(1)")).toBeNull();
    expect(parseSafeUrl("data:text/html,<script>alert(1)</script>")).toBeNull();
    expect(parseSafeUrl("http://example.com/video.mp4")).toBeNull();
  });

  it("normalizes supported provider URLs for playback", () => {
    expect(normalizeEmbedUrl("https://youtu.be/M7lc1UVf-VE", true))
      .toBe("https://www.youtube-nocookie.com/embed/M7lc1UVf-VE?autoplay=1");
    expect(normalizeEmbedUrl("https://vimeo.com/12345"))
      .toBe("https://player.vimeo.com/video/12345");
    expect(normalizeEmbedUrl("https://www.loom.com/share/abc123"))
      .toBe("https://www.loom.com/embed/abc123");
    expect(normalizeEmbedUrl("https://loom.com/embed/abc123?sid=ignored"))
      .toBe("https://www.loom.com/embed/abc123");
    expect(normalizeEmbedUrl("https://www.youtube.com/watch?v=M7lc1UVf-VE&list=PL123&index=2&t=15"))
      .toBe("https://www.youtube-nocookie.com/embed/M7lc1UVf-VE?list=PL123&index=2&start=15");
    expect(normalizeEmbedUrl("https://www.youtube.com/playlist?list=PL123"))
      .toBe("https://www.youtube-nocookie.com/embed/videoseries?list=PL123");
  });

  it("keeps direct HTTPS videos native and creates a YouTube poster", () => {
    expect(getPlayableVideo("https://cdn.example.com/lesson.mp4")).toEqual({
      kind: "video",
      url: "https://cdn.example.com/lesson.mp4",
    });
    expect(videoThumbnail("https://www.youtube.com/watch?v=M7lc1UVf-VE")).toEqual({
      kind: "image",
      url: "https://i.ytimg.com/vi/M7lc1UVf-VE/hqdefault.jpg",
    });
    expect(getPlayableVideo("https://cdn.example.com/signed/playback?token=abc")).toEqual({
      kind: "video",
      url: "https://cdn.example.com/signed/playback?token=abc",
    });
  });

  it("allows only approved providers for video iframe playback", () => {
    expect(isTrustedVideoEmbedUrl("https://www.youtube-nocookie.com/embed/abc")).toBe(true);
    expect(isTrustedVideoEmbedUrl("https://player.vimeo.com/video/12345")).toBe(true);
    expect(isTrustedVideoEmbedUrl("https://www.loom.com/embed/abc123")).toBe(true);
    expect(isTrustedVideoEmbedUrl("https://tracker.example/embed/abc123")).toBe(false);
  });

  it("accepts sandboxable HTTPS website embeds and strips iframe markup", () => {
    expect(normalizeWebsiteEmbedUrl('<iframe src="https://docs.google.com/document/d/abc/preview" onload="alert(1)"></iframe>'))
      .toBe("https://docs.google.com/document/d/abc/preview");
    expect(normalizeWebsiteEmbedUrl("https://docs.fivem.net/docs/scripting-manual/introduction/"))
      .toBe("https://docs.fivem.net/docs/scripting-manual/introduction/");
    expect(normalizeWebsiteEmbedUrl("javascript:alert(1)")).toBe("");
    expect(normalizeWebsiteEmbedUrl("https://127.0.0.1/private-router")).toBe("");
  });

  it("allows site-relative image paths but not protocol-relative paths", () => {
    expect(normalizeImageUrl("/uploads/course-cover.webp")).toBe("/uploads/course-cover.webp");
    expect(normalizeImageUrl("//attacker.example/cover.webp")).toBe("");
  });
});

