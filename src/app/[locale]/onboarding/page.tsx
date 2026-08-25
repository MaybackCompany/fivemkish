export const dynamic = "force-dynamic";

import { redirect } from "next/navigation";
import { getSession } from "@/lib/permissions";
import {
  memberGateWithSync,
  ACCESS_LEVEL,
  resolveEntitlementForSession,
} from "@/lib/access-control";
import { db } from "@/lib/db";
import OnboardingClient from "./OnboardingClient";
import { localePathPrefix } from "@/i18n/config";
import { resolveBillingTier } from "@/lib/billing-tier";
import { getVipCallQuota } from "@/lib/vip-call-quota";
import {
  resolveInitialAudience,
  shouldWaitForProvisioning,
} from "./onboarding-flow";

// Onboarding is a POST-PURCHASE flow. Logging in alone must never land a user
// here: logged-out visitors are sent to sign-in, and logged-in non-members are
// bounced to the store (where they can buy in) rather than the dashboard, which
// would itself bounce them onward. Only paying members reach the wizard.
export default async function OnboardingPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { locale } = await params;
  const query = await searchParams;
  const session = await getSession();

  if (!session?.user?.id) {
    redirect(`${localePathPrefix(locale)}/sign-in?callbackUrl=${localePathPrefix(locale)}/onboarding`);
  }

  const [gate, user, billing] = await Promise.all([
    memberGateWithSync(session),
    db.user.findUnique({
      where: { id: session.user.id },
      select: {
        onboardingCompletedAt: true,
        selectedAudiencePath: true,
        selectedPath: true,
      },
    }),
    resolveBillingTier(session.user.id),
  ]);

  if (!gate.isMember) {
    if (!shouldWaitForProvisioning(false, billing?.status)) {
      redirect(`${localePathPrefix(locale)}/services`);
    }

    return (
      <main className="min-h-screen flex items-center justify-center bg-background p-6">
        <div className="w-full max-w-md rounded-xl border border-border bg-card p-6 text-center">
          <h1 className="font-display text-2xl font-semibold text-foreground">
            Your access is still provisioning
          </h1>
          <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
            Your payment record is active, but member access is not ready yet.
            Nothing else is required from you.
          </p>
          <a
            href={`${localePathPrefix(locale)}/onboarding`}
            className="mt-6 inline-flex h-11 items-center justify-center rounded-lg bg-accent px-6 text-sm font-semibold text-accent-foreground transition-colors hover:bg-accent-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          >
            Check again
          </a>
        </div>
      </main>
    );
  }

  if (user?.onboardingCompletedAt) {
    redirect(`${localePathPrefix(locale)}/dashboard`);
  }

  const entitlement = await resolveEntitlementForSession(
    session,
    billing?.cadence ?? null,
  );
  const vipCallQuota = await getVipCallQuota(session.user.id, entitlement);

  // Enterprise receives the separate scoped strategy call; monthly/yearly VIP
  // receives its recurring mentorship-call action. Both decisions are resolved
  // server-side so the client cannot grant itself booking access.
  const isEnterprise = gate.effectiveLevel >= ACCESS_LEVEL.ENTERPRISE;
  const pathQuery = Array.isArray(query.path) ? query.path[0] : query.path;
  const initialAudience = resolveInitialAudience(
    user?.selectedAudiencePath,
    user?.selectedPath,
    pathQuery,
  );

  return (
    <OnboardingClient
      isEnterprise={isEnterprise}
      vipCallQuota={vipCallQuota}
      initialPath={initialAudience.value}
      initialPathPersisted={initialAudience.persisted}
    />
  );
}
