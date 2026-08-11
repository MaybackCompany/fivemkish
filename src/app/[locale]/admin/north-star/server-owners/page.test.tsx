import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import NorthStarServerOwnersPage from "./page";

describe("protected Server Owner experiment route", () => {
  it("renders the focused diagnosis story and fictional X-Ray artifact", () => {
    const html = renderToStaticMarkup(<NorthStarServerOwnersPage />);

    expect(html).toContain("Stop guessing what to build, fix, or prioritize next.");
    expect(html).toContain("Get my Server X-Ray");
    expect(html).toContain("Fictional sample Server X-Ray");
    expect(html).toContain("Project Meridian (fictional)");
    expect(html).toContain("Illustrative test data only");
    expect(html.match(/<h1\b/g)).toHaveLength(1);
  });

  it("keeps the protected prototype disconnected from public conversion paths", () => {
    const html = renderToStaticMarkup(<NorthStarServerOwnersPage />);

    expect(html).not.toContain("/store/server-audit");
    expect(html).not.toContain("/checkout");
    expect(html).not.toContain("<form");
    expect(html).not.toContain("EUR 149");
    expect(html).not.toContain("AI entitlement hypothesis");
  });
});

