"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import Image from "next/image";
import { useLocale } from "next-intl";
import { Menu, X } from "lucide-react";
import { NotificationDropdown } from "@/components/NotificationDropdown";
import { SearchDropdown } from "@/components/SearchDropdown";
import { ThemeToggle } from "@/components/ThemeToggle";
import { LocaleSwitcher } from "@/components/i18n/LocaleSwitcher";
import { UserAccountNav } from "@/components/account/UserAccountNav";
import { useUser } from "@/providers/UserProvider";
import { localizedPath } from "@/lib/member-navigation";
import { LoadingState } from "@/components/ui/LoadingState";
import { localePathPrefix } from "@/i18n/config";

// The full member tab bar (6 tabs, no overflow menu). Learning surfaces sit
// adjacent and value-first: "School" is the FiveM School written curriculum
// (/school), "Videos" is the course player catalog (/classroom), "Tools" is the
// canonical toolkit (/toolkit). Routes are unchanged — only the labels were
// clarified (Guides→School, Classroom→Videos) and the old More menu retired so
// Tools is directly reachable.
const PRIMARY_TABS = [
  { label: "Dashboard", href: "/dashboard" },
  { label: "School", href: "/school" },
  { label: "Videos", href: "/classroom" },
  { label: "Tools", href: "/toolkit" },
  { label: "Calendar", href: "/calendar" },
  { label: "Store", href: "/services" },
] as const;

function stripLocale(pathname: string): string {
  const [, maybeLocale, rest = ""] = pathname.match(/^\/([^/]+)(\/.*)?$/) ?? [];
  if (!maybeLocale || maybeLocale.length > 5) return pathname;
  return rest || "/";
}

function hrefMatches(activePath: string, href: string): boolean {
  return activePath === href || activePath.startsWith(href + "/");
}

// The single active tab is the most specific (longest) matching href, so a
// nested route like /classroom/my-course highlights Videos rather than any
// broader prefix. /toolkit lights Tools; /school and its sub-pages light School.
function bestMatchHref(activePath: string): string | null {
  let best: string | null = null;
  for (const tab of PRIMARY_TABS) {
    if (hrefMatches(activePath, tab.href) && (!best || tab.href.length > best.length)) {
      best = tab.href;
    }
  }
  return best;
}

interface NavbarProps {
  /** Height class for the in-flow spacer that reserves room under the fixed
   *  pill. Defaults to h-[78px]; the full-height classroom shell tucks tighter
   *  (h-[58px]) so the non-scrolling app view doesn't show a dead top band. */
  spacerClassName?: string;
  /** Max-width cap on the floating pill. Defaults to max-w-[1200px] (aligns
   *  with marketing content). Full-width app shells (classroom) pass
   *  max-w-none so the pill spans edge-to-edge and leaves no black corners. */
  pillMaxWidthClassName?: string;
  /** Render as a full-width SOLID bar flush to the top (no float, no blur,
   *  border-b separation) instead of the floating pill — for app shells like
   *  the classroom lesson view where the floating pill chrome interferes with
   *  the page's own toolbar. */
  flush?: boolean;
}

