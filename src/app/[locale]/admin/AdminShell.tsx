"use client";

// FiveM Coach CRM admin shell — Whop-grade reskin from the claude.ai/design
// "FiveM Coach CRM.dc.html" handoff. 252px grouped sidebar (workspace switcher,
// theme toggle, member-portal / back-to-site links, user card) + 60px topbar
// (page title + breadcrumb, ⌘K search, notifications, avatar).
//
// All visuals come from `.crmx` in src/styles/crm-admin.css, scoped to the admin
// only — the member workspace keeps its own .cos look, and /admin/blog keeps its
// own Blog OS shell (the early-return branch below is intentionally untouched).

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Activity,
  BookOpen,
  Calendar,
  ChevronRight,
  Compass,
  ExternalLink,
  FileText,
  Inbox,
  KanbanSquare,
  KeyRound,
  LayoutDashboard,
  LayoutGrid,
  Menu,
  Moon,
  Package,
  Rows3,
  Search,
  Shield,
  Sun,
  Tag,
  Ticket,
  TicketPercent,
  Users,
  UsersRound,
  Wrench,
  X,
} from "lucide-react";
import CommandPalette from "./CommandPalette";
import "@/styles/command-os.css";
import "@/styles/crm-admin.css";
import { fqsThemeClass } from "@/lib/theme-flags";

interface NavItem {
  href: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  exact?: boolean;
}

interface NavGroup {
  label: string;
  items: NavItem[];
}

const GROUPS: NavGroup[] = [
  {
    label: "Overview",
    items: [{ href: "/admin", label: "Dashboard", icon: LayoutGrid, exact: true }],
  },
  {
    label: "Leads CRM",
    items: [
      { href: "/admin/pipeline", label: "Board", icon: KanbanSquare },
      { href: "/admin/leads", label: "Table", icon: Rows3 },
      { href: "/admin/crm", label: "Team seats", icon: LayoutDashboard },
    ],
  },
  {
    label: "Customers",
    items: [
      { href: "/admin/clients", label: "Clients", icon: Users },
      { href: "/admin/applications", label: "Applications", icon: FileText },
      { href: "/admin/tickets", label: "Tickets", icon: Ticket },
      { href: "/admin/access", label: "Access", icon: KeyRound },
      { href: "/admin/retention", label: "Retention", icon: Activity },
    ],
  },
  {
    label: "Content",
    items: [
      { href: "/admin/blog", label: "Blog OS", icon: BookOpen },
      { href: "/admin/resources", label: "Resources", icon: Package },
      { href: "/admin/tools", label: "Tools", icon: Wrench },
      { href: "/admin/events", label: "Events", icon: Calendar },
    ],
  },
  {
    label: "Commerce",
    items: [
      { href: "/admin/products", label: "Products", icon: Tag },
      { href: "/admin/coupons", label: "Coupons", icon: TicketPercent },
      { href: "/admin/messaging", label: "Messaging", icon: Inbox },
    ],
  },
  {
    label: "System",
    items: [
      { href: "/admin/north-star", label: "North-star", icon: Compass },
      { href: "/admin/roles", label: "Roles", icon: Shield },
      { href: "/admin/team", label: "Team", icon: UsersRound },
    ],
  },
];

const ALL_ITEMS = GROUPS.flatMap((g) => g.items.map((i) => ({ ...i, group: g.label })));

function stripLocale(pathname: string): string {
  return pathname.replace(/^\/(?:en|es|fr|de|pt-BR)(?=\/|$)/, "") || "/";
}

