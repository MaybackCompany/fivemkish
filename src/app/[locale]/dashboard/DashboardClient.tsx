"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useLocale } from "next-intl";
import { MemberShell } from "@/components/account/MemberShell";
import { normalizePath, type UserPath } from "@/lib/user-path";
import { localizedPath } from "@/lib/member-navigation";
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
// MEMBER DASHBOARD — compact Landing V3 application home. The MemberShell
// supplies the shared navbar and scoped light/dark brand tokens. The local
// dashboard root aliases those tokens for the retained compact cards.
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
  /** Enterprise-only link to the scoped-project intake. */
  buildLink?: string | null;
}

export default function DashboardPage({ initialData, buildLink }: DashboardClientProps) {
  const locale = useLocale();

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
  const rawName = initialData.viewer.name ?? initialData.viewer.username;
  const resolved =
    rawName && rawName !== "Builder" && rawName !== "there"
      ? rawName
      : initialData.viewer.username;
  const initials = (resolved ?? "FC").slice(0, 2).toUpperCase();
  const userImage = initialData.viewer.image;

  return (
    <MemberShell>
      <div className="dashboard-v3">
        <main id="main-content" className="dc-dashboard">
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
                  <NextActionCard locale={locale} action={initialData.nextAction} />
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
                  <ServiceTicketsCard locale={locale} purchases={initialData.purchases} />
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
        </main>
      </div>
    </MemberShell>
  );
}

function NextActionCard({
  locale,
  action,
}: {
  locale: string;
  action: DashboardInitialData["nextAction"];
}) {
  if (!action) return null;
  return (
    <section className="dc-action" aria-labelledby="dashboard-next-action-heading">
      <div>
        <span className="dc-section-label">Next action</span>
        <h2 id="dashboard-next-action-heading">{action.title}</h2>
        <p>{action.description}</p>
      </div>
      <Link href={localizedPath(locale, action.href)} className="dc-nextstep-cta">
        Continue
      </Link>
    </section>
  );
}

function ServiceTicketsCard({
  locale,
  purchases,
}: {
  locale: string;
  purchases: DashboardInitialData["purchases"];
}) {
  const openTickets = purchases.flatMap((purchase) =>
    purchase.ticket && purchase.ticket.status !== "completed" && purchase.ticket.status !== "cancelled"
      ? [{ id: purchase.ticket.id, title: purchase.title, status: purchase.ticket.status }]
      : [],
  );

  return (
    <section aria-labelledby="dashboard-services-heading">
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12, margin: "0 2px 14px" }}>
        <span id="dashboard-services-heading" className="dc-mono" style={{ fontSize: 11, textTransform: "uppercase", color: "var(--faint)" }}>
          Projects &amp; support
        </span>
        <Link href={localizedPath(locale, "/services/tickets")} style={{ fontSize: 12.5, fontWeight: 600, color: "var(--accent)" }}>
          All tickets
        </Link>
      </div>
      <div style={{ border: "1px solid var(--border)", borderRadius: 16, background: "var(--surface)", boxShadow: "var(--shadow)", padding: 18 }}>
        {openTickets.length > 0 ? (
          <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            {openTickets.map((ticket) => (
              <Link key={ticket.id} href={localizedPath(locale, `/services/tickets/${ticket.id}`)} className="dc-tool" style={{ display: "flex", justifyContent: "space-between", gap: 12, alignItems: "center", padding: "10px 0", color: "inherit", textDecoration: "none" }}>
                <span style={{ minWidth: 0 }}>
                  <strong style={{ display: "block", fontSize: 14 }}>{ticket.title}</strong>
                  <span style={{ color: "var(--muted)", fontSize: 12.5 }}>{ticket.status.replace("_", " ")}</span>
                </span>
                <span style={{ color: "var(--accent)", fontSize: 13, fontWeight: 600 }}>Open</span>
              </Link>
            ))}
          </div>
        ) : (
          <p style={{ margin: 0, color: "var(--muted)", fontSize: 13.5, lineHeight: 1.5 }}>
            Need a second set of hands? Browse services to start a scoped project or support request.
          </p>
        )}
        <Link href={localizedPath(locale, "/services")} className="dc-nextstep-cta" style={{ marginTop: 16, height: 36, fontSize: 13 }}>
          Browse services
        </Link>
      </div>
    </section>
  );
}
