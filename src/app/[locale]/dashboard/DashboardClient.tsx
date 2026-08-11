"use client";

import { useMemo, useState } from "react";
import { useLocale } from "next-intl";
import { Navbar } from "@/components/Navbar";
import { DcSurface } from "@/components/dc/DcSurface";
import { useUser } from "@/providers/UserProvider";
import { normalizePath, type UserPath } from "@/lib/user-path";
import { DesignHero } from "./_components/design/DesignHero";
import { ContinueCourseCard } from "./_components/design/ContinueCourseCard";
import { BuildCard } from "./_components/design/BuildCard";
import { DesignToolsGrid } from "./_components/design/DesignToolsGrid";
import { DesignGuidesCard } from "./_components/design/DesignGuidesCard";
import { MembershipCard } from "./_components/design/MembershipCard";
import { ProfileCard } from "./_components/design/ProfileCard";
import { NextEventCard } from "./_components/design/NextEventCard";
import { ClaimPurchaseCard } from "./_components/design/ClaimPurchaseCard";
import { ReferCard } from "./_components/design/ReferCard";
import { GoToNav } from "./_components/design/GoToNav";
import { DiscordRoleClaimCard } from "@/components/dashboard/DiscordRoleClaimCard";
import { entitlementViewFromActivity } from "./_components/entitlementView";
import type { DashboardInitialData } from "./_components/types";
import "./_components/design/dashboard-design.css";

// ---------------------------------------------------------------------------
// MEMBER DASHBOARD — Whop/Skool reskin. The whole body lives inside
// <DcSurface> (below the app <Navbar/>), where the design tokens (--bg,
// --surface, --accent, --ok, --crit, …) resolve to the design palette and
// follow the app's dark/light toggle. Geist is the default font; numbers and
// labels use .dc-mono.
//
// Layout: a full-width header (avatar, date, welcome, persona toggle) over a
// two-column shell (.dc-maincols) — a main feed column and a 340px profile
// sidebar. Identity chrome (plan / Admin / Manage) lives in the sidebar
// ProfileCard, per the whop design.
//
// PERSONA SWITCH IS CLIENT-ONLY. The active persona lives in useState here
// (seeded once from the server initialData); the tools grid audience and the
// continue-course copy read from that state, not from a server refresh.
// page.tsx pre-loads tools for BOTH personas so switching is instant; the DB
// write (PUT /api/user/path) happens in the background via PersonaToggle.
//
// This is pure presentation. The paid-only gate and all server data fetching
// live in page.tsx and are preserved.
// ---------------------------------------------------------------------------

interface DashboardClientProps {
  /**
   * Server-fetched first paint, built in page.tsx (a paid-only server
   * component) and re-provided on every router.refresh() — the persona-switch
   * update path. All persona-derived values below read from it directly.
   */
  initialData: DashboardInitialData;
  /** Enterprise-only link to the private custom-build configurator (with key). */
  buildLink?: string | null;
}

export default function DashboardPage({ initialData, buildLink }: DashboardClientProps) {
  const locale = useLocale();
  const { user: me, loading: userLoading } = useUser();

  // Active persona lives here so switching it is instant (no server refresh).
  const [persona, setPersona] = useState<UserPath>(
    normalizePath(initialData.milestones?.selectedPath ?? null),
  );

  // Persona-independent live data.
  const activity = initialData.activity;
  const referralData = initialData.referrals;
  const continueLearning = initialData.continueLearning;

  // Live entitlement view (resolved server-side, projected here). Drives the
  // ProfileCard plan chip, the Admin state, and the continue-course eyebrow.
  const entitlement = useMemo(
    () => entitlementViewFromActivity(activity),
    [activity],
  );

  // Display name for the welcome line + profile card. Prefer name, then
  // username; strip the legacy placeholder values. Rendered verbatim so any
  // emoji in the user's Discord/display name shows through.
  const rawName = me?.user?.name ?? me?.user?.username ?? null;
  const resolved =
    rawName && rawName !== "Builder" && rawName !== "there"
      ? rawName
      : (me?.user?.username ?? null);
  const initials = (resolved ?? "QU").slice(0, 2).toUpperCase();
  const userImage = me?.user?.image ?? me?.user?.avatarUrl ?? null;

  // Only the user provider can still be loading; the dashboard data is already
  // resolved server-side before this component renders.
  const ready = !userLoading;

  return (
    <div data-surface="app" className="min-h-screen bg-background">
      <Navbar />
      <DcSurface>
        <main id="main-content" className="dc-dashboard">
          {!ready ? (
            <PanelLoading label="Loading your dashboard..." />
          ) : (
            <>
              <DesignHero
                name={resolved}
                initials={initials}
                image={userImage}
                selectedPath={persona}
                onSelectedPathChange={setPersona}
              />

              <DiscordRoleClaimCard initialState={initialData.discordClaim} />

              <div className="dc-maincols">
                <div className="dc-maincol">
                  <ContinueCourseCard
                    locale={locale}
                    persona={persona}
                    entitlement={entitlement}
                    continueLearning={continueLearning}
                    buildLink={buildLink}
                  />
                  {buildLink && <BuildCard href={buildLink} />}
                  <DesignToolsGrid locale={locale} tools={initialData.toolsByPersona[persona]} />
                  <DesignGuidesCard locale={locale} />
                  {activity && <MembershipCard activity={activity} />}
                </div>

                <aside className="dc-rail" aria-label="Your profile and rewards">
                  <ProfileCard
                    locale={locale}
                    name={resolved}
                    initials={initials}
                    image={userImage}
                    entitlement={entitlement}
                    subscriptionStatus={activity?.subscriptionStatus ?? null}
                  />
                  <NextEventCard locale={locale} event={initialData.nextEvent} />
                  <ClaimPurchaseCard />
                  <ReferCard locale={locale} data={referralData} />
                  <GoToNav locale={locale} />
                </aside>
              </div>
            </>
          )}
        </main>
      </DcSurface>
    </div>
  );
}

function PanelLoading({ label }: { label: string }) {
  return (
    <div
      role="status"
      style={{
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        gap: 8,
        padding: "64px 0",
        fontSize: 14,
        color: "var(--muted)",
      }}
    >
      <span
        aria-hidden="true"
        style={{
          width: 16,
          height: 16,
          borderRadius: 999,
          border: "2px solid var(--border)",
          borderTopColor: "var(--accent)",
          animation: "dc-spin 0.7s linear infinite",
        }}
      />
      {label}
    </div>
  );
}

