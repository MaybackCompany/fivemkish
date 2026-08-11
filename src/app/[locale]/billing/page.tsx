export const dynamic = "force-dynamic";

import { redirect } from "next/navigation";
import { getSession } from "@/lib/permissions";
import { BillingHub } from "@/components/billing/BillingHub";
import { localePathPrefix } from "@/i18n/config";

interface BillingPageProps {
  params: Promise<{ locale: string }>;
}

// Auth-gated self-service billing hub: Overview / Payment methods / History.
export default async function BillingPage({ params }: BillingPageProps) {
  const { locale } = await params;
  const session = await getSession();
  if (!session?.user?.id) {
    redirect(
      `${localePathPrefix(locale)}/sign-in?callbackUrl=${encodeURIComponent(`${localePathPrefix(locale)}/billing`)}`,
    );
  }
  return <BillingHub />;
}