export function Navbar({
  spacerClassName = "h-[78px]",
  pillMaxWidthClassName = "max-w-[1200px]",
  flush = false,
}: NavbarProps = {}) {
  const pathname = usePathname();
  const locale = useLocale();
  const { user, loading: authLoading } = useUser();
  const authLoaded = !authLoading;
  const isSignedIn = Boolean(user?.user);
  const signInHref = `${localePathPrefix(locale)}/sign-in`;
  const signUpHref = `${localePathPrefix(locale)}/sign-up`;
  const activePath = stripLocale(pathname);
  const activeHref = bestMatchHref(activePath);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  // The drawer search has its own open state so its inline panel can expand
  // without the navbar handler closing the drawer it lives in.
  const [drawerSearchOpen, setDrawerSearchOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const selectedPath = user?.selectedPath ?? null;

  // Opening the anchored search panel closes the mobile drawer so the two
  // surfaces never overlap. Used by both navbar + drawer SearchDropdowns.
  const setSearchOpen = useCallback((open: boolean) => {
    setPaletteOpen(open);
    if (open) setMobileMenuOpen(false);
  }, []);

  // Close mobile menu on route change
  useEffect(() => {
    setMobileMenuOpen(false);
  }, [pathname]);

  // Tonal-Mono scope: the Navbar renders only on member/app surfaces (never
  // landing, checkout, or blog), so its presence marks the app shell. Flag
  // <html> so the scoped calm tokens in app-surface.css apply to the whole
  // member subtree. Cleared on unmount when leaving the app for those pages.
  useEffect(() => {
    const root = document.documentElement;
    root.dataset.surface = "app";
    return () => {
      delete root.dataset.surface;
    };
  }, []);

  // Scroll-aware glass: deepens the translucency once the user moves past the
  // floating bar (matches LandingNav's two-stage treatment).
  useEffect(() => {
    let frameId: number | undefined;
    function onScroll() {
      if (frameId !== undefined) return;
      frameId = window.requestAnimationFrame(() => {
        frameId = undefined;
        setScrolled(window.scrollY > 12);
      });
    }
    window.addEventListener("scroll", onScroll, { passive: true });
    onScroll();
    return () => {
      window.removeEventListener("scroll", onScroll);
      if (frameId !== undefined) {
        window.cancelAnimationFrame(frameId);
      }
    };
  }, []);

  // Lock body scroll while the mobile drawer is open
  useEffect(() => {
    document.body.style.overflow = mobileMenuOpen ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [mobileMenuOpen]);

  // Close mobile drawer on outside click
  useEffect(() => {
    if (!mobileMenuOpen) return;
    function handleOutsideClick(e: MouseEvent) {
      const target = e.target as Node;
      if (menuRef.current && !menuRef.current.contains(target)) {
        setMobileMenuOpen(false);
      }
    }
    document.addEventListener("mousedown", handleOutsideClick);
    return () => document.removeEventListener("mousedown", handleOutsideClick);
  }, [mobileMenuOpen]);

  // Close mobile drawer on Escape
  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") setMobileMenuOpen(false);
    }
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, []);

  // Global Cmd/Ctrl+K toggles the anchored search panel from anywhere in the
  // app shell. The SearchDropdown focuses its input when it opens.
  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && (e.key === "k" || e.key === "K")) {
        e.preventDefault();
        setPaletteOpen((prev) => !prev);
        setMobileMenuOpen(false);
      }
    }
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, []);

  // Collapse the drawer's inline search whenever the drawer itself closes.
  useEffect(() => {
    if (!mobileMenuOpen) setDrawerSearchOpen(false);
  }, [mobileMenuOpen]);

  // Matches LandingNav's apple-style frosted glass so the member shell and the
  // marketing nav read as ONE navbar (same colors, branding, style). Glass is
  // always on here (the bar floats over app content, never a transparent hero),
  // just deeper on scroll. No hard border — a faint 1px hairline ring + an inset
  // top highlight define the pill instead of the stark --border white line.
  const navBackground = scrolled
    ? "color-mix(in oklab, var(--background) 82%, transparent)"
    : "color-mix(in oklab, var(--background) 88%, transparent)";
  const navShadow = scrolled
    ? "0 12px 36px -16px rgba(0, 0, 0, 0.55), 0 0 0 1px color-mix(in oklab, var(--foreground) 7%, transparent), inset 0 1px 0 color-mix(in oklab, var(--foreground) 10%, transparent)"
    : "0 8px 24px -14px rgba(0, 0, 0, 0.40), 0 0 0 1px color-mix(in oklab, var(--foreground) 6%, transparent), inset 0 1px 0 color-mix(in oklab, var(--foreground) 9%, transparent)";

  // Two chromes: the default floating translucent pill, and a full-width SOLID
  // bar flush to the top (flush) for app shells (classroom) where the floating
  // pill overlaps the page's own toolbar.
  const wrapperClass = flush
    ? "brand-shell fixed inset-x-0 top-0 z-50"
    : `brand-shell fixed left-1/2 top-[14px] z-50 w-[calc(100%-28px)] ${pillMaxWidthClassName} -translate-x-1/2`;
  const navClass = flush
    ? "flex w-full items-center gap-3 rounded-none border-b border-border px-4 py-2 font-sans text-foreground"
    : "flex w-full items-center gap-3 rounded-[16px] px-3.5 py-2 font-sans text-foreground";
  const navStyle: React.CSSProperties = flush
    ? { background: "var(--surface)", transition: "background-color 300ms cubic-bezier(.16,1,.3,1)" }
    : {
        background: navBackground,
        boxShadow: navShadow,
        backdropFilter: "blur(22px) saturate(1.8)",
        WebkitBackdropFilter: "blur(22px) saturate(1.8)",
        transition:
          "background-color 300ms cubic-bezier(.16,1,.3,1), box-shadow 300ms ease, backdrop-filter 300ms ease",
      };

  return (
    <>
      <div className={wrapperClass}>
        <nav aria-label="Member navigation" className={navClass} style={navStyle}>
          {/* Logo + wordmark */}
          <Link
            href={localizedPath(locale, "/dashboard")}
            className="group flex shrink-0 items-center gap-2 pr-3 border-r border-border"
          >
            {/* Blue brand logo on a fixed dark tile — the mark has white cutouts
                that vanish on the cream light-mode bar, so the tile guarantees
                contrast in both themes. Tile color is tokenized (--logo-tile)
                so the cream theme warms it slightly while keeping it dark. */}
            <span className="inline-flex items-center justify-center rounded-lg bg-[var(--logo-tile)] px-2 py-1">
              <Image
                src="/logos/logoazul.webp"
                alt="FiveM Coach logo"
                width={708}
                height={452}
                className="h-6 w-auto transition-transform duration-200 group-hover:scale-105"
                priority
              />
            </span>
            <span className="hidden items-baseline gap-1.5 leading-none xl:flex">
              <span className="font-sans text-[15px] font-bold tracking-[-0.01em] text-foreground">
                FiveM Coach
              </span>
              <span className="text-[12px] font-medium text-muted-foreground">
                by Quasar
              </span>
            </span>
          </Link>

          {/* Desktop primary tabs — active pill replaces the clipped underline */}
          <div className="hidden flex-1 items-center gap-0.5 md:flex">
            {PRIMARY_TABS.map((tab) => {
              const isActive = tab.href === activeHref;
              return (
                <Link
                  key={tab.label}
                  href={localizedPath(locale, tab.href)}
                  aria-current={isActive ? "page" : undefined}
                  className={`relative whitespace-nowrap rounded-lg px-3 py-1.5 font-sans text-[13.5px] font-medium transition-[color,background-color] duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                    isActive
                      ? "bg-muted text-foreground"
                      : "text-muted-foreground hover:bg-muted hover:text-foreground"
                  }`}
                >
                  {tab.label}
                </Link>
              );
            })}
          </div>

          {/* Right cluster */}
          <div className="ml-auto flex shrink-0 items-center gap-1 sm:gap-2">
            {/* Global search — hidden below lg where the drawer carries it.
                The unified panel expands anchored beneath this input. */}
            <div className="hidden w-[200px] lg:block">
              <SearchDropdown
                open={paletteOpen}
                onOpenChange={setSearchOpen}
                selectedPath={selectedPath}
              />
            </div>
            {/* Language control. The member shell had none, so a visitor who
                landed on /es and then signed in had no way back to English
                without editing the URL. Renders nothing on pages with no
                translations (it derives from LOCALIZED_PATHS), so it costs
                nothing on the app surfaces that are English-only today. */}
            <div className="hidden md:block">
              <LocaleSwitcher />
            </div>
            <ThemeToggle size={36} />
            {!authLoaded ? (
              <div className="hidden md:block">
                <LoadingState size="inline" className="py-0" />
              </div>
            ) : isSignedIn ? (
              <>
                <div className="hidden md:block">
                  <NotificationDropdown />
                </div>
                <UserAccountNav />
              </>
            ) : (
              <>
                <Link
                  href={signInHref}
                  className="hidden items-center rounded-lg px-3 py-2 font-sans text-[13.5px] font-medium text-muted-foreground transition-[color,background-color] duration-200 hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent sm:inline-flex"
                >
                  Log in
                </Link>
                <Link
                  href={signUpHref}
                  className="inline-flex items-center rounded-xl bg-accent px-4 py-2 font-sans text-sm font-semibold text-accent-foreground transition-[transform,background-color] duration-200 hover:-translate-y-0.5 hover:bg-accent-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                >
                  Sign up
                </Link>
              </>
            )}

            {/* Mobile hamburger */}
            <button
              type="button"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              className="inline-flex h-10 w-10 cursor-pointer items-center justify-center rounded-lg text-muted-foreground transition-[color,background-color] duration-200 hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring md:hidden"
              aria-label={mobileMenuOpen ? "Close menu" : "Open menu"}
              aria-expanded={mobileMenuOpen}
            >
              {mobileMenuOpen ? <X size={20} /> : <Menu size={20} />}
            </button>
          </div>
        </nav>

        {/* Mobile drawer — anchored under the floating bar */}
        {mobileMenuOpen && (
          <div
            ref={menuRef}
            className="brand-shell mt-2 rounded-2xl border border-border p-4 backdrop-blur-xl md:hidden"
            style={{
              background: "color-mix(in oklab, var(--background) 97%, transparent)",
              boxShadow: "0 12px 40px rgba(0,0,0,0.22)",
            }}
          >
            <div className="mb-3">
              <SearchDropdown
                open={drawerSearchOpen}
                onOpenChange={setDrawerSearchOpen}
                selectedPath={selectedPath}
                variant="drawer"
              />
            </div>
            <nav aria-label="Mobile navigation" className="space-y-1">
              {PRIMARY_TABS.map((tab) => {
                const isActive = tab.href === activeHref;
                return (
                  <Link
                    key={tab.label}
                    href={localizedPath(locale, tab.href)}
                    onClick={() => setMobileMenuOpen(false)}
                    aria-current={isActive ? "page" : undefined}
                    className={`flex min-h-[44px] items-center rounded-lg px-3 text-base font-medium transition-[color,background-color] duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                      isActive
                        ? "bg-muted text-foreground"
                        : "text-muted-foreground hover:bg-muted hover:text-foreground"
                    }`}
                  >
                    {tab.label}
                  </Link>
                );
              })}
            </nav>
            <div className="my-3 border-t border-border" />
            {!authLoaded ? (
              <LoadingState size="inline" className="py-2" />
            ) : isSignedIn ? (
              <div className="flex items-center justify-between gap-3 rounded-xl border border-border px-3 py-2">
                <span className="text-sm font-semibold text-foreground">
                  Signed in
                </span>
                <UserAccountNav />
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-2">
                <Link
                  href={signInHref}
                  onClick={() => setMobileMenuOpen(false)}
                  className="rounded-xl border border-border px-4 py-2.5 text-center text-sm font-semibold text-foreground transition-[background-color] duration-200 hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  Log in
                </Link>
                <Link
                  href={signUpHref}
                  onClick={() => setMobileMenuOpen(false)}
                  className="rounded-xl bg-accent px-4 py-2.5 text-center text-sm font-semibold text-accent-foreground transition-[transform,background-color] duration-200 hover:-translate-y-0.5 hover:bg-accent-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  Sign up
                </Link>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Spacer so the floating bar doesn't overlap page content */}
      <div aria-hidden className={spacerClassName} />
    </>
  );
}

