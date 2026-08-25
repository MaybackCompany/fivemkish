import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  PUBLIC_FOOTER_NAVIGATION,
  publicNavigationDestinations,
} from "@/lib/marketing-navigation";

const source = (path: string) => readFileSync(join(process.cwd(), path), "utf8");

const CORE_PRIMITIVES = [
  "src/components/ui/button.tsx",
  "src/components/ui/input.tsx",
  "src/components/ui/card.tsx",
  "src/components/ui/accordion.tsx",
  "src/components/ui/dialog.tsx",
  "src/components/ui/table.tsx",
  "src/components/ui/tabs.tsx",
  "src/components/ui/badge.tsx",
] as const;

describe("clean-launch design contract", () => {
  it("keeps core primitives semantic, focused, and free from raw color values", () => {
    for (const path of CORE_PRIMITIVES) {
      const contents = source(path);
      expect(contents, path).not.toMatch(/#[0-9a-f]{3,8}\b|rgba?\(/i);
      expect(contents, path).not.toContain("transition-all");
    }

    expect(source("src/components/ui/button.tsx")).toContain("focus-visible:ring");
    expect(source("src/components/ui/input.tsx")).toContain("aria-invalid");
    expect(source("src/components/ui/dialog.tsx")).toContain("DialogPrimitive.Close");
  });

  it("binds header and footer to the same canonical destination graph", () => {
    const header = source("src/components/header.tsx");
    const footer = source("src/components/landing-v3/LandingV3Footer.tsx");

    expect(header).toContain("PUBLIC_NAVIGATION");
    expect(footer).toContain("PUBLIC_FOOTER_NAVIGATION");
    expect(header).toContain("aria-current");
    expect(header).toContain("Escape");
    expect(header).toContain("document.body.style.overflow = 'hidden'");

    const footerDestinations = PUBLIC_FOOTER_NAVIGATION.flatMap((column) =>
      column.links.map((link) => link.href),
    );
    for (const destination of ["/product", "/solutions", "/plans", "/blog"]) {
      expect(publicNavigationDestinations()).toContain(destination);
      expect(footerDestinations).toContain(destination);
    }
  });

  it("uses the four intended shells without leaking the public footer into private surfaces", () => {
    expect(source("src/app/[locale]/(marketing)/layout.tsx")).toContain("fcm-marketing-scope");
    expect(source("src/app/[locale]/checkout/layout.tsx")).toContain("fcm-checkout-scope");
    expect(source("src/components/auth/AuthShell.tsx")).toContain("fcm-auth-scope");
    expect(source("src/components/account/MemberShell.tsx")).toContain("fcm-member-scope");
    expect(source("src/app/[locale]/admin/AdminShell.tsx")).toContain("fcm-admin-scope");

    for (const privateShell of [
      "src/app/[locale]/checkout/layout.tsx",
      "src/components/auth/AuthShell.tsx",
      "src/components/account/MemberShell.tsx",
      "src/app/[locale]/admin/AdminShell.tsx",
    ]) {
      expect(source(privateShell), privateShell).not.toContain("LandingV3Footer");
    }
  });

  it("locks authentication, checkout, Blog and article surfaces to the approved compositions", () => {
    const authShell = source("src/components/auth/AuthShell.tsx");
    const checkout = source("src/app/[locale]/checkout/CheckoutClient.tsx");
    const blog = source("src/app/[locale]/(marketing)/blog/page.tsx");
    const blogFour = source("src/components/blog-4.tsx");
    const article = source("src/components/blog/LibreArticleShell.tsx");

    expect(authShell).toContain('data-auth-template="login-blocks-5"');
    expect(authShell).toContain('data-auth-template="designmd-compact-checkout"');
    expect(authShell).toContain("grid min-h-dvh lg:grid-cols-5");
    expect(authShell).toContain("fixed inset-y-0 col-span-2 hidden w-2/5");
    expect(authShell).toContain("lg:col-span-3 lg:col-start-3 lg:p-12");
    expect(authShell).toContain("m-auto w-full max-w-xs");
    expect(authShell).toContain("photo-1762600749688-8dfc960d86c5");
    expect(authShell).toContain("mask-t-form-25% mask-t-to-60%");
    expect(authShell).not.toContain("HERO_TESTIMONIAL");
    expect(authShell).not.toContain('/images/fivemcoach-dark-background.jpg');
    expect(authShell).not.toContain("rounded-2xl border border-white/15 bg-black/35");
    expect(authShell).not.toContain('<Link\n      href={`${localePathPrefix(locale)}/`}\n      aria-label="FiveMCoach home"\n      data-theme="dark"');
    expect(checkout).toContain('variant="checkout"');
    expect(blog).toContain("import BlogFour");
    expect(blog).toContain("<BlogFour articles={allCards} />");
    expect(blogFour).toContain("Exact Tailark blog-blocks-4 composition");
    expect(blogFour).toContain('data-template="blog-blocks-4"');
    expect(article).toContain('data-template="grid-2-blog-article-one"');
    expect(article).toContain('className="grid-cols-[auto_1fr]"');
    expect(article).toContain("max-w-3xl p-6 lg:p-12");
  });

  it("defines reduced-motion and theme-aware public tokens", () => {
    const tokens = source("src/styles/marketing-tokens.css");
    expect(tokens).toContain("prefers-reduced-motion: reduce");
    expect(tokens).toContain('html[data-theme="light"] .fcm-marketing-scope');
    expect(tokens).toContain("--fcm-nav-surface");
    expect(tokens).toContain("--fcm-font-heading");
    expect(tokens).toContain("--fcm-font-body");
  });
});
