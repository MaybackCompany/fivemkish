import type { Metadata } from "next";
import { AuthForm } from "@/components/auth/AuthForms";
import { AuthShell } from "@/components/auth/AuthShell";
import {
  authErrorMessage,
  authRouteWithCallback,
  normalizeLocalCallback,
} from "@/components/auth/routing";
import { NOINDEX_ROBOTS } from "@/lib/seo-meta";

// Audit 2026-07-12: /en/sign-in served an indexable 200 (robots.txt "/login/*"
// never matches this slug). Auth pages must not be indexed.
export const metadata: Metadata = {
  title: "Sign in | FiveM Coach",
  robots: NOINDEX_ROBOTS,
};

export default async function SignInPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{
    callbackUrl?: string | string[];
    error?: string | string[];
  }>;
}) {
  const { locale } = await params;
  const query = await searchParams;
  const rawCallback = Array.isArray(query.callbackUrl)
    ? query.callbackUrl[0]
    : query.callbackUrl;
  const callbackUrl = normalizeLocalCallback(rawCallback) ?? undefined;
  const rawError = Array.isArray(query.error) ? query.error[0] : query.error;
  return (
    <AuthShell
      locale={locale}
      title="Welcome back"
      description="Sign in to resume your build plan, community, and School progress."
      alternate={{
        prompt: "New to FiveMCoach?",
        label: "Create account",
        href: authRouteWithCallback(locale, "/sign-up", callbackUrl),
      }}
    >
      <AuthForm
        mode="sign-in"
        locale={locale}
        callbackUrl={callbackUrl}
        initialError={authErrorMessage(rawError)}
      />
    </AuthShell>
  );
}
