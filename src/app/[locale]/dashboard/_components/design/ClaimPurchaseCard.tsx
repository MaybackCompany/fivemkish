"use client";

import { DISCORD_INVITE_URL } from "@/lib/brand";
import type { ReactElement } from "react";
import { CARD_STYLE } from "./cardStyles";

/** Discord invite for delivery/support tickets; NEXT_PUBLIC_ so it's client-readable. */
const DISCORD_SUPPORT_URL =
  DISCORD_INVITE_URL;

/**
 * "Claim a purchase" — for members whose bought service/product/upsell hasn't
 * been delivered or unlocked on-site yet. Opens a Discord support ticket in a
 * new tab so the team can deliver it. Discord-blurple button, neutral surface.
 */
export function ClaimPurchaseCard(): ReactElement {
  return (
    <div style={CARD_STYLE}>
      <div style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 14, fontWeight: 600 }}>
        <svg
          width="16"
          height="16"
          viewBox="0 0 24 24"
          fill="none"
          stroke="var(--muted)"
          strokeWidth="1.9"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M9 12l2 2 4-4" />
          <path d="M21 12c0 1.66-.9 3.1-2.25 3.87.32 1.5-.07 3.1-1.2 4.23s-2.73 1.52-4.23 1.2A4.5 4.5 0 0 1 12 23a4.5 4.5 0 0 1-1.32-1.7c-1.5.32-3.1-.07-4.23-1.2s-1.52-2.73-1.2-4.23A4.5 4.5 0 0 1 3 12c0-1.66.9-3.1 2.25-3.87-.32-1.5.07-3.1 1.2-4.23s2.73-1.52 4.23-1.2A4.5 4.5 0 0 1 12 1a4.5 4.5 0 0 1 1.32 1.7c1.5-.32 3.1.07 4.23 1.2s1.52 2.73 1.2 4.23A4.5 4.5 0 0 1 21 12Z" />
        </svg>
        Claim a purchase
      </div>
      <div style={{ fontSize: 12.5, color: "var(--muted)", lineHeight: 1.55, marginTop: 10 }}>
        Bought a service, product, or upsell that hasn&apos;t been delivered or unlocked on the site
        yet? Open a Discord ticket and the team delivers it.
      </div>
      <a
        href={DISCORD_SUPPORT_URL}
        target="_blank"
        rel="noopener noreferrer"
        className="dc-cta"
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          gap: 9,
          height: 42,
          marginTop: 14,
          borderRadius: 10,
          background: "#5865F2",
          color: "#fff",
          fontSize: 13,
          fontWeight: 600,
        }}
      >
        <svg width="17" height="13" viewBox="0 0 24 18" fill="currentColor" aria-hidden="true">
          <path d="M20.32 1.53A19.8 19.8 0 0 0 15.43 0c-.21.38-.46.89-.63 1.29a18.3 18.3 0 0 0-5.49 0C9.14.89 8.88.38 8.67 0A19.7 19.7 0 0 0 3.77 1.53C.66 6.2-.18 10.75.24 15.23a19.9 19.9 0 0 0 6.03 3.05c.49-.66.92-1.37 1.29-2.1a12.9 12.9 0 0 1-2.03-.98c.17-.13.34-.26.5-.39 3.93 1.8 8.18 1.8 12.06 0 .17.13.33.26.5.39-.65.39-1.33.72-2.04.98.37.73.8 1.44 1.29 2.1a19.8 19.8 0 0 0 6.03-3.05c.5-5.18-.84-9.68-3.55-13.7ZM8.05 12.49c-1.18 0-2.16-1.09-2.16-2.42s.96-2.42 2.16-2.42c1.21 0 2.18 1.1 2.16 2.42 0 1.33-.96 2.42-2.16 2.42Zm7.97 0c-1.18 0-2.15-1.09-2.15-2.42s.95-2.42 2.15-2.42c1.21 0 2.18 1.1 2.16 2.42 0 1.33-.95 2.42-2.16 2.42Z" />
        </svg>
        Open a ticket on Discord
      </a>
    </div>
  );
}

