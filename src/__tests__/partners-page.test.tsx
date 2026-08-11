import { readFileSync } from "node:fs";
import { join } from "node:path";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import PartnersPage, {
  dynamic,
  generateMetadata,
  revalidate,
} from "@/app/[locale]/(marketing)/partners/page";
import { PARTNERS } from "@/content/partners";
import { DISCORD_INVITE_URL } from "@/lib/brand";
import { COMPANY_LINKS, MORE_LINKS } from "@/lib/marketing-navigation";
import {
  CACHEABLE_CONTENT_PREFIXES,
  LOCALIZED_PATHS,
  PRIVATE_PATHS,
  STATIC_SITEMAP_PAGES,
  isPublicPagePath,
} from "@/lib/public-routes";
import { SITE_URL } from "@/lib/seo-meta";

const TITLE = "FiveM Coach Partners | FiveM Tools & Teams";
const DESCRIPTION =
  "Meet FiveForge and ZeroTrust, the FiveM tools and teams FiveM Coach works with to help server owners create assets and protect live servers.";

async function pageMarkup(locale = "en") {
  return renderToStaticMarkup(
    await PartnersPage({ params: Promise.resolve({ locale }) }),
  );
}

function article(markup: string, id: string): string {
  return (
    markup.match(new RegExp(`<article\\b[^>]*id="${id}"[\\s\\S]*?</article>`))?.[0] ??
    ""
  );
}

function anchorTags(markup: string): string[] {
  return markup.match(/<a\b[^>]*>/g) ?? [];
}

function attribute(tag: string, name: string): string {
  return tag.match(new RegExp(`\\b${name}="([^"]*)"`))?.[1] ?? "";
}

describe("partners page", () => {
  it("renders two complete, source-backed dossiers with disclosures before links", async () => {
    const markup = await pageMarkup();

    expect(markup.match(/<h1\b/g)).toHaveLength(1);
    expect(markup.match(/<article\b/g)).toHaveLength(2);
    expect(markup.indexOf('id="fiveforge"')).toBeLessThan(
      markup.indexOf('id="zerotrust"'),
    );

    for (const partner of PARTNERS) {
      const dossier = article(markup, partner.id);
      expect(dossier).not.toBe("");
      expect(dossier).toContain(partner.relationship.disclosure);
      expect(dossier.indexOf(partner.relationship.disclosure)).toBeLessThan(
        dossier.indexOf("<a "),
      );
      for (const fact of partner.facts) {
        expect(dossier).toContain(fact.value);
        expect(dossier).toContain(fact.label);
        expect(dossier).toContain(`href="${fact.sourceUrl}"`);
      }
      for (const link of partner.links) {
        expect(dossier).toContain(`href="${link.href}"`);
      }
    }

    expect(article(markup, "fiveforge")).not.toContain(
      "Work we published together",
    );
    expect(article(markup, "zerotrust")).toContain(
      "Work we published together",
    );
    expect(markup).toContain(`href="${DISCORD_INVITE_URL}"`);
    expect(markup).toContain("Talk partnerships on Discord");
  });

  it("qualifies editorial and sponsored destinations without redirect wrappers", async () => {
    const markup = await pageMarkup();

    for (const partner of PARTNERS) {
      const expectedRels =
        partner.relationship.classification === "sponsored"
          ? ["noopener", "noreferrer", "sponsored"]
          : ["noopener", "noreferrer"];
      const externalAnchors = anchorTags(article(markup, partner.id)).filter((tag) =>
        attribute(tag, "href").startsWith("https://"),
      );

      expect(externalAnchors.length).toBeGreaterThan(0);
      for (const tag of externalAnchors) {
        const rels = attribute(tag, "rel").split(/\s+/).filter(Boolean);
        expect(rels).toEqual(expect.arrayContaining(expectedRels));
        if (partner.relationship.classification === "editorial") {
          expect(rels).not.toContain("sponsored");
        }
        expect(attribute(tag, "href")).not.toContain("/go/");
      }
    }
  });

  it("emits only the factual breadcrumb and visible-roster ItemList schemas", async () => {
    const markup = await pageMarkup();
    const schemas = [
      ...markup.matchAll(
        /<script[^>]*type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/g,
      ),
    ].map((match) => JSON.parse(match[1]) as Record<string, unknown>);

    expect(schemas.some((schema) => schema["@type"] === "BreadcrumbList")).toBe(true);
    const itemList = schemas.find((schema) => schema["@type"] === "ItemList");
    expect(itemList).toMatchObject({
      numberOfItems: 2,
      itemListElement: [
        expect.objectContaining({ name: "FiveForge" }),
        expect.objectContaining({ name: "ZeroTrust" }),
      ],
    });
    expect(markup).not.toContain('"@type":"ProfilePage"');
  });

  it("uses one bare English canonical for every locale fallback", async () => {
    const canonical = `${SITE_URL}/partners`;
    for (const locale of ["en", "de"]) {
      const metadata = await generateMetadata({
        params: Promise.resolve({ locale }),
      });
      expect(metadata.title).toBe(TITLE);
      expect(metadata.description).toBe(DESCRIPTION);
      expect(metadata.alternates).toEqual({
        canonical,
        languages: { "en-US": canonical, "x-default": canonical },
      });
    }
    expect(dynamic).toBe("force-static");
    expect(revalidate).toBe(3600);
  });

  it("is public, cacheable, discoverable, and internally linked", () => {
    expect(isPublicPagePath("/partners")).toBe(true);
    expect(CACHEABLE_CONTENT_PREFIXES).toContain("/partners");
    expect(STATIC_SITEMAP_PAGES).toContainEqual({
      path: "/partners",
      changeFrequency: "monthly",
      priority: 0.65,
    });
    expect(Object.hasOwn(LOCALIZED_PATHS, "/partners")).toBe(false);
    expect(PRIVATE_PATHS).not.toContain("/partners");

    expect(MORE_LINKS).toContainEqual({
      href: "/partners",
      key: "partners",
      descKey: "partnersDesc",
    });
    expect(COMPANY_LINKS).toContainEqual({
      label: "Partners",
      href: "/partners",
    });
  });

  it("pins the canonical page in both AI discovery resources", () => {
    for (const file of ["public/llms.txt", "public/llms-full.txt"]) {
      const content = readFileSync(join(process.cwd(), file), "utf8");
      expect(content).toContain("Partners");
      expect(content).toContain("https://fivemcoach.com/partners");
    }
  });
});

