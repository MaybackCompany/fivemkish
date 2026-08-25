import Link from "next/link";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { processArticleBody } from "./article-body";

describe("static article body discovery", () => {
  it("keeps approved blog links and unwraps links to withheld articles", () => {
    const { node } = processArticleBody(
      <p>
        <Link href="/blog/best-fivem-anticheat-2026">Approved guide</Link>
        <Link href="/blog/fivem-server-hardware-requirements-by-player-count">
          Withheld guide
        </Link>
      </p>,
    );
    const html = renderToStaticMarkup(node);

    expect(html).toContain('href="/blog/best-fivem-anticheat-2026"');
    expect(html).not.toContain(
      'href="/blog/fivem-server-hardware-requirements-by-player-count"',
    );
    expect(html).toContain("Withheld guide");
  });
});
