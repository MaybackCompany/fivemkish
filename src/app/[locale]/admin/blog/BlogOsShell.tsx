"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useState } from "react";

// Blog OS shell: 232px sidebar + topbar grid, scoped theming via the
// .blogos root and data-bos-theme. The generic admin chrome stays above;
// this shell fills the viewport below it (see blog-os.css).

type BosTheme = "light" | "dark";

const THEME_STORAGE_KEY = "bos-theme";
// Design default is the light editorial Blog OS look; dark is an opt-in toggle.
const DEFAULT_THEME: BosTheme = "light";

const ICON_PATHS = {
  dashboard: "M3 3h7v5H3zM3 11h7v7H3zM13 3h8v7h-8zM13 13h8v5h-8z",
  file: "M6 2h8l4 4v16H6zM14 2v4h4",
  magnet: "M5 4h4v8a3 3 0 0 0 6 0V4h4v8a7 7 0 0 1-14 0zM5 8h4M15 8h4",
  plus: "M12 5v14M5 12h14",
  globe:
    "M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zM2 12h20M12 2c3 3 4 6.5 4 10s-1 7-4 10c-3-3-4-6.5-4-10s1-7 4-10",
  external: "M14 4h6v6M20 4L10 14M9 5H4v15h15v-5",
  chevR: "M9 5l7 7-7 7",
  sun: "M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM12 2v2M12 20v2M2 12h2M20 12h2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M19.1 4.9l-1.4 1.4M6.3 17.7l-1.4 1.4",
  moon: "M20 14A8 8 0 1 1 10 4a7 7 0 0 0 10 10z",
  door: "M14 3h6v18h-6M14 12h.01M3 12h11M6 9l-3 3 3 3",
  chart: "M4 20V10M10 20V4M16 20v-8M22 20H2",
  target: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM12 12h.01",
  grid: "M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z",
  tag: "M3 11l9-9h9v9l-9 9zM16.5 7.5h.01",
  users: "M9 7a3 3 0 1 0 0 6 3 3 0 0 0 0-6zM3 20c.5-3.5 3-5 6-5s5.5 1.5 6 5M16 4a3 3 0 0 1 0 6M18 15c2 .7 3.3 2.2 3.7 5",
  gear: "M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6zM19 12a7 7 0 0 0-.1-1.2l2-1.5-2-3.4-2.3 1a7 7 0 0 0-2-1.2L14.2 3H9.8l-.4 2.7a7 7 0 0 0-2 1.2l-2.3-1-2 3.4 2 1.5A7 7 0 0 0 5 12c0 .4 0 .8.1 1.2l-2 1.5 2 3.4 2.3-1a7 7 0 0 0 2 1.2l.4 2.7h4.4l.4-2.7a7 7 0 0 0 2-1.2l2.3 1 2-3.4-2-1.5c.1-.4.1-.8.1-1.2z",
} as const;

type IconName = keyof typeof ICON_PATHS;

function BosIcon({ name, size = 16 }: { name: IconName; size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.7}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={ICON_PATHS[name]} />
    </svg>
  );
}

interface NavItem {
  href: string;
  label: string;
  icon: IconName;
  exact?: boolean;
  count?: number;
}

interface NavGroup {
  label: string;
  items: NavItem[];
}

export interface BlogOsShellProps {
  articleCount: number;
  /** Blog identity from Blog OS settings; falls back server-side. */
  brandName?: string;
  /** next/font variable classNames for the Blog OS typeface set. */
  fontClass?: string;
  children: React.ReactNode;
}

/** Strip a leading /{locale} segment so hrefs match regardless of locale prefix. */
function stripLocale(pathname: string): string {
  return pathname.replace(/^\/[a-z]{2}(?=\/|$)/, "") || "/";
}

function sectionFor(path: string): string {
  if (path.startsWith("/admin/blog/articles")) return "Articles";
  if (path.startsWith("/admin/blog/editor")) return "Editor";
  if (path.startsWith("/admin/blog/leads")) return "Leads";
  return "Dashboard";
}

