import type { Metadata } from "next";
import { AuthForm } from "@/components/auth/AuthForms";
import { AuthShell } from "@/components/auth/AuthShell";
import {
  authRouteWithCallback,
  normalizeLocalCallback,
} from "@/components/auth/routing";
import { NOINDEX_ROBOTS } from "@/lib/seo-meta";

// Utility page: keep out of the index (see forgot-password/page.tsx — the
// robots.txt disallow never matched the locale-prefixed URL).
export const metadata: Metadata = {
  title: "Choose a new password | FiveM Coach",
  robots: NOINDEX_ROBOTS,
};

export default async function ResetPasswordPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{
    token?: string | string[];
    callbackUrl?: string | string[];
  }>;
}) {
  const { locale } = await params;
  const query = await searchParams;
  const token = Array.isArray(query.token) ? query.token[0] : query.token;
  const rawCallback = Array.isArray(query.callbackUrl)
    ? query.callbackUrl[0]
    : query.callbackUrl;
  const callbackUrl = normalizeLocalCallback(rawCallback) ?? undefined;

  return (
    <AuthShell
      locale={locale}
      variant="recovery"
      title="Choose a new password"
      description="Pick a fresh password to protect your billing, courses, and community access."
      alternate={
        token
          ? {
              prompt: "Need a new reset link?",
              label: "Request one",
              href: authRouteWithCallback(locale, "/forgot-password", callbackUrl),
            }
          : undefined
      }
    >
      <AuthForm
        mode="reset"
        locale={locale}
        token={token}
        callbackUrl={callbackUrl}
      />
    </AuthShell>
  );
}
