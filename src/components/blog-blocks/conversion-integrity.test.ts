import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const read = (file: string) =>
  readFileSync(join(process.cwd(), "src/components/blog-blocks", file), "utf8");

describe("inline blog conversion wiring", () => {
  it("threads articleSlug into both inline capture components", () => {
    const renderer = read("BlockRenderer.tsx");
    const leadMagnet = read("LeadMagnetBlock.tsx");
    const newsletter = read("NewsletterBlock.tsx");

    expect(renderer).toContain(
      "<LeadMagnetBlock block={block} articleSlug={articleSlug} />",
    );
    expect(renderer).toContain(
      "<NewsletterBlock block={block} articleSlug={articleSlug} />",
    );
    expect(leadMagnet).toContain("...(articleSlug ? { articleSlug } : {})");
    expect(newsletter).toContain("...(articleSlug ? { articleSlug } : {})");
  });

  it("keeps lead-magnet marketing consent controlled and optional", () => {
    const leadMagnet = read("LeadMagnetBlock.tsx");

    expect(leadMagnet).toContain("checked={consent}");
    expect(leadMagnet).toContain("setConsent(event.target.checked)");
    expect(leadMagnet).toContain("marketingConsent: consent");
    expect(leadMagnet).toContain('disabled={state === "busy"}');
    expect(leadMagnet).not.toMatch(/type="checkbox"[\s\S]{0,240}?required/);
    expect(leadMagnet).not.toContain("defaultChecked");
  });

  it("reads UTM metadata only after analytics consent", () => {
    const leadMagnet = read("LeadMagnetBlock.tsx");

    expect(leadMagnet).toContain("hasAnalyticsConsent");
    expect(leadMagnet).toMatch(
      /function readUtm[\s\S]*?if \(!hasAnalyticsConsent\(\)\) return \{\}/,
    );
  });
});
