export const ENTERPRISE_QUALIFICATION_STATUSES = [
  "qualified",
  "review",
  "not_qualified",
] as const;

export type EnterpriseQualificationStatus =
  (typeof ENTERPRISE_QUALIFICATION_STATUSES)[number];

export type EnterpriseBudget =
  | "under_500"
  | "500_1199"
  | "1200_1499"
  | "1500_2999"
  | "3000_5999"
  | "6000_plus"
  | "legacy_1k_3k"
  | "legacy_3k_5k"
  | "legacy_5k_10k"
  | "legacy_10k_plus"
  | "unknown";

export type EnterpriseScope =
  | "scoped_fix"
  | "advanced_custom_resource"
  | "server_setup"
  | "full_custom_server"
  | "ongoing_partnership";

export type EnterpriseStartWindow =
  | "within_30_days"
  | "one_to_three_months"
  | "three_plus_months"
  | "flexible"
  | "researching"
  | "unknown";

export type EnterpriseSubmissionMode = "canonical" | "legacy";

export type ApplicationKind = "enterprise" | "service" | "coaching";

export type EnterpriseLeadSource =
  | "enterprise_apply"
  | "enterprise_unqualified"
  | "service_apply"
  | "coaching_apply";

export type EnterprisePreferredContact = "email" | "discord";

export interface EnterpriseSubmission {
  applicationKind: ApplicationKind;
  serviceSlug: string | null;
  name: string;
  email: string;
  phone: string | null;
  discordUsername: string | null;
  projectDescription: string;
  goals: string | null;
  scope: EnterpriseScope | null;
  projectStage: string | null;
  language: string | null;
  timezone: string | null;
  availability: string | null;
  teamSize: string | null;
  timeline: string | null;
  budget: EnterpriseBudget;
  budgetRange: string | null;
  budgetMinimumMinor: number | null;
  budgetMaximumMinor: number | null;
  startWindow: EnterpriseStartWindow;
  preferredContact: EnterprisePreferredContact;
  contactConsent: boolean;
  marketingConsent: boolean;
}

export interface EnterpriseAttributionTouch {
  source?: string;
  medium?: string;
  campaign?: string;
  content?: string;
  term?: string;
  ts?: string;
  path?: string;
}

export interface EnterpriseAttribution {
  firstTouch: EnterpriseAttributionTouch | null;
  currentTouch: EnterpriseAttributionTouch | null;
  referralCode: string | null;
}

export interface EnterpriseRequestContext {
  attribution: EnterpriseAttribution;
}

export type EnterpriseValidationResult =
  | { ok: false; error: string }
  | { ok: true; spam: true }
  | { ok: true; spam: false; data: EnterpriseSubmission };
