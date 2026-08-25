import type {
  EnterpriseQualificationStatus,
  EnterpriseScope,
  EnterpriseStartWindow,
} from "@/lib/enterprise/types";

export const ENTERPRISE_SCOPE_FLOORS_MINOR: Readonly<
  Record<EnterpriseScope, number>
> = {
  scoped_fix: 50_000,
  ongoing_partnership: 100_000,
  advanced_custom_resource: 120_000,
  server_setup: 150_000,
  full_custom_server: 300_000,
};

export interface EnterpriseQualification {
  status: EnterpriseQualificationStatus;
  rule: string;
  minimumBudgetMinor: number | null;
}

export function canCheckoutEnterpriseApplication(
  application: {
    applicationKind: string;
    email: string;
    qualificationStatus: string;
    status: string;
  } | null,
  buyerEmail: string,
): boolean {
  return Boolean(
    application &&
      application.applicationKind === "enterprise" &&
      application.status === "accepted" &&
      ["qualified", "review"].includes(application.qualificationStatus) &&
      application.email.trim().toLowerCase() === buyerEmail.trim().toLowerCase(),
  );
}

export function qualifyEnterpriseApplication(input: {
  scope: EnterpriseScope | null;
  projectStage: string | null;
  budgetMinimumMinor: number | null;
  budgetMaximumMinor: number | null;
  startWindow: EnterpriseStartWindow;
  minimumBudgetMinorOverride?: number;
}): EnterpriseQualification {
  const floor = input.minimumBudgetMinorOverride
    ?? (input.scope ? ENTERPRISE_SCOPE_FLOORS_MINOR[input.scope] : null);

  // Missing values can only arrive through the backward-compatible legacy
  // endpoint. Preserve them for a human review instead of inventing a result.
  if (!floor || input.startWindow === "unknown") {
    return { status: "review", rule: "legacy_or_incomplete", minimumBudgetMinor: floor };
  }

  if (
    input.projectStage === "researching" ||
    input.startWindow === "researching" ||
    input.startWindow !== "within_30_days"
  ) {
    return {
      status: "not_qualified",
      rule: `${input.scope}:start_window`,
      minimumBudgetMinor: floor,
    };
  }

  if (
    input.budgetMaximumMinor !== null &&
    input.budgetMaximumMinor < floor
  ) {
    return {
      status: "not_qualified",
      rule: `${input.scope}:below_floor`,
      minimumBudgetMinor: floor,
    };
  }

  if (
    input.budgetMinimumMinor !== null &&
    input.budgetMinimumMinor >= floor
  ) {
    return {
      status: "qualified",
      rule: `${input.scope}:meets_floor`,
      minimumBudgetMinor: floor,
    };
  }

  return {
    status: "review",
    rule: `${input.scope}:overlaps_floor`,
    minimumBudgetMinor: floor,
  };
}