function initialsOf(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "FM";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export interface AdminUser {
  name: string;
  image: string | null;
  role: string;
}

const THEME_KEY = "crmx-theme";

export default function AdminShell({
  children,
  user,
}: {
  children: React.ReactNode;
  user?: AdminUser;
}) {
  const pathname = usePathname();
  const path = stripLocale(pathname ?? "/admin");
  const [mobileOpen, setMobileOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [theme, setTheme] = useState<"dark" | "light">("dark");

  const isBlogOs = path.startsWith("/admin/blog");
  const isNorthStarPreview = path.startsWith("/admin/north-star");

  // Restore the saved admin theme (dark-first). Local + isolated from the rest
  // of the site so toggling here never flips the marketing / member surfaces.
  useEffect(() => {
    try {
      const saved = localStorage.getItem(THEME_KEY);
      if (saved === "light" || saved === "dark") setTheme(saved);
    } catch {
      /* ignore */
    }
  }, []);

  const toggleTheme = () =>
    setTheme((t) => {
      const next = t === "dark" ? "light" : "dark";
      try {
        localStorage.setItem(THEME_KEY, next);
      } catch {
        /* ignore */
      }
      return next;
    });

  const isActive = useMemo(
    () => (item: NavItem) => (item.exact ? path === item.href : path.startsWith(item.href)),
    [path],
  );

  // Cmd/Ctrl+K opens the palette anywhere in the admin.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setPaletteOpen((v) => !v);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  useEffect(() => setMobileOpen(false), [path]);

  const active = useMemo(() => {
    // Longest matching href wins so /admin/blog beats /admin.
    const matches = ALL_ITEMS.filter((i) =>
      i.exact ? path === i.href : path.startsWith(i.href),
    );
    matches.sort((a, b) => b.href.length - a.href.length);
    return matches[0] ?? null;
  }, [path]);

  // Blog OS owns its own shell below a slim topbar — left exactly as-is.
  if (isBlogOs) {
    return (
      <div data-surface="app" className={`dark brand-aurora-bg min-h-screen bg-muted ${fqsThemeClass()}`}>
        <header className="sticky top-0 z-50 border-b border-border bg-card">
          <div className="mx-auto flex h-12 max-w-7xl items-center justify-between px-4 sm:px-6">
            <Link href="/admin" className="flex items-center gap-2 text-sm font-semibold text-foreground">
              <span className="rounded bg-accent px-1.5 py-0.5 text-2xs font-bold uppercase tracking-wider text-accent-foreground">
                Admin
              </span>
              Back to CRM
            </Link>
            <Link href="/" className="text-sm text-muted-foreground transition-colors hover:text-foreground">
              Back to site
            </Link>
          </div>
        </header>
        <main id="main-content" className="mx-auto max-w-7xl px-6 py-8">
          {children}
        </main>
      </div>
    );
  }

  const displayName = user?.name?.trim() || "Admin";
  const roleLabel = user?.role ? `${user.role} · Admin` : "Owner · Admin";
  const userInitials = initialsOf(displayName);
  const pageTitle = active?.label ?? "Admin";
  const crumb = active?.group ?? "Admin";

  return (
    <div data-surface="app" data-theme={theme} className={`crmx cos ${theme === "dark" ? "dark" : ""}`}>
      <div className="crmx-shell">
        {/* ---------- Sidebar ---------- */}
        <aside id="crmx-side" className="crmx-side" data-open={mobileOpen ? "1" : "0"} aria-label="Admin navigation">
          <div className="crmx-brand">
            <Link href="/admin" aria-label="FiveM Coach admin home" className="crmx-brand-mark">
              Q
            </Link>
            <span className="crmx-brand-name">FiveM Coach</span>
            <span style={{ flex: 1 }} />
            <button type="button" onClick={toggleTheme} className="crmx-icon-btn" title="Toggle theme" aria-label="Toggle theme">
              {theme === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
          </div>

          <button type="button" className="crmx-ws" onClick={() => setPaletteOpen(true)} aria-label="Switch workspace">
            <span className="crmx-ws-mark" aria-hidden="true">FM</span>
            <span className="crmx-ws-body">
              <span className="crmx-ws-title">FiveM Coach</span>
              <span className="crmx-ws-sub">
                {isNorthStarPreview ? "Internal preview - Admin" : "by Quasar · Admin"}
              </span>
            </span>
            <ChevronRight className="h-3.5 w-3.5" style={{ color: "var(--c-faint)" }} aria-hidden="true" />
          </button>

          {/* This is an independent native scroller on compact viewports.
              Keep global Lenis from consuming trackpad and wheel gestures. */}
          <nav className="crmx-nav" data-lenis-prevent>
            {GROUPS.map((g) => (
              <div key={g.label} className="crmx-nav-group">
                <p className="crmx-nav-label">{g.label}</p>
                {g.items.map((item) => {
                  const ItemIcon = item.icon;
                  const on = isActive(item);
                  const content = (
                    <>
                      <span className="ic">
                        <ItemIcon className="h-[18px] w-[18px]" aria-hidden="true" />
                      </span>
                      <span className="lbl">{item.label}</span>
                    </>
                  );

                  // Enter the preview with a document request so analytics SDKs
                  // loaded elsewhere in admin cannot survive an SPA transition.
                  if (item.href === "/admin/north-star") {
                    return (
                      <a
                        key={item.href}
                        href={item.href}
                        className={`crmx-nav-item ${on ? "active" : ""}`}
                        aria-current={on ? "page" : undefined}
                      >
                        {content}
                      </a>
                    );
                  }

                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      className={`crmx-nav-item ${on ? "active" : ""}`}
                      aria-current={on ? "page" : undefined}
                    >
                      {content}
                    </Link>
                  );
                })}
              </div>
            ))}
          </nav>

          <div className="crmx-side-links">
            <Link href="/dashboard" className="crmx-side-link">
              <span className="ic">
                <ExternalLink className="h-[18px] w-[18px]" aria-hidden="true" />
              </span>
              Member portal
            </Link>
            <Link href="/" className="crmx-side-link">
              <span className="ic">
                <LayoutGrid className="h-[18px] w-[18px]" aria-hidden="true" />
              </span>
              Back to site
            </Link>
          </div>

          <div className="crmx-user">
            <div className="crmx-user-row">
              {user?.image ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={user.image} alt="" className="crmx-user-av" width={32} height={32} />
              ) : (
                <span className="crmx-user-av" aria-hidden="true">{userInitials}</span>
              )}
              <span className="crmx-user-body">
                <span className="crmx-user-name">{displayName}</span>
                <span className="crmx-user-role">{roleLabel}</span>
              </span>
            </div>
          </div>
        </aside>

        {/* Scrim for the mobile drawer */}
        {mobileOpen && (
          <button
            type="button"
            aria-label="Close navigation"
            className="fixed inset-0 z-50 lg:hidden"
            style={{ background: "transparent" }}
            onClick={() => setMobileOpen(false)}
          />
        )}

        {/* ---------- Main ---------- */}
        <div className="crmx-main">
          <header className="crmx-top">
            <button
              type="button"
              className="crmx-burger"
              onClick={() => setMobileOpen((v) => !v)}
              aria-label={mobileOpen ? "Close navigation" : "Open navigation"}
              aria-expanded={mobileOpen}
            >
              {mobileOpen ? <X className="h-[18px] w-[18px]" /> : <Menu className="h-[18px] w-[18px]" />}
            </button>

            <div className="crmx-top-title">
              <h1>{pageTitle}</h1>
              <span className="crmx-top-chev max-md:hidden">
                <ChevronRight className="h-[15px] w-[15px]" aria-hidden="true" />
              </span>
              <span className="crmx-top-crumb max-md:hidden">{crumb}</span>
            </div>

            <span style={{ flex: 1 }} />

            <button type="button" className="crmx-search max-sm:hidden" onClick={() => setPaletteOpen(true)} aria-label="Open command palette">
              <Search className="h-[15px] w-[15px]" aria-hidden="true" />
              <span className="ph">Search or jump to…</span>
              <span className="crmx-kbd">⌘K</span>
            </button>

            <span style={{ flex: 1 }} className="max-sm:hidden" />

            <Link href="/dashboard" className="crmx-top-av" aria-label="Open member portal" title={displayName}>
              {user?.image ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={user.image} alt="" className="crmx-top-av" width={34} height={34} />
              ) : (
                userInitials
              )}
            </Link>
          </header>

          {/* The global Lenis provider owns document wheel input. Admin pages
              scroll inside this fixed-height region, so Lenis must leave
              gestures originating here to the native nested scroller. */}
          <main id="main-content" className="crmx-content" data-lenis-prevent>
            <div className="crmx-content-inner crmx-fade">{children}</div>
          </main>
        </div>
      </div>

      <CommandPalette open={paletteOpen} onClose={() => setPaletteOpen(false)} />
    </div>
  );
}

