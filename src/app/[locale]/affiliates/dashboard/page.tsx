export const dynamic = "force-dynamic";

import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/permissions";
// Landing/checkout token scope so the dashboard reads as the same product as
// the /affiliates landing, /build and /services (it was bare app tokens — an
// affiliate crossed three design worlds inside one feature).
import "../../checkout/checkout-theme.css";
import { AffiliateDashboardClient } from "./AffiliateDashboardClient";
import { localePathPrefix } from "@/i18n/config";

interface AffiliateDashboardPageProps {
  params: Promise<{ locale: string }>;
}

// Defense-in-depth noindex: today the only index gate is the sign-in page's
// meta tag at the end of the 307 chain (robots.txt's bare "/affiliates/dashboard*"
// never matches the locale-prefixed URL). Own the directive here.
export const metadata: Metadata = {
  title: "Affiliate dashboard | FiveM Coach",
  robots: { index: false, follow: false },
};

// Auth gate: /affiliates/* is a public prefix in the proxy (the landing must
// stay public), so this page enforces sign-in itself.
export default async function AffiliateDashboardPage({
  params,
}: AffiliateDashboardPageProps) {
  const { locale } = await params;
  const session = await getSession();
  if (!session?.user?.id) {
    redirect(
      `${localePathPrefix(locale)}/sign-in?callbackUrl=${encodeURIComponent(`${localePathPrefix(locale)}/affiliates/dashboard`)}`,
    );
  }
  return (
    <div className="checkout-brand cov3">
      <AffiliateDashboardClient />
    </div>
  );
}

