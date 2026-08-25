import type {
  ApplicationKind,
  EnterpriseBudget,
  EnterprisePreferredContact,
  EnterpriseScope,
  EnterpriseStartWindow,
  EnterpriseSubmissionMode,
  EnterpriseValidationResult,
} from "@/lib/enterprise/types";
import { applicationService } from "@/lib/service-catalog";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const HONEYPOT_FIELDS = ["website", "companyWebsite", "_gotcha"] as const;

const LIMITS = {
  name: 120,
  email: 254,
  phone: 40,
  discordUsername: 100,
  projectDescription: 4000,
  goals: 2000,
  scope: 80,
  projectStage: 80,
  language: 100,
  timezone: 100,
  availability: 200,
  teamSize: 32,
  timeline: 100,
  budgetRange: 32,
  preferredContact: 16,
  serviceSlug: 1000,
} as const;

type ObjectRecord = Record<string, unknown>;

type StringRead =
  | { ok: true; value: string | null }
  | { ok: false; error: string };

function asRecord(value: unknown): ObjectRecord | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  return value as ObjectRecord;
}

function cleanSingleLine(value: string): string {
  return value
    .replace(/[\x00-\x1f\x7f]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function cleanMultiline(value: string): string {
  return value
    .replace(/\r\n?/g, "\n")
    .replace(/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/g, "")
    .trim();
}

function readString(
  record: ObjectRecord,
  keys: readonly string[],
  options: {
    label: string;
    max: number;
    required?: boolean;
    multiline?: boolean;
  },
): StringRead {
  const key = keys.find((candidate) => record[candidate] !== undefined);
  const raw = key ? record[key] : undefined;

  if (raw === undefined || raw === null || raw === "") {
    return options.required
      ? { ok: false, error: `${options.label} is required.` }
      : { ok: true, value: null };
  }
  if (typeof raw !== "string") {
    return { ok: false, error: `${options.label} must be text.` };
  }

  const value = options.multiline ? cleanMultiline(raw) : cleanSingleLine(raw);
  if (!value) {
    return options.required
      ? { ok: false, error: `${options.label} is required.` }
      : { ok: true, value: null };
  }
  if (value.length > options.max) {
    return { ok: false, error: `${options.label} is too long.` };
  }
  return { ok: true, value };
}

function readBoolean(
  record: ObjectRecord,
  key: string,
  label: string,
): { ok: true; value: boolean } | { ok: false; error: string } {
  const value = record[key];
  if (value === undefined) return { ok: true, value: false };
  if (typeof value !== "boolean") {
    return { ok: false, error: `${label} must be true or false.` };
  }
  return { ok: true, value };
}

function token(value: string): string {
  return value
    .toLowerCase()
    .replace(/[$,]/g, "")
    .replace(/\+/g, "_plus")
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "");
}

const BUDGET_ALIASES: Readonly<Record<string, Exclude<EnterpriseBudget, "unknown">>> = {
  under_500: "under_500",
  "0_499": "under_500",
  "500_1199": "500_1199",
  "1200_1499": "1200_1499",
  "1500_2999": "1500_2999",
  "3000_5999": "3000_5999",
  "6000_plus": "6000_plus",
  "1k_3k": "legacy_1k_3k",
  "1000_3000": "legacy_1k_3k",
  "under_3k": "legacy_1k_3k",
  "3k_5k": "legacy_3k_5k",
  "3000_5000": "legacy_3k_5k",
  "5k_10k": "legacy_5k_10k",
  "5000_10000": "legacy_5k_10k",
  "10k_plus": "legacy_10k_plus",
  "10000_plus": "legacy_10k_plus",
};

const BUDGET_BANDS: Readonly<
  Record<
    Exclude<EnterpriseBudget, "unknown">,
    { label: string; minimumMinor: number; maximumMinor: number | null }
  >
> = {
  under_500: { label: "Under €500", minimumMinor: 0, maximumMinor: 49_999 },
  "500_1199": { label: "€500–€1,199", minimumMinor: 50_000, maximumMinor: 119_999 },
  "1200_1499": { label: "€1,200–€1,499", minimumMinor: 120_000, maximumMinor: 149_999 },
  "1500_2999": { label: "€1,500–€2,999", minimumMinor: 150_000, maximumMinor: 299_999 },
  "3000_5999": { label: "€3,000–€5,999", minimumMinor: 300_000, maximumMinor: 599_999 },
  "6000_plus": { label: "€6,000+", minimumMinor: 600_000, maximumMinor: null },
  legacy_1k_3k: { label: "€1,000–€3,000", minimumMinor: 100_000, maximumMinor: 300_000 },
  legacy_3k_5k: { label: "€3,000–€5,000", minimumMinor: 300_000, maximumMinor: 500_000 },
  legacy_5k_10k: { label: "€5,000–€10,000", minimumMinor: 500_000, maximumMinor: 1_000_000 },
  legacy_10k_plus: { label: "€10,000+", minimumMinor: 1_000_000, maximumMinor: null },
};

function normalizeBudget(value: string | null):
  | {
      ok: true;
      budget: EnterpriseBudget;
      budgetRange: string | null;
      budgetMinimumMinor: number | null;
      budgetMaximumMinor: number | null;
    }
  | { ok: false; error: string } {
  if (!value) {
    return {
      ok: true,
      budget: "unknown",
      budgetRange: null,
      budgetMinimumMinor: null,
      budgetMaximumMinor: null,
    };
  }
  const budget = BUDGET_ALIASES[token(value)];
  if (!budget) return { ok: false, error: "Please select a valid budget range." };
  const band = BUDGET_BANDS[budget];
  return {
    ok: true,
    budget,
    budgetRange: band.label,
    budgetMinimumMinor: band.minimumMinor,
    budgetMaximumMinor: band.maximumMinor,
  };
}

const SCOPE_ALIASES: Readonly<Record<string, EnterpriseScope>> = {
  scoped_fix: "scoped_fix",
  installation: "scoped_fix",
  optimization: "scoped_fix",
  security: "scoped_fix",
  tebex: "scoped_fix",
  website: "scoped_fix",
  advanced_custom_resource: "advanced_custom_resource",
  custom_resource: "advanced_custom_resource",
  multi_system_integration: "advanced_custom_resource",
  server_setup: "server_setup",
  substantial_rebuild: "server_setup",
  full_build: "full_custom_server",
  full_custom_server: "full_custom_server",
  multiple_workstreams: "full_custom_server",
  multi_workstream: "full_custom_server",
  ongoing_partnership: "ongoing_partnership",
  ongoing_development: "ongoing_partnership",
};

function normalizeScope(value: string | null): EnterpriseScope | null {
  if (!value) return null;
  return SCOPE_ALIASES[token(value)] ?? null;
}

const START_ALIASES: Readonly<Record<string, Exclude<EnterpriseStartWindow, "unknown">>> = {
  asap: "within_30_days",
  immediately: "within_30_days",
  now: "within_30_days",
  within_30_days: "within_30_days",
  "0_30_days": "within_30_days",
  "2_weeks": "within_30_days",
  "4_weeks": "within_30_days",
  "1_month": "within_30_days",
  one_to_three_months: "one_to_three_months",
  "1_3_months": "one_to_three_months",
  "30_90_days": "one_to_three_months",
  "2_months": "one_to_three_months",
  "3_months": "one_to_three_months",
  three_plus_months: "three_plus_months",
  "3_plus_months": "three_plus_months",
  "90_plus_days": "three_plus_months",
  flexible: "flexible",
  no_rush: "flexible",
  researching: "researching",
  research: "researching",
  just_researching: "researching",
};

function normalizeStartWindow(value: string | null): EnterpriseStartWindow {
  if (!value) return "unknown";
  return START_ALIASES[token(value)] ?? "unknown";
}

function normalizeTokenField(value: string | null): string | null {
  if (!value) return null;
  const normalized = token(value).slice(0, 80);
  return normalized || null;
}

function hasFilledHoneypot(record: ObjectRecord): boolean {
  return HONEYPOT_FIELDS.some((key) => {
    const value = record[key];
    return typeof value === "string" ? value.trim().length > 0 : value != null;
  });
}

export function parseEnterpriseSubmission(
  input: unknown,
  mode: EnterpriseSubmissionMode,
  applicationKind: ApplicationKind = "enterprise",
): EnterpriseValidationResult {
  const record = asRecord(input);
  if (!record) return { ok: false, error: "Invalid request body." };
  if (hasFilledHoneypot(record)) return { ok: true, spam: true };

  const project = readString(record, ["projectDescription", "description"], {
    label: "Project description",
    max: LIMITS.projectDescription,
    required: true,
    multiline: true,
  });
  if (!project.ok) return project;

  const email = readString(record, ["email"], {
    label: "Email",
    max: LIMITS.email,
    required: true,
  });
  if (!email.ok) return email;
  const normalizedEmail = email.value?.toLowerCase() ?? "";
  if (!EMAIL_RE.test(normalizedEmail)) {
    return { ok: false, error: "Please enter a valid email address." };
  }

  const discord = readString(record, ["discordUsername", "discord"], {
    label: "Discord username",
    max: LIMITS.discordUsername,
  });
  if (!discord.ok) return discord;

  const name = readString(record, ["name"], {
    label: "Name",
    max: LIMITS.name,
    required: mode === "canonical",
  });
  if (!name.ok) return name;

  const goals = readString(record, ["objective", "goals"], {
    label: "Objective",
    max: LIMITS.goals,
    required: mode === "legacy",
    multiline: true,
  });
  if (!goals.ok) return goals;

  const language = readString(record, ["language"], {
    label: "Language",
    max: LIMITS.language,
    required: mode === "legacy",
  });
  if (!language.ok) return language;

  const phone = readString(record, ["phone"], {
    label: "Phone",
    max: LIMITS.phone,
  });
  if (!phone.ok) return phone;
  const scope = readString(record, ["scope"], {
    label: "Scope",
    max: LIMITS.scope,
  });
  if (!scope.ok) return scope;
  const projectStage = readString(record, ["projectStage", "stage"], {
    label: "Project stage",
    max: LIMITS.projectStage,
  });
  if (!projectStage.ok) return projectStage;
  const timezone = readString(record, ["timezone"], {
    label: "Timezone",
    max: LIMITS.timezone,
  });
  if (!timezone.ok) return timezone;
  const availability = readString(record, ["availability"], {
    label: "Availability",
    max: LIMITS.availability,
  });
  if (!availability.ok) return availability;
  const teamSize = readString(record, ["teamSize", "team"], {
    label: "Team size",
    max: LIMITS.teamSize,
  });
  if (!teamSize.ok) return teamSize;
  const timeline = readString(record, ["startWindow", "timeline"], {
    label: "Start window",
    max: LIMITS.timeline,
  });
  if (!timeline.ok) return timeline;
  const budgetRange = readString(record, ["budget", "budgetRange"], {
    label: "Budget range",
    max: LIMITS.budgetRange,
  });
  if (!budgetRange.ok) return budgetRange;
  const preferredContactInput = readString(record, ["preferredContact"], {
    label: "Preferred contact",
    max: LIMITS.preferredContact,
  });
  if (!preferredContactInput.ok) return preferredContactInput;
  const serviceSlugInput = readString(record, ["serviceSlug", "service"], {
    label: "Service",
    max: LIMITS.serviceSlug,
    required: applicationKind !== "enterprise",
  });
  if (!serviceSlugInput.ok) return serviceSlugInput;

  const selectedService = serviceSlugInput.value
    ? applicationService(serviceSlugInput.value)
    : null;
  if (applicationKind !== "enterprise" && !selectedService) {
    return { ok: false, error: "Please select a valid service." };
  }
  if (selectedService && selectedService.applicationKind !== applicationKind) {
    return { ok: false, error: "The selected service does not match this application." };
  }

  const contactConsent = readBoolean(record, "contactConsent", "Contact consent");
  if (!contactConsent.ok) return contactConsent;
  const marketingConsent = readBoolean(record, "marketingConsent", "Marketing consent");
  if (!marketingConsent.ok) return marketingConsent;

  const budget = normalizeBudget(budgetRange.value);
  if (!budget.ok) return budget;
  const normalizedScope = selectedService?.scope ?? normalizeScope(scope.value);
  if (mode === "canonical" && !normalizedScope) {
    return { ok: false, error: "Please select the type of work." };
  }
  const normalizedStage = normalizeTokenField(projectStage.value);
  const normalizedStartWindow = normalizeStartWindow(timeline.value);
  if (mode === "canonical" && !goals.value) {
    return { ok: false, error: "Primary objective is required." };
  }
  if (mode === "canonical" && !normalizedStage) {
    return { ok: false, error: "Project stage is required." };
  }
  if (mode === "canonical" && normalizedStartWindow === "unknown") {
    return { ok: false, error: "Please select when you intend to start." };
  }
  if (mode === "canonical" && budget.budget === "unknown") {
    return { ok: false, error: "Please select a budget range." };
  }
  if (mode === "canonical" && !contactConsent.value) {
    return { ok: false, error: "Please agree to be contacted about this request." };
  }

  const preferredContactRaw = preferredContactInput.value?.toLowerCase();
  if (preferredContactRaw && preferredContactRaw !== "email" && preferredContactRaw !== "discord") {
    return { ok: false, error: "Please select a valid preferred contact method." };
  }
  const preferredContact = (preferredContactRaw ?? "email") as EnterprisePreferredContact;
  if (preferredContact === "discord" && !discord.value) {
    return { ok: false, error: "Discord username is required for Discord contact." };
  }

  return {
    ok: true,
    spam: false,
    data: {
      applicationKind,
      serviceSlug: serviceSlugInput.value,
      name:
        name.value ??
        discord.value ??
        normalizedEmail.split("@")[0]?.slice(0, LIMITS.name) ??
        "Applicant",
      email: normalizedEmail,
      phone: phone.value,
      discordUsername: discord.value,
      projectDescription: project.value ?? "",
      goals: goals.value,
      scope: normalizedScope,
      projectStage: normalizedStage,
      language: language.value,
      timezone: timezone.value,
      availability: availability.value,
      teamSize: normalizeTokenField(teamSize.value),
      timeline: timeline.value,
      budget: budget.budget,
      budgetRange: budget.budgetRange,
      budgetMinimumMinor: budget.budgetMinimumMinor,
      budgetMaximumMinor: budget.budgetMaximumMinor,
      startWindow: normalizedStartWindow,
      preferredContact,
      contactConsent: contactConsent.value,
      marketingConsent: marketingConsent.value,
    },
  };
}
