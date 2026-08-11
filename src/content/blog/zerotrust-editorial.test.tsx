import { renderToStaticMarkup } from "react-dom/server";
import { readFileSync } from "node:fs";
import path from "node:path";
import ts from "typescript";
import { describe, expect, it } from "vitest";
import {
  ZEROTRUST_PARTNER_CLICK_EVENT,
  zeroTrustPartnerClickProperties,
} from "@/lib/partner-analytics";
import { getPostBySlug } from "./posts";
import {
  ZEROTRUST_ANNOUNCEMENT_URL,
  ZEROTRUST_DOCS_URL,
  ZEROTRUST_LINK_REL,
  ZEROTRUST_PRODUCT_URL,
} from "@/lib/zerotrust";

function postMarkup(slug: string): string {
  const post = getPostBySlug(slug);
  if (!post) throw new Error(`Missing post: ${slug}`);
  return renderToStaticMarkup(post.body());
}

function zeroTrustAnchorRels(markup: string): string[][] {
  return [...markup.matchAll(/<a\b[^>]*href="https:\/\/zerotrust-ac\.net[^"]*"[^>]*>/g)].map(
    ([anchor]) => {
      const rel = anchor.match(/\brel="([^"]*)"/)?.[1] ?? "";
      return rel.split(/\s+/).filter(Boolean);
    },
  );
}

function sourceMountsJsxElement(source: string, tagName: string): boolean {
  const file = ts.createSourceFile(
    "page.tsx",
    source,
    ts.ScriptTarget.Latest,
    true,
    ts.ScriptKind.TSX,
  );
  let found = false;
  const visit = (node: ts.Node) => {
    if (
      (ts.isJsxOpeningElement(node) || ts.isJsxSelfClosingElement(node)) &&
      node.tagName.getText(file) === tagName
    ) {
      found = true;
      return;
    }
    ts.forEachChild(node, visit);
  };
  visit(file);
  return found;
}

describe("ZeroTrust editorial links and disclosures", () => {
  it("uses the English announcement and qualifies every partnership destination", () => {
    const post = getPostBySlug("fivemcoach-partners-with-zerotrust-anticheat");
    const markup = postMarkup("fivemcoach-partners-with-zerotrust-anticheat");

    expect(post).toBeDefined();
    expect(`${post?.metaTitle} | FiveM Coach`.length).toBeLessThanOrEqual(60);
    expect(post?.relatedLinks).toContainEqual({
      label: "Read ZeroTrust's announcement",
      href: ZEROTRUST_ANNOUNCEMENT_URL,
      rel: ZEROTRUST_LINK_REL,
      target: "_blank",
    });
    for (const link of post?.relatedLinks ?? []) {
      if (link.href.startsWith("https://zerotrust-ac.net/")) {
        expect(link.rel?.split(/\s+/)).toContain("sponsored");
      }
    }
    expect(markup).not.toContain("zerotrust-ac.net/es/");
    expect(markup).toContain("Partnership disclosure:");
    expect(markup.indexOf("Partnership disclosure:")).toBeLessThan(
      markup.indexOf(`href="${ZEROTRUST_PRODUCT_URL}"`),
    );
    expect(zeroTrustAnchorRels(markup).length).toBeGreaterThan(0);
    for (const rels of zeroTrustAnchorRels(markup)) {
      expect(rels).not.toContain("nofollow");
      expect(rels).toContain("sponsored");
    }
  });

  it("links the anticheat guide to both the product and its documentation", () => {
    const markup = postMarkup("best-fivem-anticheat-2026");

    expect(markup).toContain(`href="${ZEROTRUST_PRODUCT_URL}"`);
    expect(markup).toContain(`href="${ZEROTRUST_DOCS_URL}"`);
    expect(markup).toContain("Partnership disclosure:");
    expect(zeroTrustAnchorRels(markup).length).toBeGreaterThan(0);
    for (const rels of zeroTrustAnchorRels(markup)) {
      expect(rels).not.toContain("nofollow");
      expect(rels).toContain("sponsored");
    }
  });

  it("normalizes and qualifies supporting article links to the canonical product URL", () => {
    for (const slug of [
      "fastest-way-to-build-a-professional-fivem-server-2026",
      "how-to-make-a-fivem-server-2026",
    ]) {
      const markup = postMarkup(slug);
      expect(markup).toContain(`href="${ZEROTRUST_PRODUCT_URL}"`);
      expect(markup).not.toContain('href="https://zerotrust-ac.net/"');
      for (const rels of zeroTrustAnchorRels(markup)) {
        expect(rels).toContain("sponsored");
      }
    }
  });

  it("keeps the dedicated partner event mounted with its required dimensions", () => {
    const destination = new URL(ZEROTRUST_DOCS_URL);
    const properties = zeroTrustPartnerClickProperties({
      articleSlug: "best-fivem-anticheat-2026",
      locale: "en",
      placement: "article_body",
      destination,
      linkText: "installation and framework documentation",
    });
    const pageSource = readFileSync(
      path.join(
        process.cwd(),
        "src/app/[locale]/(marketing)/blog/[slug]/page.tsx",
      ),
      "utf8",
    );

    expect(ZEROTRUST_PARTNER_CLICK_EVENT).toBe("partner_zerotrust_click");
    expect(pageSource).toContain("rel={link.rel}");
    expect(pageSource).toContain("target={link.target}");
    expect(properties).toMatchObject({
      article_slug: "best-fivem-anticheat-2026",
      locale: "en",
      placement: "article_body",
      destination_type: "documentation",
      destination_url: ZEROTRUST_DOCS_URL,
    });
    expect(sourceMountsJsxElement(pageSource, "ZeroTrustOutboundTracker")).toBe(
      true,
    );
  });
});

