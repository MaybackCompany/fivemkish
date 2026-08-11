import type { Metadata } from "next";
import { AuthForm } from "@/components/auth/AuthForms";
import { SignInPage as AuthShell } from "@/components/ui/sign-in";
import { LandingNav } from "@/components/about/LandingNav";
import { NOINDEX_ROBOTS } from "@/lib/seo-meta";

export const metadata: Metadata = {
  title: "Create your account | FiveM Coach",
  robots: NOINDEX_ROBOTS,
};

export default async function SignUpPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  return (
    <>
      <LandingNav />
      <AuthShell
        title="Create your account"
        description="Save your path, join the community, and start your build plan. Free to start — no plan required."
      >
        <AuthForm mode="sign-up" locale={locale} />
      </AuthShell>
    </>
  );
}

