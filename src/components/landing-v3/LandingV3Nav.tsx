"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { BookOpen, Compass, GraduationCap, Handshake, Headset, Menu, Shield, Sparkles, SquareActivity, X, type LucideIcon } from "@/components/icons";
import { useEffect, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { UserAccountNav } from "@/components/account/UserAccountNav";
import { FiveMCoachLogo } from "@/components/brand/FiveMCoachLogo";
import { LocaleSwitcher } from "@/components/i18n/LocaleSwitcher";
import { localePathPrefix } from "@/i18n/config";
import { localizedPath } from "@/lib/member-navigation";
import { useUser } from "@/providers/UserProvider";

const ThemeToggle = dynamic(() => import("@/components/ThemeToggle").then((module) => module.ThemeToggle), {
  ssr: false,
});

interface FeatureLink {
  description: string;
  href: string;
  icon: LucideIcon;
  name: string;
}

const productLinks: FeatureLink[] = [
  { href: "/#problem", name: "Clear direction", description: "See the two membership paths", icon: Compass },
  { href: "/#levers", name: "What you get", description: "Explore the practical support", icon: Sparkles },
  { href: "/#method", name: "How FiveMCoach works", description: "See the paths, guidance, and implementation options", icon: SquareActivity },
  { href: "/school", name: "FiveM School", description: "Learn by shipping practical work", icon: BookOpen },
  { href: "/#pricing", name: "Membership", description: "Compare plans and join", icon: Shield },
];

const solutionLinks: FeatureLink[] = [
  { href: "/#levers", name: "Server owners", description: "Build with a clear next step", icon: Headset },
  { href: "/#levers", name: "Developers", description: "Ship work that is ready to publish", icon: GraduationCap },
  { href: "/#proof", name: "Member results", description: "See the proof and outcomes", icon: Handshake },
  { href: "/services", name: "Support", description: "Get help with a real project blocker", icon: Headset },
  { href: "/#faq", name: "Questions", description: "Find the details you need", icon: BookOpen },
];

function FeatureList({ links, locale, onNavigate }: { links: FeatureLink[]; locale: string; onNavigate: () => void }) {
  return (
    <ul className="lv3-tailark-header__feature-list">
      {links.map(({ description, href, icon: Icon, name }) => (
        <li key={name}>
          <a href={localizedPath(locale, href)} onClick={onNavigate} className="lv3-tailark-header__feature-link">
            <span className="lv3-tailark-header__feature-icon" aria-hidden="true"><Icon /></span>
            <span className="lv3-tailark-header__feature-copy">
              <span className="lv3-tailark-header__feature-name">{name}</span>
              <span className="lv3-tailark-header__feature-description">{description}</span>
            </span>
          </a>
        </li>
      ))}
    </ul>
  );
}

export function LandingV3Nav() {
  const t = useTranslations("landingV3.nav");
  const locale = useLocale();
  const { user, loading } = useUser();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [openDesktopMenu, setOpenDesktopMenu] = useState<"product" | "solutions" | null>(null);
  const isSignedIn = Boolean(user?.user);
  const signInHref = `${localePathPrefix(locale)}/sign-in`;
  const homeHash = (hash: string) => localizedPath(locale, `/${hash}`);
  const closeMenus = () => {
    setMobileOpen(false);
    setOpenDesktopMenu(null);
  };

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") closeMenus();
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, []);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 50);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <header className="lv3-tailark-header" data-state={mobileOpen ? "active" : "inactive"} data-scrolled={scrolled || undefined}>
      <div className="lv3-tailark-header__fixed">
        <nav className="lv3-tailark-header__shell" aria-label="Primary">
          <div className="lv3-tailark-header__row">
            <Link href={localizedPath(locale, "/")} className="lv3-tailark-header__brand" aria-label="FiveMCoach home">
              <FiveMCoachLogo className="lv3-tailark-header__mark" priority variant="horizontal" />
            </Link>

            <div className="lv3-tailark-header__desktop-nav">
              <div className="lv3-tailark-header__menu-group">
                <button type="button" aria-expanded={openDesktopMenu === "product"} aria-controls="lv3-product-menu" onClick={() => setOpenDesktopMenu((menu) => menu === "product" ? null : "product")}>{t("how")}</button>
                {openDesktopMenu === "product" && <div id="lv3-product-menu" className="lv3-tailark-header__dropdown"><p>Membership</p><FeatureList links={productLinks} locale={locale} onNavigate={closeMenus} /></div>}
              </div>
              <div className="lv3-tailark-header__menu-group">
                <button type="button" aria-expanded={openDesktopMenu === "solutions"} aria-controls="lv3-solutions-menu" onClick={() => setOpenDesktopMenu((menu) => menu === "solutions" ? null : "solutions")}>{t("get")}</button>
                {openDesktopMenu === "solutions" && <div id="lv3-solutions-menu" className="lv3-tailark-header__dropdown lv3-tailark-header__dropdown--wide"><p>Built for your path</p><FeatureList links={solutionLinks} locale={locale} onNavigate={closeMenus} /></div>}
              </div>
            <a href={homeHash("#pricing")} onClick={closeMenus}>{t("pricing")}</a>
              <Link href={localizedPath(locale, "/blog")} onClick={closeMenus}>Blog</Link>
            </div>

              <div className="lv3-tailark-header__actions">
              <div className="lv3-tailark-header__utility"><LocaleSwitcher /><ThemeToggle size={36} /></div>
              {!loading && (isSignedIn ? <UserAccountNav /> : <Link href={signInHref} className="lv3-tailark-header__sign-in">Sign in</Link>)}
              <a href={homeHash("#pricing")} onClick={closeMenus} className="lv3-tailark-header__join">Get started</a>
              <button type="button" className="lv3-tailark-header__mobile-toggle" aria-expanded={mobileOpen} aria-controls="lv3-mobile-navigation" aria-label={mobileOpen ? "Close menu" : "Open menu"} onClick={() => setMobileOpen((open) => !open)}>
                {mobileOpen ? <X aria-hidden="true" /> : <Menu aria-hidden="true" />}
              </button>
            </div>
          </div>

          {mobileOpen && (
            <div id="lv3-mobile-navigation" className="lv3-tailark-header__mobile-nav">
              <div className="lv3-tailark-header__mobile-utility"><LocaleSwitcher /><ThemeToggle size={36} /></div>
              <details><summary>{t("how")}</summary><FeatureList links={productLinks} locale={locale} onNavigate={closeMenus} /></details>
              <details><summary>{t("get")}</summary><FeatureList links={solutionLinks} locale={locale} onNavigate={closeMenus} /></details>
              <a href={homeHash("#pricing")} onClick={closeMenus}>{t("pricing")}</a>
              <Link href={localizedPath(locale, "/blog")} onClick={closeMenus}>Blog</Link>
              {!isSignedIn && <Link href={signInHref} onClick={closeMenus}>Sign in</Link>}
              <a href={homeHash("#pricing")} onClick={closeMenus}>Get started</a>
            </div>
          )}
        </nav>
      </div>
    </header>
  );
}
