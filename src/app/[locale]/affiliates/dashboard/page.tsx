export const dynamic = "force-dynamic";

import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/permissions";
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
    redirect(`${localePathPrefix(locale)}/affiliates`);
  }

  const dashboardPath = `${localePathPrefix(locale)}/affiliates/dashboard`;
  const signInHref = `${localePathPrefix(locale)}/sign-in?callbackUrl=${encodeURIComponent(dashboardPath)}`;

  return <AffiliateDashboardClient signInHref={signInHref} />;
}
