import { isAudiencePath, type AudiencePath } from "@/lib/audience-path";

export interface InitialAudience {
  value: AudiencePath | null;
  persisted: boolean;
}

export function resolveInitialAudience(
  savedAudience: unknown,
  savedLearningPath: unknown,
  queryPath: unknown,
): InitialAudience {
  if (isAudiencePath(savedAudience)) {
    return { value: savedAudience, persisted: true };
  }
  if (savedLearningPath === "server_owner" || savedLearningPath === "developer") {
    return { value: savedLearningPath, persisted: true };
  }
  if (isAudiencePath(queryPath)) {
    return { value: queryPath, persisted: false };
  }
  return { value: null, persisted: false };
}

export function shouldWaitForProvisioning(
  isMember: boolean,
  billingStatus: string | null | undefined,
): boolean {
  return (
    !isMember &&
    (billingStatus === "active" ||
      billingStatus === "trialing" ||
      billingStatus === "lifetime")
  );
}

type Fetcher = (
  input: string,
  init: { method: "POST" },
) => Promise<Response>;

export async function completeOnboarding(
  request: Fetcher = fetch,
): Promise<void> {
  const response = await request("/api/user/onboarding-complete", {
    method: "POST",
  });
  if (response.ok) return;

  const body = (await response.json().catch(() => null)) as {
    error?: unknown;
  } | null;
  throw new Error(
    typeof body?.error === "string"
      ? body.error
      : "Could not finish onboarding. Please try again.",
  );
}
