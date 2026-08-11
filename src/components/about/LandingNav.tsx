"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import dynamic from "next/dynamic";
import Link from "next/link";
import Image from "next/image";
import { usePathname, useRouter } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { ArrowDownRight, ChevronDown, Menu, X, MoreHorizontal } from "lucide-react";
import { UserAccountNav } from "@/components/account/UserAccountNav";
import { useUser } from "@/providers/UserProvider";
import { localizedPath, memberRoutes } from "@/lib/member-navigation";
import { LoadingState } from "@/components/ui/LoadingState";
import { LocaleSwitcher } from "@/components/i18n/LocaleSwitcher";
import { localePathPrefix } from "@/i18n/config";
import { MORE_LINKS } from "@/lib/marketing-navigation";

const ThemeToggle = dynamic(() => import("@/components/ThemeToggle").then(m => m.ThemeToggle), { ssr: false });

/* ──────────────────────────────────────────────────────────────
   LandingNav, landing-v2 floating glass nav

   Restyled to match the .qnav pattern from landing-v2:
   - Floating bar (top:14px, max-w 1180px, rounded 14px)
   - Glass: color-mix translucency over --background
   - Geist drives both font-sans + font-display
   - Orange CTA (bg-accent) with subtle glow
   - Cyan trust accents via text-brand inside dropdown icons
   - Portal dropdowns escape the floating wrapper's clipping
   - Both dark + light modes resolve through the design token bridge
     (bg-background / text-foreground / bg-accent / etc.)
   ────────────────────────────────────────────────────────────── */

/* Conversion-first nav: the six destinations that best explain, educate, and
   convert a public visitor. Editorial and partner links remain under More. */
const NAV_LINKS = [
  { href: "/services", key: "services" },
  { href: "/pricing", key: "pricing" },
  { href: "/hire-fivem-developer", key: "hireDeveloper" },
  { href: "/custom-fivem-scripts", key: "customScripts" },
  { href: "/learn", key: "learn" },
  { href: "/tools", key: "tools" },
] as const;

/* MORE_LINKS audit (logged-out landing visitor):
   KEEP — Start here (de-orphan funnel, own SEO + breadcrumb JSON-LD),
   About (E-E-A-T authority), Results (proof / testimonials), Services
   (/services, real commerce surface), Compatibility (ESX/QBCore/QBox SEO hub),
   Contact (support + trust).
   CUT — Community: /community is the members-only build floor (member Navbar,
   DB feed, robots: noindex). No value for a logged-out visitor and zero SEO. */
/* ────────── Portal dropdown ────────── */
function PortalDropdown({
  anchorRef,
  open,
  onClose,
  align = "left",
  children,
  width = 288,
}: {
  anchorRef: React.RefObject<HTMLElement | null>;
  open: boolean;
  onClose: () => void;
  align?: "left" | "right";
  width?: number;
  children: React.ReactNode;
}) {
  const [pos, setPos] = useState<{ top: number; left?: number; right?: number } | null>(null);
  const panelRef = useRef<HTMLDivElement>(null);

  // Recompute position on open / scroll / resize
  useLayoutEffect(() => {
    if (!open || !anchorRef.current) {
      return;
    }
    let frameId: number | undefined;
    function compute() {
      const el = anchorRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      if (align === "left") {
        setPos({ top: rect.bottom + 12, left: rect.left });
      } else {
        setPos({ top: rect.bottom + 12, right: window.innerWidth - rect.right });
      }
    }
    function scheduleCompute() {
      if (frameId !== undefined) return;
      frameId = window.requestAnimationFrame(() => {
        frameId = undefined;
        compute();
      });
    }
    compute();
    window.addEventListener("scroll", scheduleCompute, { passive: true });
    window.addEventListener("resize", scheduleCompute);
    return () => {
      window.removeEventListener("scroll", scheduleCompute);
      window.removeEventListener("resize", scheduleCompute);
      if (frameId !== undefined) {
        window.cancelAnimationFrame(frameId);
      }
    };
  }, [open, anchorRef, align]);

  // Close on click outside the anchor + panel
  useEffect(() => {
    if (!open) return;
    function onDocPointer(e: MouseEvent) {
      const target = e.target as Node;
      if (anchorRef.current?.contains(target) || panelRef.current?.contains(target)) {
        return;
      }
      onClose();
    }
    document.addEventListener("mousedown", onDocPointer);
    return () => document.removeEventListener("mousedown", onDocPointer);
  }, [open, anchorRef, onClose]);

  if (!open || !pos || typeof document === "undefined") return null;

  return createPortal(
    <div
      ref={panelRef}
      style={{
        position: "fixed",
        top: pos.top,
        left: pos.left,
        right: pos.right,
        width,
        zIndex: 70,
      }}
      className="rounded-xl border border-border bg-popover/95 text-popover-foreground backdrop-blur-sm p-2 shadow-[0_12px_40px_rgba(0,0,0,0.18)] animate-in fade-in slide-in-from-top-2 duration-200"
    >
      {children}
    </div>,
    document.body,
  );
}

