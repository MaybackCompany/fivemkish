import type { Metadata } from "next";
import { NOINDEX_ROBOTS } from "@/lib/seo-meta";

// Auth-gated self-service billing surface (Overview / Payment methods /
// History). The proxy crawler-404s non-public paths, but the locale-prefixed
// URL (/en/billing) isn't matched by robots.txt's left-anchored /billing/*
// rule, so carry an explicit meta noindex. Covers /billing and /billing/cancel.
export const metadata: Metadata = {
  title: "Billing | FiveM Coach",
  robots: NOINDEX_ROBOTS,
};

export default function BillingLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}

