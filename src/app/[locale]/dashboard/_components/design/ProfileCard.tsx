"use client";

/* eslint-disable @next/next/no-img-element */

import Link from "next/link";
import type { ReactElement } from "react";
import { localizedHref } from "../helpers";
import type { EntitlementView } from "../entitlementView";

interface ProfileCardProps {
  locale: string;
  /** Full resolved display name; falls back to neutral copy. */
  name: string | null;
  /** 1-2 char uppercase initials for the avatar fallback. */
  initials: string;
  /** Profile image; falls back to the gradient initials chip. */
  image: string | null;
  entitlement: EntitlementView;
  /** Live subscription status, drives the status dot tone (same rule as MembershipCard). */
  subscriptionStatus: string | null;
}

/**
 * Sidebar identity card — the whop profile block. Holds the identity chrome
 * that used to live in the hero: avatar over a gradient banner, name, plan chip
 * with a live status dot, and the Admin (indicator) + Manage (link) row. Reads
 * the canonical entitlement view; never a raw subscription string.
 */
export function ProfileCard({
  locale,
  name,
  initials,
  image,
  entitlement,
  subscriptionStatus,
}: ProfileCardProps): ReactElement {
  const { planLabel, isMember, isAdmin } = entitlement;

  const dotColor =
    subscriptionStatus === "active" || subscriptionStatus === "trialing"
      ? "var(--ok)"
      : subscriptionStatus === "past_due"
        ? "var(--warn)"
        : isMember
          ? "var(--ok)"
          : "var(--crit)";

  return (
    <div
      style={{
        border: "1px solid var(--border)",
        borderRadius: 16,
        background: "var(--surface)",
        boxShadow: "var(--shadow)",
        overflow: "hidden",
      }}
    >
      <div
        aria-hidden="true"
        style={{ height: 64, background: "linear-gradient(120deg,var(--accent),var(--accent-2))" }}
      />
      <div style={{ padding: "0 22px 20px", display: "flex", flexDirection: "column", gap: 10 }}>
        {image ? (
          <img
            src={image}
            alt=""
            style={{
              width: 68,
              height: 68,
              borderRadius: "50%",
              objectFit: "cover",
              border: "3px solid var(--surface)",
              marginTop: -34,
            }}
          />
        ) : (
          <div
            aria-hidden="true"
            style={{
              width: 68,
              height: 68,
              borderRadius: "50%",
              border: "3px solid var(--surface)",
              marginTop: -34,
              background: "linear-gradient(135deg,var(--accent),var(--accent-2))",
              display: "grid",
              placeItems: "center",
              color: "#fff",
              fontWeight: 700,
              fontSize: 22,
              fontFamily: "var(--font-geist-mono), ui-monospace, monospace",
            }}
          >
            {initials}
          </div>
        )}
        <div style={{ display: "flex", flexDirection: "column", gap: 3 }}>
          <span style={{ fontSize: 17, fontWeight: 700, letterSpacing: "-0.01em" }}>
            {name ?? "Member"}
          </span>
          <span
            style={{
              fontSize: 12.5,
              color: "var(--muted)",
              display: "flex",
              alignItems: "center",
              gap: 6,
            }}
          >
            <span
              style={{ width: 6, height: 6, borderRadius: "50%", background: dotColor }}
              aria-hidden="true"
            />
            {planLabel}
          </span>
        </div>
        <div style={{ display: "flex", gap: 8, marginTop: 4 }}>
          {isAdmin && (
            <span
              style={{
                flex: 1,
                textAlign: "center",
                padding: "8px 0",
                border: "1px solid var(--accent-line)",
                borderRadius: 9,
                fontSize: 12.5,
                fontWeight: 600,
                color: "var(--accent)",
                background: "var(--accent-soft)",
              }}
            >
              Admin
            </span>
          )}
          <Link
            href={localizedHref(locale, "/account#membership")}
            className="dc-btn-soft"
            style={{
              flex: 1,
              textAlign: "center",
              padding: "8px 0",
              border: "1px solid var(--border)",
              borderRadius: 9,
              fontSize: 12.5,
              fontWeight: 600,
              color: "var(--text-2)",
              textDecoration: "none",
            }}
          >
            {isMember ? "Manage" : "Plans"}
          </Link>
        </div>
      </div>
    </div>
  );
}