/* ────────── Hover/click controlled dropdown trigger ────────── */
function NavDropdown({
  label,
  children,
  ariaLabel,
  align = "left",
  width = 288,
  iconOnly = false,
}: {
  label?: string;
  ariaLabel?: string;
  align?: "left" | "right";
  width?: number;
  iconOnly?: boolean;
  children: (close: () => void) => React.ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const btnRef = useRef<HTMLButtonElement>(null);
  const closeTimer = useRef<NodeJS.Timeout | null>(null);

  function handleEnter() {
    if (closeTimer.current) clearTimeout(closeTimer.current);
    setOpen(true);
  }
  function handleLeave() {
    closeTimer.current = setTimeout(() => setOpen(false), 150);
  }

  return (
    <div
      className="relative"
      onMouseEnter={handleEnter}
      onMouseLeave={handleLeave}
    >
      <button
        ref={btnRef}
        type="button"
        aria-expanded={open}
        aria-label={ariaLabel}
        onClick={() => setOpen((v) => !v)}
        className={`flex items-center gap-1 px-3 py-2 rounded-lg font-sans text-[13.5px] font-medium whitespace-nowrap transition-[color,background-color] duration-200 ${
          open
            ? "text-foreground bg-muted"
            : "text-muted-foreground hover:text-foreground hover:bg-muted"
        }`}
      >
        {iconOnly ? (
          <MoreHorizontal className="h-4 w-4" />
        ) : (
          <>
            {label}
            <ChevronDown className={`h-3.5 w-3.5 transition-transform duration-200 ${open ? "rotate-180" : ""}`} />
          </>
        )}
      </button>
      <PortalDropdown
        anchorRef={btnRef}
        open={open}
        onClose={() => setOpen(false)}
        align={align}
        width={width}
      >
        <div onMouseEnter={handleEnter} onMouseLeave={handleLeave}>
          {children(() => setOpen(false))}
        </div>
      </PortalDropdown>
    </div>
  );
}

interface LandingNavProps {
  /**
   * "floating" (default) = the marketing glass pill that materializes on scroll.
   * "flush" = a full-width solid app-shell bar (top:0, no float/blur/radius) for
   * authed surfaces like the classroom, where a floating pill collided with the
   * lesson toolbar. Same content (logo, links, theme, account) either way.
   */
  variant?: "floating" | "flush";
}

export function LandingNav({ variant = "floating" }: LandingNavProps = {}) {
  const t = useTranslations("nav");
  const tn = useTranslations("landingNav");
  const locale = useLocale();
  // Hash anchors (#pricing, #process) only exist on the landing page; on every
  // other marketing route they must navigate home first.
  const pathname = usePathname();
  const onLanding = pathname === "/" || pathname === `${localePathPrefix(locale) || "/"}` || pathname === `${localePathPrefix(locale)}/`;
  const hashHref = (hash: string) => (onLanding ? hash : localizedPath(locale, `/${hash}`));
  const { user, loading: authLoading } = useUser();
  const authLoaded = !authLoading;
  const isSignedIn = Boolean(user?.user);
  const signInHref = `${localePathPrefix(locale)}/sign-in`;
  const signUpHref = `${localePathPrefix(locale)}/sign-up`;
  const router = useRouter();
  const warmAuthRoutes = () => {
    router.prefetch(signInHref);
    router.prefetch(signUpHref);
  };
  const [scrolled, setScrolled] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  // Flush app-shell bar never floats/shrinks; force the non-scrolled visuals.
  const flush = variant === "flush";
  const compact = flush ? false : scrolled;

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

  useEffect(() => {
    if (mobileOpen) {
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = "";
    }
    return () => {
      document.body.style.overflow = "";
    };
  }, [mobileOpen]);

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") setMobileOpen(false);
    }
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, []);

  // Seamless at the top (transparent, blends into the hero), then materializes
  // into the full glass nav as you scroll — slow + premium, not a hard snap.
  // Seamless + borderless over the hero, then materializes into a premium
  // floating glass pill on scroll. No hard 1px border (it rendered as a white
  // box-line around the bar); the pill is defined by deep-soft float shadow +
  // a faint inset top hairline (light catching the glass edge) instead.
  // Apple-style frosted glass: heavy blur + saturation over a translucent
  // surface, an ambient (not harsh) float shadow, and a single ultra-faint
  // 1px hairline ring (7% foreground — NOT the stark --border that read as a
  // white box) plus an inset top highlight where light catches the glass edge.
  const navBackground = flush
    ? "var(--background)"
    : scrolled
      ? "color-mix(in oklab, var(--background) 80%, transparent)"
      : "transparent";
  const navShadow = flush
    ? "none"
    : scrolled
      ? "0 12px 36px -16px rgba(0, 0, 0, 0.55), 0 0 0 1px color-mix(in oklab, var(--foreground) 7%, transparent), inset 0 1px 0 color-mix(in oklab, var(--foreground) 10%, transparent)"
      : "none";
  const navBorder = "transparent";
  const navBlur = flush ? "blur(0px)" : scrolled ? "blur(22px) saturate(1.8)" : "blur(0px)";
  const mobileDrawerLinkClass =
    "brand-shell-link flex items-center min-h-[44px] px-3 text-base font-medium rounded-lg transition-[color,background-color] duration-200 hover:bg-muted";
  const mobileDrawerLabelClass =
    "brand-shell-label px-3 text-[10px] font-semibold uppercase tracking-normal mb-1";

  return (
    <>
      <div className="lnav-scrim" aria-hidden="true" />
      <div
        className={
          flush
            ? "brand-shell fixed inset-x-0 top-0 z-50 w-full"
            : "brand-shell fixed left-1/2 z-50 w-[calc(100%-28px)] -translate-x-1/2"
        }
        style={
          flush
            ? { top: "var(--promobar-h, 0px)" }
            : {
                // Sits 14px below the promo ticker when one is shown (var set by
                // SiteBannerBar; defaults to 0 so the nav stays at 14px otherwise).
                top: "calc(var(--promobar-h, 0px) + 14px)",
                // Inverse shrink: roomy at the top of the hero, then compacts into a
                // tighter pill on scroll. Floor is 1100 (not the old 980) because the
                // logged-out cluster needs ~1070 at xl; 980 clipped the CTA. Now that
                // the CTA is the short "Join now", 1100 keeps a visible width change
                // while never overflowing. Padding, radius, logo scale and glass below
                // amplify the compaction.
                maxWidth: scrolled ? 1100 : 1200,
                transition: "max-width 550ms cubic-bezier(.16,1,.3,1), top 200ms ease",
              }
        }
      >
        <nav
          aria-label={tn("primary")}
          className="flex w-full items-center justify-between gap-3 border font-sans text-foreground"
          style={{
            background: navBackground,
            boxShadow: navShadow,
            borderColor: navBorder,
            // Flush bar reads as an app header via a single bottom hairline.
            borderBottomColor: flush ? "var(--border)" : navBorder,
            backdropFilter: navBlur,
            WebkitBackdropFilter: navBlur,
            paddingBlock: flush ? 10 : scrolled ? 9 : 14,
            paddingInline: flush ? 18 : scrolled ? 18 : 22,
            borderRadius: flush ? 0 : scrolled ? 18 : 22,
            transition: flush
              ? "none"
              : "background-color 550ms cubic-bezier(.16,1,.3,1), border-color 550ms ease, box-shadow 550ms ease, backdrop-filter 550ms ease, padding 550ms cubic-bezier(.16,1,.3,1), border-radius 550ms ease",
          }}
        >
          {/* Logo */}
          <Link href={localizedPath(locale, "/")} className="group flex shrink-0 items-center gap-2 pr-3 border-r border-border">
            {/* Blue brand logo on a fixed dark tile — the mark has a white "U"
               cutout, so it needs a dark backing to stay visible in light mode.
               Tokenized (--logo-tile) to match the member Navbar in both themes. */}
            <span
              className="inline-flex items-center justify-center rounded-lg bg-[var(--logo-tile)] px-2 py-1"
              style={{
                transform: compact ? "scale(0.9)" : "scale(1)",
                transformOrigin: "left center",
                transition: flush ? "none" : "transform 550ms cubic-bezier(.16, 1, .3, 1)",
              }}
            >
              <Image
                src="/logos/logoazul.webp"
                alt="FiveM Coach by Quasar logo"
                width={708}
                height={452}
                className="h-7 md:h-8 w-auto transition-transform duration-200 group-hover:scale-105"
                priority
              />
            </span>
            {/* One wordmark, no repeated brand claims: the mark already carries
                the Quasar identity, so the text says it once. */}
            <span className="hidden xl:flex items-baseline gap-1.5 leading-none">
              <span className="font-sans text-[15px] font-bold text-foreground tracking-[-0.01em]">
                FiveM Coach
              </span>
              <span className="text-[12px] font-medium text-muted-foreground">
                by Quasar
              </span>
            </span>
          </Link>

          {/* Desktop nav. On the landing page hash links are native anchors
              (instant jump, no router navigation); on every other marketing
              route they resolve to /#section so they actually navigate. */}
          <div className="hidden lg:flex flex-1 items-center justify-center gap-0.5">
            {NAV_LINKS.map((item) => {
              const linkClass =
                "px-3 py-2 rounded-lg font-sans text-[13.5px] font-medium text-muted-foreground whitespace-nowrap transition-[color,background-color] duration-200 hover:text-foreground hover:bg-muted";
              return item.href.startsWith("#") ? (
                <a key={item.href} href={hashHref(item.href)} className={linkClass}>
                  {tn(item.key)}
                </a>
              ) : (
                <Link key={item.href} href={localizedPath(locale, item.href)} className={linkClass}>
                  {tn(item.key)}
                </Link>
              );
            })}

            <NavDropdown ariaLabel={tn("more")} align="right" width={304} iconOnly>
              {(close) => (
                /* .brand-accent re-scopes --accent / --ring to electric-blue
                   for this subtree only; the portal is mounted on <body>, away
                   from the landing's orange (.lv2-root) scope, and neutrals
                   still flow from the active theme. */
                <div className="brand-accent flex flex-col gap-0.5">
                  {MORE_LINKS.map((link) => (
                    <Link
                      key={link.href}
                      href={localizedPath(locale, link.href)}
                      onClick={close}
                      className="group/item flex min-h-[44px] flex-col justify-center rounded-lg px-3 py-2 outline-none transition-[transform,background-color] duration-200 hover:bg-muted focus-visible:bg-muted focus-visible:ring-2 focus-visible:ring-accent active:translate-y-px"
                    >
                      <span className="text-[13.5px] font-medium text-foreground transition-colors duration-200 group-hover/item:text-accent group-focus-visible/item:text-accent">
                        {tn(link.key)}
                      </span>
                      <span className="mt-0.5 text-[11.5px] leading-snug text-muted-foreground">
                        {tn(link.descKey)}
                      </span>
                    </Link>
                  ))}
                </div>
              )}
            </NavDropdown>
          </div>

          {/* Right cluster */}
          <div className="flex shrink-0 items-center gap-1 sm:gap-2">
            <LocaleSwitcher />
            <ThemeToggle size={36} />

            {!authLoaded ? (
              <div className="hidden lg:block">
                <LoadingState size="inline" className="py-0" />
              </div>
            ) : isSignedIn ? (
              <>
                <div className="hidden lg:flex items-center justify-center">
                  <UserAccountNav />
                </div>
                <UserAccountNav className="lg:hidden" />
              </>
            ) : (
              <>
                <Link
                  href={signInHref}
                  prefetch
                  onMouseEnter={warmAuthRoutes}
                  onFocus={warmAuthRoutes}
                  className="hidden lg:inline-flex items-center px-3 py-2 rounded-lg font-sans text-[13.5px] font-medium text-muted-foreground whitespace-nowrap transition-[color,background-color] duration-200 hover:text-foreground hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                >
                  {t("login") || "Log in"}
                </Link>

                <Link
                  href={localizedPath(locale, "/#get-plan")}
                  className="hidden lg:inline-flex items-center gap-2 px-5 py-2 rounded-xl bg-accent text-accent-foreground font-sans text-sm font-semibold transition-[transform,background-color] duration-200 hover:bg-accent-hover hover:-translate-y-0.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent shadow-[0_8px_20px_var(--accent-line)]"
                >
                  {tn("getPlan")}
                </Link>
              </>
            )}

            <button
              type="button"
              className="lg:hidden flex items-center justify-center w-11 h-11 min-w-[44px] min-h-[44px] rounded-lg text-muted-foreground transition-[color,background-color] duration-200 hover:text-foreground hover:bg-muted"
              onClick={() => setMobileOpen(!mobileOpen)}
              aria-label={mobileOpen ? tn("closeMenu") : tn("openMenu")}
              aria-expanded={mobileOpen}
            >
              {mobileOpen ? <X size={22} /> : <Menu size={22} />}
            </button>
          </div>
        </nav>
      </div>

      {/* Spacer so the nav doesn't overlap page content; grows by the promo
          ticker height when one is shown. Flush bar is shorter (app header). */}
      <div
        aria-hidden
        style={{ height: `calc(${flush ? "56px" : "78px"} + var(--promobar-h, 0px))` }}
      />

      {/* Mobile drawer */}
      {mobileOpen && (
        <div
          className={`brand-shell lg:hidden fixed inset-x-3 ${flush ? "top-[56px]" : "top-[78px]"} rounded-2xl border border-border p-5 z-40 overflow-y-auto max-h-[calc(100vh-92px)] shadow-[0_12px_40px_rgba(0,0,0,0.22)]`}
          style={{
            // Drawer stays dark in both themes to match the always-dark nav
            // pill (near-white links fail on the light-mode --background).
            background: "color-mix(in oklab, #000000 94%, transparent)",
            color: "oklch(0.94 0.008 80)",
          }}
        >
          <div className="flex flex-col gap-1">
            {NAV_LINKS.map((item) =>
              item.href.startsWith("#") ? (
                <a
                  key={item.href}
                  href={hashHref(item.href)}
                  onClick={() => setMobileOpen(false)}
                  className={mobileDrawerLinkClass}
                >
                  {tn(item.key)}
                </a>
              ) : (
                <Link
                  key={item.href}
                  href={localizedPath(locale, item.href)}
                  onClick={() => setMobileOpen(false)}
                  className={mobileDrawerLinkClass}
                >
                  {tn(item.key)}
                </Link>
              ),
            )}

            <div className="border-t border-border my-2" />

            {MORE_LINKS.map((link) => (
              <Link
                key={link.href}
                href={localizedPath(locale, link.href)}
                onClick={() => setMobileOpen(false)}
                className={mobileDrawerLinkClass}
              >
                {tn(link.key)}
              </Link>
            ))}

            <div className="border-t border-border my-2" />

            {authLoaded && isSignedIn && (
              <div className="py-2">
                <p className={mobileDrawerLabelClass}>
                  {tn("memberArea")}
                </p>
                {memberRoutes.slice(0, 4).map((link) => (
                  <Link
                    key={link.href}
                    href={localizedPath(locale, link.href)}
                    onClick={() => setMobileOpen(false)}
                    className={mobileDrawerLinkClass}
                  >
                    {link.label}
                  </Link>
                ))}
              </div>
            )}

            <div className="border-t border-border my-2" />

            {!authLoaded ? (
              <LoadingState size="inline" className="mt-3 py-2" />
            ) : isSignedIn ? (
              <div className="relative mt-7">
                <div
                  aria-hidden="true"
                  className="brand-shell-profile-cue pointer-events-none absolute -top-7 right-1 inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-semibold leading-none"
                >
                  {tn("tapProfile")}
                  <ArrowDownRight className="h-3.5 w-3.5" />
                </div>
                <div className="flex min-h-[72px] items-center justify-between gap-3 rounded-2xl border border-border px-5 py-4">
                  <span className="brand-shell-link text-sm font-semibold">
                    {tn("signedIn")}
                  </span>
                  <UserAccountNav avatarSize="lg" />
                </div>
              </div>
            ) : (
              <>
                <Link
                  href={signInHref}
                  prefetch
                  onClick={() => setMobileOpen(false)}
                  onTouchStart={warmAuthRoutes}
                  className="brand-shell-link mt-3 flex items-center justify-center gap-2 px-6 py-3 rounded-xl border border-border text-sm font-semibold transition-[color,background-color] duration-200 hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                >
                  {t("login")}
                </Link>

                <Link
                  href={localizedPath(locale, "/#get-plan")}
                  onClick={() => setMobileOpen(false)}
                  className="mt-2 flex items-center justify-center gap-2 px-6 py-3 rounded-xl bg-accent text-accent-foreground text-sm font-semibold transition-[transform,background-color] duration-200 hover:bg-accent-hover hover:-translate-y-0.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent shadow-[0_8px_20px_var(--accent-line)]"
                >
                  {tn("getPlan")}
                </Link>
              </>
            )}
          </div>
        </div>
      )}
    </>
  );
}

