"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useLocale } from "next-intl";
import { useSession } from "next-auth/react";
import {
  ArrowUpCircle,
  BarChart3,
  BookOpen,
  KanbanSquare,
  Bell,
  CalendarDays,
  CreditCard,
  HelpCircle,
  LayoutDashboard,
  Library,
  Link2,
  Lock,
  LogOut,
  MonitorPlay,
  Package,
  Shield,
  Store,
  User,
  Wrench,
  type LucideIcon,
} from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Avatar,
  AvatarFallback,
  AvatarImage,
} from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { useUser } from "@/providers/UserProvider";
import { localizedPath } from "@/lib/member-navigation";
import type { ModuleKey } from "@/lib/access-control";

function stripLocale(pathname: string): string {
  const [, maybeLocale, rest = ""] = pathname.match(/^\/([^/]+)(\/.*)?$/) ?? [];
  if (!maybeLocale || maybeLocale.length > 5) return pathname;
  return rest || "/";
}

function isMenuItemActive(href: string, activePath: string, hash: string): boolean {
  const [path = "", fragment] = href.split("#");
  if (fragment) return activePath === path && hash === `#${fragment}`;
  if (path === "/admin") return activePath === "/admin";
  return activePath === path || activePath.startsWith(`${path}/`);
}

function getInitials(name?: string | null, email?: string | null): string {
  const label = name?.trim() || email?.trim() || "Quasar";
  const parts = label.split(/\s+/).filter(Boolean);

  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }

  return label.slice(0, 2).toUpperCase();
}

interface AccountMenuLink {
  label: string;
  description: string;
  href: string;
  icon: LucideIcon;
  /**
   * The access-matrix module this entry gates on. When set, the entry reads its
   * unlocked/locked/hidden state from the live `modules` map. Entries without a
   * key (e.g. the dashboard command center) are always available.
   */
  moduleKey?: ModuleKey;
}

const SYSTEM_LINKS: AccountMenuLink[] = [
  {
    label: "Dashboard",
    description: "Start from your command center",
    href: "/dashboard",
    icon: LayoutDashboard,
  },
  {
    label: "Videos",
    description: "Courses and lesson progress",
    href: "/classroom",
    icon: MonitorPlay,
    moduleKey: "videos",
  },
  {
    label: "Library",
    description: "Written lessons and the QU paths",
    href: "/lessons",
    icon: Library,
    moduleKey: "library",
  },
  {
    label: "Tools",
    description: "The curated builder toolkit",
    href: "/toolkit",
    icon: Wrench,
    moduleKey: "tools",
  },
  {
    label: "Calendar",
    description: "Calls and live sessions",
    href: "/calendar",
    icon: CalendarDays,
    moduleKey: "events",
  },
  {
    label: "Store",
    description: "Products and services",
    href: "/services",
    icon: Store,
    moduleKey: "store",
  },
];

const ACCOUNT_LINKS: AccountMenuLink[] = [
  {
    label: "Manage profile",
    description: "Profile and public details",
    href: "/account#profile",
    icon: User,
  },
  {
    label: "Billing",
    description: "Membership and plan changes",
    href: "/account#membership",
    icon: CreditCard,
  },
  {
    label: "Purchases",
    description: "Products and service orders",
    href: "/account/purchases",
    icon: Package,
  },
  {
    label: "Discord access",
    description: "Connect roles and providers",
    href: "/account#linked-accounts",
    icon: Link2,
  },
  {
    label: "Help tickets",
    description: "Support and service requests",
    href: "/services/tickets",
    icon: HelpCircle,
  },
  {
    label: "Notifications",
    description: "Message and alert settings",
    href: "/settings/notifications",
    icon: Bell,
  },
];

const ADMIN_LINKS: AccountMenuLink[] = [
  {
    label: "Admin Panel",
    description: "Members, courses, and operations",
    href: "/admin",
    icon: Shield,
  },
  {
    label: "CRM Pipeline",
    description: "Leads and deal stages",
    href: "/admin/pipeline",
    icon: KanbanSquare,
  },
  {
    label: "Blog OS",
    description: "Write and publish articles",
    href: "/admin/blog",
    icon: BookOpen,
  },
  {
    label: "Statistics",
    description: "Client and revenue analytics",
    href: "/admin/clients",
    icon: BarChart3,
  },
];

