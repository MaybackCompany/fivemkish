"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useLocale } from "next-intl";
import {
  Activity,
  CalendarDays,
  CreditCard,
  HelpCircle,
  KanbanSquare,
  LayoutDashboard,
  Link2,
  MonitorPlay,
  Package,
  Server,
  User,
  Users,
  type LucideIcon,
} from "lucide-react";
import { Navbar } from "@/components/Navbar";
import { ProfileCard } from "@/components/account/ProfileCard";
import { AccountPathSwitcher } from "@/components/account/sections/AccountPathSwitcher";
import { fqsThemeClass } from "@/lib/theme-flags";
import { ActivityTimeline } from "@/components/account/ActivityTimeline";
import { MembershipSection } from "@/components/account/sections/MembershipSection";
import { ServerProfileSection } from "@/components/account/sections/ServerProfileSection";
import { TeamSection } from "@/components/account/sections/TeamSection";
import { CoursesSection } from "@/components/account/sections/CoursesSection";
import { ReferralsSection } from "@/components/account/sections/ReferralsSection";
import { NextStepsSection } from "@/components/account/sections/NextStepsSection";
import { LinkedAccountsSection } from "@/components/account/sections/LinkedAccountsSection";
import { localizedPath } from "@/lib/member-navigation";

/* ── Hash-synced pill tabs ────────────────────────────────────────────
   Six tabs group the nine existing, self-contained section components.
   Legacy deep links resolve to the right tab through ALIAS. */

type AccountTab = "profile" | "server" | "membership" | "team" | "connections" | "activity";

const TAB_ORDER: AccountTab[] = ["profile", "server", "membership", "team", "connections", "activity"];

const TAB_META: Record<AccountTab, { label: string; icon: LucideIcon }> = {
  profile: { label: "Profile", icon: User },
  server: { label: "Server", icon: Server },
  membership: { label: "Membership", icon: CreditCard },
  team: { label: "Team", icon: Users },
  connections: { label: "Connections", icon: Link2 },
  activity: { label: "Activity", icon: Activity },
};

// Legacy / inner-section hashes map onto the canonical tab.
const HASH_ALIAS: Record<string, AccountTab> = {
  profile: "profile",
  server: "server",
  "server-profile": "server",
  membership: "membership",
  courses: "membership",
  billing: "membership",
  team: "team",
  connections: "connections",
  linked: "connections",
  "linked-accounts": "connections",
  referrals: "connections",
  activity: "activity",
  "next-steps": "activity",
};

