import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import AboutPage from "./page";

describe("about project team", () => {
  it("identifies Kishi, RED, and Cruze as project contributors without turning them into testimonials", async () => {
    const view = await AboutPage({ params: Promise.resolve({ locale: "en" }) });
    const html = renderToStaticMarkup(view);

    expect(html).toMatch(/Kishi/);
    expect(html).toMatch(/RED/);
    expect(html).toMatch(/Cruze/);
    expect(html).toContain("Creator, FiveM Lua GPT");
    expect(html).toContain("200K+ conversations");
    expect(html).not.toContain("200K+ users");
    expect(html).toContain("https://chatgpt.com/g/g-HYR0m63XK-fivem-lua-gpt");
  });
});