function AccountMenuItem({
  item,
  locale,
  isActive,
  locked = false,
}: {
  item: AccountMenuLink;
  locale: string;
  isActive: boolean;
  /** Module is visible but gated — show a lock badge + upsell affordance. */
  locked?: boolean;
}) {
  const Icon = item.icon;

  return (
    <DropdownMenuItem
      render={
        <Link
          href={localizedPath(locale, item.href)}
          aria-current={isActive ? "page" : undefined}
        />
      }
      className="items-start gap-3 px-2 py-2.5"
    >
      {isActive ? (
        <span
          aria-hidden
          className="absolute left-0 top-1/2 h-7 w-0.5 -translate-y-1/2 rounded-full bg-accent"
        />
      ) : null}
      <span
        className={cn(
          "mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-md transition-colors group-focus/dropdown-menu-item:bg-accent/15 group-focus/dropdown-menu-item:text-accent-foreground",
          isActive ? "bg-accent/15 text-accent" : "bg-muted text-muted-foreground",
        )}
      >
        <Icon className="h-4 w-4" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-1.5">
          <span
            className={cn(
              "block text-sm font-semibold",
              locked ? "text-muted-foreground" : "text-foreground",
            )}
          >
            {item.label}
          </span>
          {locked ? (
            <Lock
              className="h-3 w-3 shrink-0 text-muted-foreground"
              aria-label="Locked"
            />
          ) : null}
        </span>
        <span className="block truncate text-xs text-muted-foreground">
          {locked ? "Locked - upgrade to unlock" : item.description}
        </span>
      </span>
    </DropdownMenuItem>
  );
}

interface UserAccountNavProps {
  className?: string;
  avatarSize?: "sm" | "default" | "lg";
  compact?: boolean;
}

