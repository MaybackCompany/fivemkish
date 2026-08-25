import { describe, expect, it } from "vitest";
import {
  PUBLIC_NAVIGATION,
  publicNavigationDestinations,
} from "./marketing-navigation";

describe("canonical public navigation", () => {
  it("exposes the approved desktop and mobile hierarchy", () => {
    expect(PUBLIC_NAVIGATION.map((group) => group.label)).toEqual([
      "Product",
      "Solutions",
      "Plans",
      "Company",
      "Blog",
    ]);

    expect(PUBLIC_NAVIGATION[0]?.links.map((link) => link.href)).toEqual([
      "/product",
      "/#method",
      "/school",
      "/blog/7-day-fivem-server-launch-playbook",
    ]);
    expect(PUBLIC_NAVIGATION[1]?.links.map((link) => link.href)).toEqual([
      "/solutions",
      "/for/server-owners",
      "/for/developers",
      "/for/tebex-sellers",
      "/for/existing-servers",
      "/services",
    ]);
    expect(PUBLIC_NAVIGATION[2]?.links.map((link) => link.href)).toEqual([
      "/plans",
      "/plans/membership",
      "/plans/vip",
      "/plans/enterprise",
    ]);
    expect(PUBLIC_NAVIGATION[3]?.links.map((link) => link.href)).toEqual([
      "/about",
      "/authors",
      "/partners",
      "/careers",
      "/socials",
      "/customer-stories",
      "/affiliates",
      "/contact",
    ]);
    expect(PUBLIC_NAVIGATION[4]).toMatchObject({ href: "/blog", links: [] });
    expect(PUBLIC_NAVIGATION[0]?.links.find((link) => link.icon === "ai")).toMatchObject({
      label: "How FiveMCoach works",
      description: "See the paths, guidance, and implementation options",
    });
    expect(PUBLIC_NAVIGATION[2]?.links.find((link) => link.icon === "membership")?.description).not.toMatch(/\bAI\b/);
  });

  it("provides unique destinations for shared header/footer/link checks", () => {
    const destinations = publicNavigationDestinations();
    expect(destinations).toContain("/product");
    expect(destinations).toContain("/solutions");
    expect(destinations).toContain("/plans");
    expect(new Set(destinations).size).toBe(destinations.length);
  });

  it("does not promise customer outcomes when consented story evidence is unavailable", () => {
    const stories = PUBLIC_NAVIGATION.flatMap((group) => group.links).find(
      (link) => link.href === "/customer-stories",
    );

    expect(stories?.description).toMatch(/evidence policy|consented stories/i);
    expect(stories?.description).not.toMatch(/members say|changed|results|approved testimonials/i);
  });
});
