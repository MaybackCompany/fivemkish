import type { Metadata } from "next";
import { AuthForm } from "@/components/auth/AuthForms";
import { SignInPage as AuthShell } from "@/components/ui/sign-in";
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
  searchParams: Promise<{ token?: string }>;
}) {
  const { locale } = await params;
  const { token } = await searchParams;

  return (
    <AuthShell
      title="Choose a new password"
      description="Pick a fresh password to protect your billing, courses, and community access."
    >
      <AuthForm mode="reset" locale={locale} token={token} />
    </AuthShell>
  );
}

