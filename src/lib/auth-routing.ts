import type { Session } from "next-auth";
import { db } from "@/lib/db";
import { entitlementsFor } from "@/lib/access-control";
import { localePathPrefix } from "@/i18n/config";

/**
 * Route a freshly-established session to its landing surface:
 *   - NON-member  → /<locale>#pricing  (they just made an account to buy — land
 *                   them on the plans, not the empty member store).
 *   - member, onboarding incomplete → /<locale>/onboarding  (post-purchase wizard).
 *   - member, onboarded → /<locale>/dashboard.
 *
 * Membership is resolved via `entitlementsFor(session)` — the SAME canonical
 * check the dashboard uses (admin/lifetime/effectiveLevel), not a looser
 * DB-direct read, so the two decisions can never disagree.
 *
 * Shared by password-login and verify-code so every post-auth entry routes from
 * one source of truth.
 */
export async function resolveDestination(
  session: Session | null,
  locale: string,
): Promise<string> {
  const entitlements = await entitlementsFor(session);
  if (!entitlements.isMember) {
    return `${localePathPrefix(locale) || "/"}#pricing`;
  }
  // Onboarding is a POST-PURCHASE flow → members-only. Mirror the dashboard:
  // a member who has not finished the wizard goes straight to it.
  const userId = entitlements.userId;
  if (userId) {
    const user = await db.user.findUnique({
      where: { id: userId },
      select: { onboardingCompletedAt: true },
    });
    if (!user?.onboardingCompletedAt) {
      return `${localePathPrefix(locale)}/onboarding`;
    }
  }
  return `${localePathPrefix(locale)}/dashboard`;
}

