"use client";

import Link from "next/link";
import { useState, type ReactElement } from "react";
import { copyToClipboard } from "@/lib/clipboard";
import { formatTotalEarned } from "@/lib/affiliates";
import { localizedHref } from "../helpers";
import type { ReferralData } from "../types";
import { CARD_STYLE, SECTION_LINK_STYLE, ARROW_RIGHT } from "./cardStyles";

/** Truncate a long link for the read-only display field (keeps copy intact). */
function displayLink(link: string): string {
  const stripped = link.replace(/^https?:\/\//, "");
  return stripped.length > 30 ? `${stripped.slice(0, 29)}…` : stripped;
}

export function ReferCard({
  locale,
  data,
}: {
  locale: string;
  data: ReferralData | null;
}): ReactElement | null {
  const [copied, setCopied] = useState(false);

  if (!data) return null;

  function handleCopy(): void {
    if (!data) return;
    void copyToClipboard(data.referralLink).then((ok) => {
      if (!ok) return;
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  }

  const stats: { label: string; value: string }[] = [
    { label: "Joined", value: String(data.stats.totalReferred) },
    { label: "Converted", value: String(data.stats.converted) },
    { label: "Earned", value: formatTotalEarned(data.earnings) },
  ];

  return (
    <div style={CARD_STYLE}>
      <div style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 14, fontWeight: 600 }}>
        <svg
          width="16"
          height="16"
          viewBox="0 0 24 24"
          fill="none"
          stroke="var(--accent)"
          strokeWidth="1.9"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <rect x="3" y="8" width="18" height="13" rx="1.5" />
          <path d="M3 12h18M12 8v13M12 8S11 3 8 3a2.5 2.5 0 0 0 0 5zM12 8s1-5 4-5a2.5 2.5 0 0 1 0 5z" />
        </svg>
        Refer &amp; earn
      </div>
      <div style={{ fontSize: 12.5, color: "var(--muted)", lineHeight: 1.55, marginTop: 10 }}>
        Earn 20% of every payment from members who join with your link, for as long as they stay.
      </div>
      <div style={{ display: "flex", alignItems: "center", gap: 8, marginTop: 14 }}>
        <div
          title={data.referralLink}
          className="dc-mono"
          style={{
            flex: 1,
            height: 38,
            display: "flex",
            alignItems: "center",
            padding: "0 12px",
            borderRadius: 10,
            background: "var(--surface-2)",
            border: "1px solid var(--border)",
            fontSize: 12,
            color: "var(--text-2)",
            whiteSpace: "nowrap",
            overflow: "hidden",
            textOverflow: "ellipsis",
          }}
        >
          {displayLink(data.referralLink)}
        </div>
        <button
          type="button"
          onClick={handleCopy}
          aria-label={copied ? "Copied" : "Copy referral link"}
          className="dc-btn-soft"
          style={{
            width: 38,
            height: 38,
            borderRadius: 10,
            background: "var(--surface-2)",
            border: "1px solid var(--border)",
            color: copied ? "var(--ok)" : "var(--text-2)",
            display: "grid",
            placeItems: "center",
            cursor: "pointer",
            flexShrink: 0,
          }}
        >
          {copied ? (
            <svg
              width="15"
              height="15"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M20 6 9 17l-5-5" />
            </svg>
          ) : (
            <svg
              width="15"
              height="15"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.9"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <rect x="9" y="9" width="12" height="12" rx="2" />
              <path d="M5 15V5a2 2 0 0 1 2-2h10" />
            </svg>
          )}
        </button>
      </div>
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(3,1fr)",
          gap: 10,
          marginTop: 14,
        }}
      >
        {stats.map((s) => (
          <div
            key={s.label}
            style={{
              background: "var(--surface-2)",
              border: "1px solid var(--border)",
              borderRadius: 11,
              padding: "11px 12px",
            }}
          >
            <div
              className="dc-mono"
              style={{
                fontSize: 9.5,
                letterSpacing: "0",
                textTransform: "uppercase",
                color: "var(--faint)",
              }}
            >
              {s.label}
            </div>
            <div className="dc-mono" style={{ fontSize: 18, fontWeight: 700, marginTop: 5 }}>
              {s.value}
            </div>
          </div>
        ))}
      </div>
      <Link
        href={localizedHref(locale, "/affiliates/dashboard")}
        style={{ ...SECTION_LINK_STYLE, marginTop: 16 }}
      >
        View affiliate dashboard {ARROW_RIGHT}
      </Link>
    </div>
  );
}

