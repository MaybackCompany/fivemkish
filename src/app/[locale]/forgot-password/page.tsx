import type { Metadata } from "next";
import { AuthForm } from "@/components/auth/AuthForms";
import { AuthShell } from "@/components/auth/AuthShell";
import {
  authRouteWithCallback,
  normalizeLocalCallback,
} from "@/components/auth/routing";
import { NOINDEX_ROBOTS } from "@/lib/seo-meta";

// Utility page: keep out of the index. robots.txt's bare "/forgot-password"
// disallow never matched the real locale-prefixed URL (/en/forgot-password was
// crawlable + indexable with the layout's default title) — meta noindex is the
// signal crawlers actually see here.
export const metadata: Metadata = {
  title: "Reset your password | FiveM Coach",
  robots: NOINDEX_ROBOTS,
};

export default async function ForgotPasswordPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ callbackUrl?: string | string[] }>;
}) {
  const { locale } = await params;
  const query = await searchParams;
  const rawCallback = Array.isArray(query.callbackUrl)
    ? query.callbackUrl[0]
    : query.callbackUrl;
  const callbackUrl = normalizeLocalCallback(rawCallback) ?? undefined;

  return (
    <AuthShell
      locale={locale}
      variant="recovery"
      title="Reset your password"
      description="No worries. Enter your email and we'll send reset instructions if the account exists."
      alternate={{
        prompt: "Remembered your password?",
        label: "Back to sign in",
        href: authRouteWithCallback(locale, "/sign-in", callbackUrl),
      }}
    >
      <AuthForm mode="forgot" locale={locale} callbackUrl={callbackUrl} />
    </AuthShell>
  );
}
