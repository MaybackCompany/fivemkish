export const dynamic = "force-dynamic";

import type { Metadata } from "next";
import { db } from "@/lib/db";
import { getSession } from "@/lib/permissions";
import { memberGateWithSync } from "@/lib/access-control";
import { Navbar } from "@/components/Navbar";
import { NOINDEX_ROBOTS } from "@/lib/seo-meta";
import ClaimAccessClient from "./ClaimAccessClient";
import { localePathPrefix } from "@/i18n/config";

export function generateMetadata(): Metadata {
  return { title: "Claim your access", robots: NOINDEX_ROBOTS };
}

/**
 * /claim-access — single place a buyer lands to turn a purchase into working
 * access. All branching is decided server-side from the verified session and
 * entitlement; the client component only drives the interactive Discord sync.
 */
export default async function ClaimAccessPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const session = await getSession();
  // Self-healing: an existing Discord member who lands here (e.g. logged in by
  // email) would otherwise read as a non-member and be told "nothing to claim".
  // memberGateWithSync pulls their live Discord roles first so isMember is true
  // when they genuinely hold a member role in the server.
  const gate = await memberGateWithSync(session);
  const authenticated = Boolean(session?.user?.id);

  let hasDiscord = false;
  let rolesClaimed = false;
  let hasUnclaimedPurchase = false;
  if (session?.user?.id) {
    const [user, completedPurchases] = await Promise.all([
      db.user.findUnique({
        where: { id: session.user.id },
        select: { discordId: true, discordRolesClaimed: true },
      }),
      db.purchase.count({
        where: { userId: session.user.id, status: "completed" },
      }),
    ]);
    hasDiscord = Boolean(user?.discordId);
    rolesClaimed = Boolean(user?.discordRolesClaimed);
    // Non-members (e.g. a guest who bought a one-time product, not a
    // membership) still earned a Discord role from that purchase — let them
    // through the connect/claim flow instead of the "nothing to claim" state.
    hasUnclaimedPurchase = !gate.isMember && completedPurchases > 0;
  }

  const claimPath = `${localePathPrefix(locale)}/claim-access`;
  const signInHref = `${localePathPrefix(locale)}/sign-in?callbackUrl=${encodeURIComponent(claimPath)}`;

  return (
    <div className="min-h-screen bg-background">
      <Navbar />
      <main id="main-content" className="mx-auto max-w-2xl px-6 py-12">
        <ClaimAccessClient
          locale={locale}
          authenticated={authenticated}
          isMember={gate.isMember || hasUnclaimedPurchase}
          hasDiscord={hasDiscord}
          rolesClaimed={rolesClaimed}
          signInHref={signInHref}
          pricingHref={`${localePathPrefix(locale)}/pricing`}
          dashboardHref={`${localePathPrefix(locale)}/dashboard`}
          classroomHref={`${localePathPrefix(locale)}/classroom`}
        />
      </main>
    </div>
  );
}

