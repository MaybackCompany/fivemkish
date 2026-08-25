import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/db", () => ({
  db: { testimonial: { findMany: vi.fn(async () => []) } },
}));

import CustomerStoriesPage from "./page";

describe("customer stories", () => {
  it("renders the owner-approved static stories when no database stories exist", async () => {
    const view = await CustomerStoriesPage({
      params: Promise.resolve({ locale: "en" }),
    });
    const html = renderToStaticMarkup(view);

    expect(html).not.toContain("No customer story is published until its exact wording and display consent are on record.");
    expect(html).toContain('data-evidence-id="testimonial-reem"');
    expect(html).toContain('data-evidence-id="testimonial-teelee"');
    expect(html).toContain('data-evidence-id="testimonial-tom"');
    expect(html).toContain('data-evidence-id="testimonial-brice"');
    expect(html).toContain("Historical review · Elite is now VIP");
    expect(html).toMatch(/ReemExtreme|TeeLee|Tom/);
    expect(html).not.toContain(
      "/blog/how-to-become-a-fivem-developer-reem-case-study",
    );
  });
});
