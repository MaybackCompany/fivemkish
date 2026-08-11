export const dynamic = "force-dynamic";

import type { Metadata } from "next";
import CheckoutClient from "./CheckoutClient";
import { NOINDEX_ROBOTS } from "@/lib/seo-meta";
import "./checkout-theme.css";
import "./checkout-v3.css";

// Audit 2026-07-12: /en/checkout served 200 with the generic fallback title and
// no robots directive (robots.txt "/checkout/*" never matches the /en/-prefixed
// URL). A transactional page must not be indexable.
export const metadata: Metadata = {
  title: "Checkout | FiveM Coach",
  robots: NOINDEX_ROBOTS,
};

// .checkout-brand scopes the landing's electric-blue accent plus the local
// copies of the landing recipes (bg-grid, spotlight, eyebrow, CTA pill,
// icon tile). See checkout-theme.css. .cov3 layers the v3 premium-SaaS skin
// (checkout-v3.css) on top; both themes ride the site qu-theme system.
export default function CheckoutPage() {
  return (
    <div className="checkout-brand cov3">
      <CheckoutClient />
    </div>
  );
}

