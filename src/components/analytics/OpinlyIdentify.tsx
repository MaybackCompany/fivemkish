"use client";

import { useEffect } from "react";
import { useUser } from "@/providers/UserProvider";
import { opinlyIdentify } from "@/lib/opinly-pixel";
import { useAnalyticsConsent } from "@/components/analytics/useAnalyticsConsent";

// Links the signed-in visitor to their person record in Opinly, so revenue that
// arrives later (webhook, server-side) attributes back to the campaign that
// first brought them in.
//
// Mounted once inside UserProvider (src/app/[locale]/layout.tsx), so it covers
// every authenticated surface — login, signup, account, dashboard, checkout —
// instead of being re-wired per page. The pixel keeps the FIRST identify, so
// re-firing on navigation is a no-op, not a correction.
export function OpinlyIdentify() {
  const { user } = useUser();
  const consent = useAnalyticsConsent();
  const email = user?.user.email ?? null;
  const userId = user?.user.id ?? null;

  useEffect(() => {
    if (!consent || !email) return;
    opinlyIdentify({ email, userId });
  }, [consent, email, userId]);

  return null;
}
