import type { Metadata } from "next";
import { AuthForm } from "@/components/auth/AuthForms";
import { SignInPage as AuthShell } from "@/components/ui/sign-in";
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
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;

  return (
    <AuthShell
      title="Reset your password"
      description="Enter your email and we'll send a secure reset link if the account exists."
    >
      <AuthForm mode="forgot" locale={locale} />
    </AuthShell>
  );
}

