/* eslint-disable @next/next/no-img-element */

import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { ToolIcon } from "./ToolIcon";

vi.mock("next/image", () => ({
  default: ({ alt = "", ...props }: React.ImgHTMLAttributes<HTMLImageElement>) => (
    <img alt={alt} {...props} />
  ),
}));

describe("ToolIcon brand contrast", () => {
  it("renders light and dark ESX marks for theme-aware surfaces", () => {
    const html = renderToStaticMarkup(
      <ToolIcon iconKey="Server" name="ESX" url="https://esx-framework.org" />,
    );

    expect(html).toContain("/logos/brands/esx-black.png");
    expect(html).toContain("dark:hidden");
    expect(html).toContain("/logos/brands/esx-white.png");
    expect(html).toContain("dark:block");
  });

  it("renders only the dark mark for an intentionally dark surface", () => {
    const html = renderToStaticMarkup(
      <ToolIcon iconKey="Server" name="ESX" url="https://esx-framework.org" onDark />,
    );

    expect(html).not.toContain("/logos/brands/esx-black.png");
    expect(html).toContain("/logos/brands/esx-white.png");
  });
});
