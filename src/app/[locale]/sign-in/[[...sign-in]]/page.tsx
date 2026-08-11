import type { Metadata } from "next";
import { AuthForm } from "@/components/auth/AuthForms";
import {
  SignInPage as AuthShell,
} from "@/components/ui/sign-in";
import { LandingNav } from "@/components/about/LandingNav";
import { NOINDEX_ROBOTS } from "@/lib/seo-meta";

// Audit 2026-07-12: /en/sign-in served an indexable 200 (robots.txt "/login/*"
// never matches this slug). Auth pages must not be indexed.
export const metadata: Metadata = {
  title: "Sign in | FiveM Coach",
  robots: NOINDEX_ROBOTS,
};

export default async function SignInPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  return (
    <>
      <LandingNav />
      <AuthShell
        title="Welcome back"
        description="Sign in to pick up your build plan, community, and academy progress."
      >
        <AuthForm mode="sign-in" locale={locale} />
      </AuthShell>
    </>
  );
}

