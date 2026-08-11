"use client";

import { useState, type ReactElement } from "react";
import { useLocale } from "next-intl";
import type { ActivitySummary } from "../types";
import { localePathPrefix } from "@/i18n/config";

interface MembershipCardProps {
  activity: ActivitySummary;
}

/**
 * Membership health = the CANONICAL entitlement (`isMember` = MAX(Discord roles,
 * payment floor, lifetime, admin)) — the SAME resolver every module gate uses,
 * NEVER the raw subscription. A member granted access via a Discord role or a
 * manual grant has no Stripe sub, so reading `subscriptionStatus` showed them
 * "Canceled · resubscribe" while they actually had full access. Only a true
 * non-member (`isMember` false) is "Canceled".
 */
function statusView(activity: ActivitySummary): { label: string; dot: string } {
  if (!activity.isMember) return { label: "Canceled", dot: "var(--crit)" };
  if (activity.subscriptionStatus === "past_due") return { label: "Past due", dot: "var(--warn)" };
  if (activity.isLifetime || activity.cadence === "lifetime") return { label: "Lifetime", dot: "var(--ok)" };
  if (activity.subscriptionStatus === "trialing") return { label: "Trialing", dot: "var(--ok)" };
  return { label: "Active", dot: "var(--ok)" };
}

/** One-line subtext describing the billing relationship, no em dashes. */
function billingSubtext(activity: ActivitySummary): string {
  if (!activity.isMember) return "Membership inactive · resubscribe to continue";
  if (activity.isLifetime || activity.cadence === "lifetime") return "Lifetime access · billing inactive";
  if (activity.subscriptionStatus === "past_due") return "Payment past due · update billing";
  return "Active membership · billing healthy";
}

/**
 * "Membership" card — the design's compact row: the derived plan label chip, a
 * live status dot + label, a one-line billing subtext, and a "Manage billing"
 * button that opens the Stripe customer portal (same path the old
 * SubscriptionCard used). Reads the live ActivitySummary; never a stored string.
 */
export function MembershipCard({ activity }: MembershipCardProps): ReactElement {
  const [portalLoading, setPortalLoading] = useState(false);
  const locale = useLocale();
  const status = statusView(activity);
  // Three-way CTA, keyed off the CANONICAL membership, not raw billing:
  //  - real Stripe relationship (sub or lifetime PURCHASE) → "Manage billing".
  //    subscriptionStatus is non-null only when resolveBillingTier found one.
  //  - member with NO Stripe relationship (Discord/manual grant) → no button:
  //    nothing to buy, nothing to manage; the Stripe portal would dead-end.
  //  - true non-member → "View plans" to (re)subscribe.
  const hasStripeBilling = activity.subscriptionStatus != null;

  async function handleManageBilling(): Promise<void> {
    setPortalLoading(true);
    try {
      const res = await fetch("/api/billing/portal", { method: "POST" });
      if (res.ok) {
        const data = (await res.json()) as { url?: string };
        if (data.url) window.location.href = data.url;
      }
    } catch {
      // Silent: the user can retry. No sensitive detail surfaced.
    } finally {
      setPortalLoading(false);
    }
  }

  return (
    <div>
      <div
        className="dc-mono"
        style={{
          fontSize: 11,
          letterSpacing: "0",
          textTransform: "uppercase",
          color: "var(--faint)",
          margin: "0 2px 14px",
        }}
      >
        Membership
      </div>
      <div
        style={{
          background: "var(--surface)",
          border: "1px solid var(--border)",
          borderRadius: 16,
          padding: 20,
          boxShadow: "var(--shadow)",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 16,
          flexWrap: "wrap",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
          <span
            aria-hidden="true"
            style={{
              width: 42,
              height: 42,
              borderRadius: 11,
              background: "var(--surface-2)",
              border: "1px solid var(--border)",
              display: "grid",
              placeItems: "center",
              color: "var(--text-2)",
              flexShrink: 0,
            }}
          >
            <svg
              width="20"
              height="20"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <rect x="2" y="5" width="20" height="14" rx="2.5" />
              <path d="M2 10h20" />
            </svg>
          </span>
          <div>
            <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
              <span
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  height: 26,
                  padding: "0 11px",
                  borderRadius: 8,
                  background: "var(--accent-soft)",
                  border: "1px solid var(--accent-line)",
                  color: "var(--accent)",
                  fontSize: 12.5,
                  fontWeight: 600,
                }}
              >
                {activity.planLabel}
              </span>
              <span
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 6,
                  fontSize: 12.5,
                  color: "var(--muted)",
                }}
              >
                <span
                  style={{ width: 6, height: 6, borderRadius: 999, background: status.dot }}
                  aria-hidden="true"
                />
                {status.label}
              </span>
            </div>
            <div style={{ fontSize: 12, color: "var(--faint)", marginTop: 7 }}>
              {billingSubtext(activity)}
            </div>
          </div>
        </div>
        {hasStripeBilling ? (
          <button
            type="button"
            onClick={handleManageBilling}
            disabled={portalLoading}
            className="dc-btn-soft"
            style={{
              height: 38,
              padding: "0 16px",
              borderRadius: 10,
              background: "var(--surface-2)",
              border: "1px solid var(--border)",
              color: "var(--text)",
              fontSize: 13,
              fontWeight: 600,
              cursor: portalLoading ? "default" : "pointer",
              opacity: portalLoading ? 0.6 : 1,
            }}
          >
            {portalLoading ? "Opening..." : "Manage billing"}
          </button>
        ) : activity.isMember ? null : (
          <a
            href={`${localePathPrefix(locale) || "/"}#pricing`}
            className="dc-btn-soft"
            style={{
              display: "inline-flex",
              alignItems: "center",
              height: 38,
              padding: "0 16px",
              borderRadius: 10,
              background: "var(--accent)",
              border: "1px solid var(--accent)",
              color: "var(--accent-foreground)",
              fontSize: 13,
              fontWeight: 600,
              textDecoration: "none",
            }}
          >
            View plans
          </a>
        )}
      </div>
    </div>
  );
}

