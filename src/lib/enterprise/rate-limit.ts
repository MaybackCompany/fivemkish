import { checkAuthRateLimit } from "@/lib/auth-rate-limit";
import { enterpriseRateLimitKey } from "@/lib/enterprise/request-context";

export interface EnterpriseRateLimitResult {
  allowed: boolean;
  retryAfter?: number;
  unavailable?: boolean;
}

/** Both public Enterprise endpoints share one durable bucket per client. */
export async function checkEnterpriseRateLimit(
  request: Request,
): Promise<EnterpriseRateLimitResult> {
  try {
    return await checkAuthRateLimit(
      "enterprise_intake_submit",
      enterpriseRateLimitKey(request),
    );
  } catch {
    return { allowed: false, unavailable: true, retryAfter: 60 };
  }
}
