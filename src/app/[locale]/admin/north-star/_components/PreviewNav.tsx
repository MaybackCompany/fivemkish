"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const PREVIEW_LINKS = [
  { href: "/admin/north-star", label: "Control board" },
  { href: "/admin/north-star/server-owners", label: "Server owners" },
  { href: "/admin/north-star/developers", label: "Developers" },
  { href: "/admin/north-star/tebex-stores", label: "Tebex stores" },
  { href: "/admin/north-star/pricing", label: "Pricing fit" },
] as const;

function withoutLocale(pathname: string): string {
  return pathname.replace(/^\/(?:en|es|fr|de|pt-BR)(?=\/|$)/, "") || "/";
}

function roleAwarePricingContext(path: string): { href: string; label: string } {
  if (path.startsWith("/admin/north-star/tebex-stores")) {
    return {
      href: "/admin/north-star/pricing?path=store&help=advisory",
      label: "Find store fit",
    };
  }
  if (path.startsWith("/admin/north-star/developers")) {
    return {
      href: "/admin/north-star/pricing?path=developer&help=guided",
      label: "Find creator fit",
    };
  }
  if (path.startsWith("/admin/north-star/server-owners")) {
    return {
      href: "/admin/north-star/pricing?path=server&help=guided",
      label: "Find server fit",
    };
  }
  return { href: "/admin/north-star/pricing", label: "Find best fit" };
}

export function NorthStarPreviewNav() {
  const path = withoutLocale(usePathname() ?? "/admin/north-star");
  const pricingContext = roleAwarePricingContext(path);
  const isServerOwnerExperiment = path.startsWith(
    "/admin/north-star/server-owners",
  );
  const visibleLinks = isServerOwnerExperiment
    ? PREVIEW_LINKS.filter(
        ({ href }) =>
          href === "/admin/north-star" ||
          href === "/admin/north-star/server-owners",
      )
    : PREVIEW_LINKS;

  return (
    <nav className="ns-preview-nav" aria-label="North-star preview routes">
      <Link className="ns-preview-brand" href="/admin/north-star">
        <span className="ns-preview-brand-mark" aria-hidden="true">
          NS
        </span>
        <span>
          <strong>FiveMCoach</strong>
          <small>North-star suite</small>
        </span>
      </Link>

      <div className="ns-preview-nav-links">
        {visibleLinks.map((item) => {
          const active =
            item.href === "/admin/north-star" ? path === item.href : path.startsWith(item.href);

          return (
            <Link
              key={item.href}
              href={item.href}
              className="ns-preview-nav-link"
              aria-current={active ? "page" : undefined}
            >
              {item.label}
            </Link>
          );
        })}
      </div>

      {isServerOwnerExperiment ? (
        <span className="ns-preview-nav-action ns-preview-nav-state">
          Phase 1A focused test
        </span>
      ) : (
        <Link className="ns-preview-nav-action" href={pricingContext.href}>
          Preview action: {pricingContext.label}
        </Link>
      )}
    </nav>
  );
}

export function NorthStarPreviewSkipLink() {
  function focusPreviewContent() {
    requestAnimationFrame(() => {
      document.getElementById("north-star-preview-content")?.focus();
    });
  }

  return (
    <a
      className="ns-preview-skip"
      href="#north-star-preview-content"
      onClick={focusPreviewContent}
    >
      Skip preview navigation
    </a>
  );
}

