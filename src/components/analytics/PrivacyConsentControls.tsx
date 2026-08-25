"use client";

import { setConsent } from "@/lib/consent";
import { useAnalyticsConsent } from "@/components/analytics/useAnalyticsConsent";

export function PrivacyConsentControls() {
  const accepted = useAnalyticsConsent();

  return (
    <div className="mt-4 rounded-xl border border-border bg-muted/40 p-4">
      <p className="text-sm text-foreground" aria-live="polite">
        Analytics is currently {accepted ? "enabled" : "disabled"}.
      </p>
      <div className="mt-3 flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setConsent("rejected")}
          className="min-h-11 rounded-full border border-border px-4 py-2 text-sm font-medium text-foreground"
        >
          Use essentials only
        </button>
        <button
          type="button"
          onClick={() => setConsent("accepted")}
          className="min-h-11 rounded-full bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground"
        >
          Allow analytics
        </button>
      </div>
    </div>
  );
}