function tabFromHash(hash: string): AccountTab {
  const clean = hash.replace(/^#/, "").toLowerCase();
  return HASH_ALIAS[clean] ?? "profile";
}

interface AccountHubLink {
  label: string;
  description: string;
  href: string;
  icon: LucideIcon;
  /** Absolute URL opened in a new tab (e.g. the self-hosted Twenty CRM). */
  external?: boolean;
}

/** Self-hosted Twenty CRM workspace (free, AGPL community edition). The card
    only renders when the instance URL is configured. */
const TWENTY_CRM_URL = process.env.NEXT_PUBLIC_TWENTY_URL;

const ACCOUNT_HUB_LINKS: AccountHubLink[] = [
  {
    label: "Dashboard",
    description: "Return to your home base",
    href: "/dashboard",
    icon: LayoutDashboard,
  },
  {
    label: "Videos",
    description: "Courses and lesson progress",
    href: "/classroom",
    icon: MonitorPlay,
  },
  {
    label: "Calendar",
    description: "Live sessions and events",
    href: "/calendar",
    icon: CalendarDays,
  },
  {
    label: "Billing",
    description: "Plan, invoices, and membership",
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
    label: "Discord",
    description: "Connect roles and providers",
    href: "/account#linked-accounts",
    icon: Link2,
  },
  {
    label: "Help",
    description: "Tickets and support requests",
    href: "/services/tickets",
    icon: HelpCircle,
  },
  ...(TWENTY_CRM_URL
    ? [
        {
          label: "Server CRM",
          description: "Manage your server, team, and projects",
          href: TWENTY_CRM_URL,
          icon: KanbanSquare,
          external: true,
        } satisfies AccountHubLink,
      ]
    : []),
];

function AccountHub() {
  const locale = useLocale();

  return (
    <section aria-labelledby="account-hub-heading" className="mb-8">
      <div className="mb-3 flex items-end justify-between gap-3">
        <div>
          <h2
            id="account-hub-heading"
            className="font-display text-sm font-semibold text-foreground"
          >
            Quick access
          </h2>
          <p className="mt-1 text-xs text-muted-foreground">
            Jump between the account, community, videos, calendar, and support areas.
          </p>
        </div>
      </div>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {ACCOUNT_HUB_LINKS.map((item) => {
          const Icon = item.icon;
          const cardClass =
            "group flex min-h-[88px] items-start gap-3 rounded-[var(--r-card)] border border-border bg-[var(--surface)] p-4 transition-colors hover:border-accent/40 hover:bg-secondary/30 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring";
          const inner = (
            <>
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[var(--r-ctl)] bg-accent/10 text-accent transition-colors group-hover:bg-accent/15">
                <Icon className="h-4 w-4" />
              </span>
              <span className="min-w-0">
                <span className="block text-sm font-semibold text-foreground">
                  {item.label}
                </span>
                <span className="mt-1 block text-xs leading-relaxed text-muted-foreground">
                  {item.description}
                </span>
              </span>
            </>
          );

          return item.external ? (
            <a
              key={item.href}
              href={item.href}
              target="_blank"
              rel="noopener noreferrer"
              className={cardClass}
            >
              {inner}
            </a>
          ) : (
            <Link key={item.href} href={localizedPath(locale, item.href)} className={cardClass}>
              {inner}
            </Link>
          );
        })}
      </div>
    </section>
  );
}

export default function AccountPage() {
  const [tab, setTab] = useState<AccountTab>("profile");

  // Sync from URL hash on mount and on hashchange (covers UserAccountNav deep
  // links like /account#membership and /account#linked-accounts).
  useEffect(() => {
    const apply = () => setTab(tabFromHash(window.location.hash));
    apply();
    window.addEventListener("hashchange", apply);
    return () => window.removeEventListener("hashchange", apply);
  }, []);

  const selectTab = useCallback((next: AccountTab) => {
    setTab(next);
    if (typeof window !== "undefined") {
      history.replaceState(null, "", `#${next}`);
      // Tab switch returns the reader to the top of the content.
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  }, []);

  return (
    <div data-surface="app" className={`min-h-screen bg-background ${fqsThemeClass()}`}>
      <Navbar />
      <main id="main-content" className="mx-auto max-w-[1192px] px-4 sm:px-6 py-8">
        <AccountHub />

        <header className="mb-5">
          <span className="font-mono text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
            Account
          </span>
          <h1 className="mt-1.5 font-display text-3xl font-semibold tracking-[-0.025em] text-foreground">
            Settings
          </h1>
          <p className="mt-2 max-w-[56ch] text-[15px] text-muted-foreground">
            Your profile, server, membership and team, grouped and deep-linkable.
          </p>
        </header>

        {/* Pill tabs — scrollable on mobile, no wrap */}
        <nav
          role="tablist"
          aria-label="Settings sections"
          className="mb-7 flex gap-2 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          {TAB_ORDER.map((id) => {
            const { label, icon: Icon } = TAB_META[id];
            const selected = tab === id;
            return (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={selected}
                onClick={() => selectTab(id)}
                className={`inline-flex h-8 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border px-3.5 text-[13px] font-medium transition-colors cursor-pointer ${
                  selected
                    ? "border-accent bg-[var(--accent-tint)] text-foreground"
                    : "border-[var(--border-strong)] text-muted-foreground hover:bg-secondary/60 hover:text-foreground"
                }`}
              >
                <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                {label}
              </button>
            );
          })}
        </nav>

        {/* Tab panels — reuse the existing self-contained section components */}
        <div className="space-y-8">
          {tab === "profile" && (
            <section role="tabpanel" aria-label="Profile" id="profile" className="scroll-mt-24 space-y-8">
              <ProfileCard />
              <AccountPathSwitcher />
            </section>
          )}

          {tab === "server" && (
            <div role="tabpanel" aria-label="Server">
              <ServerProfileSection />
            </div>
          )}

          {tab === "membership" && (
            <div
              role="tabpanel"
              aria-label="Membership"
              className="grid items-start gap-5 lg:grid-cols-2"
            >
              <MembershipSection />
              <CoursesSection />
            </div>
          )}

          {tab === "team" && (
            <div role="tabpanel" aria-label="Team">
              <TeamSection />
            </div>
          )}

          {tab === "connections" && (
            <div role="tabpanel" aria-label="Connections" className="space-y-8">
              <LinkedAccountsSection />
              <ReferralsSection />
            </div>
          )}

          {tab === "activity" && (
            <div role="tabpanel" aria-label="Activity" className="space-y-8">
              <section id="activity" className="scroll-mt-24">
                <header className="mb-4">
                  <h2 className="font-display text-xl font-semibold">Activity</h2>
                </header>
                <ActivityTimeline />
              </section>
              <NextStepsSection />
            </div>
          )}
        </div>
      </main>
    </div>
  );
}

