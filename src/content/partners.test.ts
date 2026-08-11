import { describe, expect, it } from "vitest";
import { existsSync } from "node:fs";
import { join } from "node:path";
import {
  PARTNERS,
  partnerLinkRel,
  validatePartnerRegistry,
  type PartnerDefinition,
} from "./partners";

function clonePartners(): PartnerDefinition[] {
  return structuredClone(PARTNERS) as PartnerDefinition[];
}

describe("partner registry", () => {
  it("ships the reviewed v1 roster in stable alphabetical order", () => {
    expect(PARTNERS.map((partner) => partner.id)).toEqual([
      "fiveforge",
      "zerotrust",
    ]);
    expect(PARTNERS.every((partner) => partner.facts.length === 3)).toBe(true);
    expect(validatePartnerRegistry(PARTNERS)).toEqual([]);
    for (const partner of PARTNERS) {
      expect(
        existsSync(join(process.cwd(), "public", partner.logo.src.slice(1))),
        `${partner.name} logo must exist in public/`,
      ).toBe(true);
    }
    expect(
      PARTNERS[0].links.find((link) => link.href.endsWith("/partners"))?.kind,
    ).toBe("official");
  });

  it("derives crawler-safe rel values from the reviewed relationship", () => {
    expect(partnerLinkRel(PARTNERS[0])).toBe("noopener noreferrer");
    expect(partnerLinkRel(PARTNERS[1])).toBe(
      "noopener noreferrer sponsored",
    );
  });

  it("rejects duplicate ids, unapproved hosts, insecure URLs, and invalid review dates", () => {
    const partners = clonePartners();
    partners[1].id = partners[0].id;
    partners[0].links[0].href = "https://example.com/not-approved";
    partners[0].facts[0].sourceUrl = "http://five-forge.com/";
    partners[1].facts[0].checkedAt = "2026-99-42";

    expect(validatePartnerRegistry(partners)).toEqual(
      expect.arrayContaining([
        expect.stringContaining("duplicate partner id"),
        expect.stringContaining("approved host"),
        expect.stringContaining("HTTPS"),
        expect.stringContaining("review date"),
      ]),
    );
  });

  it("requires a visible disclosure and a local logo for every relationship", () => {
    const partners = clonePartners();
    partners[0].relationship.disclosure = "";
    partners[1].logo.src = "https://zerotrust-ac.net/logo.png";

    expect(validatePartnerRegistry(partners)).toEqual(
      expect.arrayContaining([
        expect.stringContaining("disclosure"),
        expect.stringContaining("local logo"),
      ]),
    );
  });

  it("rejects ids that are not safe lowercase URL fragments", () => {
    const partners = clonePartners();
    partners[0].id = "Five Forge";

    expect(validatePartnerRegistry(partners)).toEqual(
      expect.arrayContaining([expect.stringContaining("lowercase URL fragment")]),
    );
  });

  it("rejects protocol-relative and traversal paths disguised as local content", () => {
    const partners = clonePartners();
    partners[0].logo.src = "//evil.example/fiveforge.svg";
    partners[1].jointContent[0].href = ["/", "..", "/private/article"].join("");

    expect(validatePartnerRegistry(partners)).toEqual(
      expect.arrayContaining([
        expect.stringContaining("safe local logo path"),
        expect.stringContaining("safe local content path"),
      ]),
    );
  });
});