export function UserAccountNav({
  className,
  avatarSize = "default",
}: UserAccountNavProps) {
  const locale = useLocale();
  const pathname = usePathname();
  const { data: session } = useSession();
  const { user: contextUser } = useUser();
  const [signingOut, setSigningOut] = useState(false);
  const [currentHash, setCurrentHash] = useState("");

  const activePath = stripLocale(pathname);

  // Hash isn't part of usePathname() — track it so /account#section
  // links can show an accurate active state.

  // Hash isn't part of usePathname() — track it so /account#section
  // links can show an accurate active state.
  useEffect(() => {
    const syncHash = () => setCurrentHash(window.location.hash);
    syncHash();
    window.addEventListener("hashchange", syncHash);
    return () => window.removeEventListener("hashchange", syncHash);
  }, [pathname]);

  const sessionUser = session?.user;
  const account = contextUser?.user;
  const name =
    sessionUser?.name ??
    account?.name ??
    account?.username ??
    "Quasar member";
  const email = sessionUser?.email ?? account?.email ?? null;
  const avatarUrl =
    sessionUser?.avatarUrl ??
    sessionUser?.image ??
    account?.avatarUrl ??
    account?.image ??
    null;
  // The canonical entitlement contract rides on /api/me (stored verbatim by
  // UserProvider) and is now typed on contextUser, so we read it directly.
  const entitlement = contextUser;

  // Admin is the LIVE verdict (Director role OR break-glass email), surfaced as
  // isAdmin on the entitlement contract. Preserve the legacy role string as a
  // last-resort fallback only.
  const role = (
    sessionUser?.role ??
    session?.role ??
    contextUser?.role ??
    ""
  ).toString();
  const isAdmin = Boolean(
    entitlement?.isAdmin ?? role.toUpperCase() === "ADMIN",
  );

  // planLabel is DERIVED LIVE every request — it is the only membership string
  // we render (decision 3). 'Enterprise · Lifetime', 'Elite · Yearly',
  // '1:1 Coaching', or 'Free · locked'. Admin is a SEPARATE pill, never folded
  // into the tier label.
  const planLabel = entitlement?.planLabel ?? "Free · locked";
  const isMember = Boolean(entitlement?.isMember ?? false);

  // The 9-module access map drives the locked badges. Fall back to an empty
  // object so a missing map degrades to "everything unlocked" (never a wrongly
  // locked row for a paying member mid-load).
  const modules = entitlement?.modules ?? null;
  const moduleState = (key: ModuleKey): "unlocked" | "locked" | "hidden" =>
    modules?.[key] ?? "unlocked";

  // Show the upgrade CTA for non-members (no paid membership / 1:1-only) who are
  // not admins — they get the 15% discount offer per decision 4.
  const showUpgradeCta = !isMember && !isAdmin;
  const initials = useMemo(() => getInitials(name, email), [name, email]);

  async function handleSignOut() {
    if (signingOut) return;
    setSigningOut(true);
    await fetch("/api/auth/custom-signout", { method: "POST" }).catch(() => null);
    window.location.assign(localizedPath(locale, "/sign-in"));
  }

  // Default (modal) menu: base-ui owns the page scroll-lock AND lets the Popup
  // scroll internally to reach every item. The previous modal={false} + a
  // hand-rolled html/body lock fought base-ui — the lock didn't hold and the
  // wheel leaked to the page, so the tall menu never scrolled.
  return (
    <DropdownMenu modal>
      <DropdownMenuTrigger
        aria-label="Open account menu"
        className={cn(
          // Avatar only: no name, no wrapper pill/border/background. The button
          // is exactly the picture, so it stays aligned and never overflows the
          // navbar (landing, app, and community all share this).
          "inline-flex shrink-0 items-center justify-center rounded-full outline-none transition-transform duration-200 hover:scale-[1.04] focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background",
          className,
        )}
      >
        <Avatar size={avatarSize}>
          {avatarUrl ? <AvatarImage src={avatarUrl} alt={name} /> : null}
          <AvatarFallback>{initials}</AvatarFallback>
        </Avatar>
      </DropdownMenuTrigger>

      {/* The Popup is capped to the viewport and clips (overflow-hidden!), so
          the actual scroll lives on the inner div below. Why not scroll the
          Popup itself: base-ui hardcodes max-h-[var(--available-height,85vh)]
          on the Popup, --available-height is unset here so it resolves to 85vh,
          and a top-anchored 85vh popup runs its bottom (and the unreachable
          last items) off the physical screen — so wheel/touch/trackbar had
          nothing on-screen to grab. The `!` important caps beat that base class
          regardless of stylesheet source order. */}
      <DropdownMenuContent
        align="end"
        sideOffset={10}
        className="flex max-h-[calc(100svh-5rem)]! w-[min(22rem,calc(100vw-2rem))] flex-col overflow-hidden! p-0"
      >
        {/* The one scroll container — a plain overflow-y-auto element, so every
            input (mouse wheel, trackpad, touch) scrolls it natively. min-h-0 +
            flex-1 let it shrink within the capped Popup and own the overflow.
            data-lenis-prevent is LOAD-BEARING: the global Lenis smooth-scroll
            (LenisProvider in layout.tsx) preventDefaults wheel/touch app-wide to
            drive its own page scroll, which otherwise kills native scrolling
            inside every nested overflow container — this attr tells Lenis to
            leave events originating in here alone. */}
        <div
          data-lenis-prevent
          className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-2 [-webkit-overflow-scrolling:touch]"
        >
        <DropdownMenuLabel className="p-2">
          <div className="flex items-center gap-3">
            <Avatar size="lg">
              {avatarUrl ? <AvatarImage src={avatarUrl} alt={name} /> : null}
              <AvatarFallback>{initials}</AvatarFallback>
            </Avatar>
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-foreground">
                {name}
              </p>
              <span className="truncate text-xs text-muted-foreground">
                {email ?? "No email saved"}
              </span>
              <span className="mt-1 flex min-w-0 flex-wrap items-center gap-1.5">
                {/* Derived-live membership label — the only tier string we
                    render. Members get the accent treatment; non-members read
                    'Free · locked' in muted tone. */}
                <Badge
                  variant="outline"
                  className={cn(
                    "h-4 shrink-0 px-1.5 text-[10px] font-semibold uppercase tracking-wide",
                    isMember
                      ? "border-accent/30 bg-accent/10 text-[var(--orange-text)]"
                      : "text-muted-foreground",
                  )}
                >
                  {planLabel}
                </Badge>
                {/* Admin is a SEPARATE pill (decision 3) — never replaces the
                    tier label. */}
                {isAdmin && (
                  <Badge
                    variant="outline"
                    className="h-4 shrink-0 gap-1 border-accent/30 bg-accent/10 px-1.5 text-[10px] font-semibold uppercase tracking-wide text-[var(--orange-text)]"
                  >
                    <Shield className="h-2.5 w-2.5" aria-hidden="true" />
                    Admin
                  </Badge>
                )}
              </span>
            </div>
          </div>
        </DropdownMenuLabel>

        <DropdownMenuSeparator />

        <DropdownMenuLabel className="px-2 py-1 text-[10px] font-semibold uppercase tracking-wider">
          Member system
        </DropdownMenuLabel>
        <DropdownMenuGroup>
          {SYSTEM_LINKS.map((item) => {
            // Read the live module state. 'hidden' (admin module only) is never
            // teased — but SYSTEM_LINKS holds no admin entry, so any 'hidden'
            // here is defensive and we skip it. 'locked' shows the lock badge.
            const state = item.moduleKey
              ? moduleState(item.moduleKey)
              : "unlocked";
            if (state === "hidden") return null;
            return (
              <AccountMenuItem
                key={item.href}
                item={item}
                locale={locale}
                isActive={isMenuItemActive(item.href, activePath, currentHash)}
                locked={state === "locked"}
              />
            );
          })}
        </DropdownMenuGroup>

        <DropdownMenuSeparator />

        <DropdownMenuLabel className="px-2 py-1 text-[10px] font-semibold uppercase tracking-wider">
          Account
        </DropdownMenuLabel>
        <DropdownMenuGroup>
          {showUpgradeCta ? (
            <DropdownMenuItem
              render={
                <Link
                  href={localizedPath(locale, "/account#membership")}
                />
              }
              className="items-start gap-3 px-2 py-2.5"
            >
              <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-accent/15 text-[var(--orange-text)] transition-[background-color,color] duration-200 group-focus/dropdown-menu-item:bg-accent/25">
                <ArrowUpCircle className="h-4 w-4" aria-hidden="true" />
              </span>
              <span className="min-w-0">
                <span className="block text-sm font-semibold text-[var(--orange-text)]">
                  Upgrade your plan
                </span>
                <span className="block truncate text-xs text-muted-foreground">
                  Save 15% on the Starterkit and memberships
                </span>
              </span>
            </DropdownMenuItem>
          ) : null}
          {ACCOUNT_LINKS.map((item) => (
            <AccountMenuItem
              key={item.href}
              item={item}
              locale={locale}
              isActive={isMenuItemActive(item.href, activePath, currentHash)}
            />
          ))}
        </DropdownMenuGroup>

        {isAdmin ? (
          <>
            <DropdownMenuSeparator />
            <div className="rounded-lg border border-accent/30 bg-accent/10 p-1">
              <DropdownMenuLabel className="flex items-center justify-between px-2 py-1.5 text-accent">
                Admin tools
                <Badge variant="secondary" className="text-[10px] uppercase">
                  Admin
                </Badge>
              </DropdownMenuLabel>
              <DropdownMenuGroup>
                {ADMIN_LINKS.map((item) => (
                  <AccountMenuItem
                    key={item.href}
                    item={item}
                    locale={locale}
                    isActive={isMenuItemActive(item.href, activePath, currentHash)}
                  />
                ))}
              </DropdownMenuGroup>
            </div>
          </>
        ) : null}

        <DropdownMenuSeparator />

        <DropdownMenuGroup>
          <DropdownMenuItem
            disabled={signingOut}
            onClick={() => void handleSignOut()}
            className="gap-2 px-2 py-2 font-medium"
          >
            <LogOut className="h-4 w-4" />
            {signingOut ? "Logging out..." : "Log out"}
          </DropdownMenuItem>
        </DropdownMenuGroup>
        </div>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