export default function BlogOsShell({ articleCount, brandName = "FiveM Coach", fontClass = "", children }: BlogOsShellProps) {
  const pathname = usePathname();
  const path = stripLocale(pathname);
  const [theme, setTheme] = useState<BosTheme>(DEFAULT_THEME);

  useEffect(() => {
    const stored = window.localStorage.getItem(THEME_STORAGE_KEY);
    if (stored === "light" || stored === "dark") setTheme(stored);
  }, []);

  const toggleTheme = useCallback(() => {
    setTheme((current) => {
      const next: BosTheme = current === "dark" ? "light" : "dark";
      window.localStorage.setItem(THEME_STORAGE_KEY, next);
      return next;
    });
  }, []);

  const groups: NavGroup[] = [
    {
      label: "Workspace",
      items: [
        { href: "/admin/blog", label: "Dashboard", icon: "dashboard", exact: true },
        { href: "/admin/blog/articles", label: "Articles", icon: "file", count: articleCount },
        { href: "/admin/blog/seo", label: "SEO Center", icon: "target" },
        { href: "/admin/blog/blocks", label: "Blocks", icon: "grid" },
      ],
    },
    {
      label: "Growth",
      items: [
        { href: "/admin/blog/leads", label: "Leads", icon: "magnet" },
        { href: "/admin/blog/analytics", label: "Analytics", icon: "chart" },
      ],
    },
    {
      label: "System",
      items: [
        { href: "/admin/blog/taxonomy", label: "Categories", icon: "tag" },
        { href: "/admin/blog/authors", label: "Authors", icon: "users" },
        { href: "/admin/blog/settings", label: "Settings", icon: "gear" },
      ],
    },
  ];

  const isActive = (item: NavItem) => (item.exact ? path === item.href : path.startsWith(item.href));

  return (
    <div className={`blogos ${fontClass}`.trim()} data-bos-theme={theme}>
      <div className="bos-shell">
        <aside className="bos-side">
          <div className="bos-brand">
            <Image src="/logos/blog-logo.webp" alt="FiveM Coach" width={30} height={30} />
            <div>
              <div className="bos-brand-name">{brandName}</div>
              <div className="bos-brand-plan">Blog OS</div>
            </div>
          </div>

          <div className="bos-side-cta">
            <Link href="/admin/blog/articles?new=1" className="bos-btn primary">
              <BosIcon name="plus" size={14} />
              New article
            </Link>
          </div>

          <nav aria-label="Blog OS navigation" style={{ display: "contents" }}>
            {groups.map((group) => (
              <div className="bos-group" key={group.label}>
                <div className="bos-group-label">{group.label}</div>
                {group.items.map((item) => {
                  const active = isActive(item);
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      className="bos-item"
                      data-active={String(active)}
                      aria-current={active ? "page" : undefined}
                    >
                      <BosIcon name={item.icon} size={15} />
                      {item.label}
                      {typeof item.count === "number" && (
                        <span className="bos-count">{item.count}</span>
                      )}
                    </Link>
                  );
                })}
              </div>
            ))}
          </nav>

          <div className="bos-side-foot">
            <a
              href="/blog"
              target="_blank"
              rel="noreferrer"
              className="bos-item bos-item-dashed"
            >
              <BosIcon name="globe" size={15} />
              View live blog
              <span className="bos-right">
                <BosIcon name="external" size={12} />
              </span>
            </a>
          </div>
        </aside>

        <div className="bos-main">
          <header className="bos-topbar">
            <span className="bos-crumb">
              FiveM Coach <BosIcon name="chevR" size={11} /> <b>{sectionFor(path)}</b>
            </span>
            <div className="bos-topbar-right">
              <button
                type="button"
                className="bos-btn ghost icon"
                onClick={toggleTheme}
                aria-label={theme === "dark" ? "Switch to light theme" : "Switch to dark theme"}
                title={theme === "dark" ? "Switch to light theme" : "Switch to dark theme"}
              >
                <BosIcon name={theme === "dark" ? "sun" : "moon"} size={15} />
              </button>
              <Link href="/admin" className="bos-btn ghost sm">
                <BosIcon name="door" size={14} />
                Main admin
              </Link>
            </div>
          </header>

          <div className="bos-content">
            <div className="bos-content-inner">{children}</div>
          </div>
        </div>
      </div>
    </div>
  );
}

