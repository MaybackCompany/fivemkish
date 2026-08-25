export const dynamic = "force-dynamic";

import type { Metadata } from "next";
import { LockedModule } from "@/components/access/LockedModule";
import { UpsellBanner } from "@/components/access/UpsellBanner";
import { viewerGateOrSignIn } from "@/components/access/gate";
import CalendarClient from "./CalendarClient";
import { localePathPrefix } from "@/i18n/config";
import { listCalendarEvents, type CalendarEventData } from "@/lib/calendar-events";
import { resolveBillingTier } from "@/lib/billing-tier";
import { getVipCallQuota } from "@/lib/vip-call-quota";

// The calendar is the `events` module: unlocked for every membership tier
// (and 1:1-only, who get events + booking), locked-visible for no-membership.
// `/calendar` is a PUBLIC page in the proxy, so logged-out users reach it —
// they are sent to sign-in here (the events are member content).

// Member surface: keep out of the index (robots.txt's bare "/calendar" disallow
// never matched the real locale-prefixed URL — meta noindex is what works).
export const metadata: Metadata = {
  title: "Calendar | FiveM Coach",
  robots: { index: false, follow: true },
};

export default async function CalendarPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const gate = await viewerGateOrSignIn(locale, `${localePathPrefix(locale)}/calendar`);
  const locked = gate.isLocked("events");
  const currentDate = new Date();
  const initialMonth = currentDate.getMonth();
  const initialYear = currentDate.getFullYear();
  const billing = gate.userId ? await resolveBillingTier(gate.userId) : null;
  const quotaEntitlement =
    billing?.tierSlug === "elite"
      ? { tier: "elite" as const, cadence: billing.cadence }
      : gate.entitlement;
  const initialVipCallQuota = await getVipCallQuota(
    gate.userId!,
    quotaEntitlement,
    currentDate,
  );

  let initialEvents: CalendarEventData[] = [];
  let initialUpcoming: CalendarEventData[] = [];
  let initialError: string | null = null;

  if (!locked) {
    try {
      [initialEvents, initialUpcoming] = await Promise.all([
        listCalendarEvents({
          userId: gate.userId!,
          month: initialMonth + 1,
          year: initialYear,
        }),
        listCalendarEvents({ userId: gate.userId! }),
      ]);
    } catch {
      initialError = "Some calendar events could not be loaded.";
    }
  }

  return (
    <LockedModule
      locked={locked}
      title="The calendar is a member feature"
      upsell={<UpsellBanner {...gate.upsellFor("events")} />}
    >
      <CalendarClient
        initialEvents={initialEvents}
        initialUpcoming={initialUpcoming}
        initialMonth={initialMonth}
        initialYear={initialYear}
        initialError={initialError}
        initialVipCallQuota={initialVipCallQuota}
      />
    </LockedModule>
  );
}
