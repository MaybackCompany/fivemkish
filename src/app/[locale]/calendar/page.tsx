export const dynamic = "force-dynamic";

import type { Metadata } from "next";
import { LockedModule } from "@/components/access/LockedModule";
import { UpsellBanner } from "@/components/access/UpsellBanner";
import { viewerGateOrSignIn } from "@/components/access/gate";
import CalendarClient from "./CalendarClient";
import { localePathPrefix } from "@/i18n/config";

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

  return (
    <LockedModule
      locked={gate.isLocked("events")}
      title="The calendar is a member feature"
      upsell={<UpsellBanner {...gate.upsellFor("events")} />}
    >
      <CalendarClient />
    </LockedModule>
  );
}

