import type { Metadata } from "next";
import { AuthForm } from "@/components/auth/AuthForms";
import { AuthShell } from "@/components/auth/AuthShell";
import {
  authRouteWithCallback,
  normalizeLocalCallback,
} from "@/components/auth/routing";
import { NOINDEX_ROBOTS } from "@/lib/seo-meta";

export const metadata: Metadata = {
  title: "Create your account | FiveM Coach",
  robots: NOINDEX_ROBOTS,
};

export default async function SignUpPage({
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
      title="Create your account"
      description="Enter your details to start building with FiveMCoach."
      alternate={{
        prompt: "Already have an account?",
        label: "Sign in",
        href: authRouteWithCallback(locale, "/sign-in", callbackUrl),
      }}
    >
      <AuthForm mode="sign-up" locale={locale} callbackUrl={callbackUrl} />
    </AuthShell>
  );
}
