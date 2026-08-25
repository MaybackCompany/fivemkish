import { renderToStaticMarkup } from "react-dom/server";
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import SocialsPage from "@/app/[locale]/(marketing)/socials/page";

describe("socials public identity", () => {
  it("links external channels without asserting an unverified FiveMCoach/Quasar identity", async () => {
    const html = renderToStaticMarkup(
      await SocialsPage({ params: Promise.resolve({ locale: "en" }) }),
    );

    expect(html).not.toMatch(/team behind FiveMCoach and Quasar|official FiveMCoach channels/i);
    expect(html).toContain("External channel links are provided for context");
    expect(readFileSync("src/app/[locale]/(marketing)/socials/page.tsx", "utf8"))
      .toContain('prefetch={href.startsWith("/go/") ? false : undefined}');
  });
});
