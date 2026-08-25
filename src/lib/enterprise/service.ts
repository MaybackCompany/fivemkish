import { EmailSender } from "@/lib/email/index";
import {
  notifyOwner,
  type OwnerAlertDelivery,
  type OwnerAlertEvent,
} from "@/lib/owner-alert";
import {
  persistEnterpriseApplication,
  type EnterprisePersistenceInput,
  type EnterprisePersistenceResult,
} from "@/lib/enterprise/persistence";
import { qualifyEnterpriseApplication } from "@/lib/enterprise/qualification";
import type {
  ApplicationKind,
  EnterpriseLeadSource,
  EnterpriseQualificationStatus,
  EnterpriseRequestContext,
  EnterpriseSubmissionMode,
} from "@/lib/enterprise/types";
import { parseEnterpriseSubmission } from "@/lib/enterprise/validation";
import { applicationService, serviceBundleLabel } from "@/lib/service-catalog";

export interface EnterpriseServiceDependencies {
  persist: (
    input: EnterprisePersistenceInput,
  ) => Promise<EnterprisePersistenceResult>;
  notify: (event: OwnerAlertEvent) => Promise<unknown>;
  sendCampaign: (
    campaignId: string,
    recipient: { email: string },
    data: Record<string, unknown>,
  ) => Promise<unknown>;
  ownerInboxEmail?: () => string | null;
}

const DEFAULT_DEPENDENCIES: EnterpriseServiceDependencies = {
  persist: persistEnterpriseApplication,
  notify: notifyOwner,
  sendCampaign: (campaignId, recipient, data) =>
    EmailSender.send(campaignId, recipient, data),
  ownerInboxEmail: () => process.env.CONTACT_INBOX_EMAIL?.trim() || null,
};

export type EnterpriseServiceResult =
  | { ok: false; error: string }
  | { ok: true; spam: true; id: null; status: "review" }
  | {
      ok: true;
      spam: false;
      id: string;
      leadId: string | null;
      status: EnterpriseQualificationStatus;
    };

function leadSource(
  status: EnterpriseQualificationStatus,
  applicationKind: ApplicationKind,
): EnterpriseLeadSource {
  if (applicationKind === "service") return "service_apply";
  if (applicationKind === "coaching") return "coaching_apply";
  return status === "not_qualified"
    ? "enterprise_unqualified"
    : "enterprise_apply";
}

function applicationLabel(applicationKind: ApplicationKind): string {
  if (applicationKind === "coaching") return "Coaching";
  if (applicationKind === "service") return "Service";
  return "Enterprise";
}

function ownerPolicy(status: EnterpriseQualificationStatus): {
  intent: "high" | "low";
  delivery: OwnerAlertDelivery;
} {
  return status === "not_qualified"
    ? { intent: "low", delivery: "channel" }
    : { intent: "high", delivery: "both" };
}

export async function submitEnterpriseApplication(
  rawInput: unknown,
  submittedVia: EnterpriseSubmissionMode,
  context: EnterpriseRequestContext,
  dependencies: EnterpriseServiceDependencies = DEFAULT_DEPENDENCIES,
  applicationKind: ApplicationKind = "enterprise",
): Promise<EnterpriseServiceResult> {
  const parsed = parseEnterpriseSubmission(rawInput, submittedVia, applicationKind);
  if (!parsed.ok) return parsed;
  if (parsed.spam) {
    return { ok: true, spam: true, id: null, status: "review" };
  }

  const selectedService = parsed.data.serviceSlug
    ? applicationService(parsed.data.serviceSlug)
    : null;
  const selectedServiceLabel = parsed.data.serviceSlug
    ? serviceBundleLabel(parsed.data.serviceSlug)
    : "Enterprise";
  const qualification = qualifyEnterpriseApplication({
    scope: parsed.data.scope,
    projectStage: parsed.data.projectStage,
    budgetMinimumMinor: parsed.data.budgetMinimumMinor,
    budgetMaximumMinor: parsed.data.budgetMaximumMinor,
    startWindow: parsed.data.startWindow,
    minimumBudgetMinorOverride: selectedService?.minimumBudgetMinor,
  });
  const source = leadSource(qualification.status, applicationKind);
  const policy = ownerPolicy(qualification.status);
  const label = applicationLabel(applicationKind);
  const persisted = await dependencies.persist({
    submission: parsed.data,
    submittedVia,
    qualification,
    leadSource: source,
    ownerDelivery: policy.delivery,
    attribution: context.attribution,
  });

  const deliveries: Promise<unknown>[] = [
    dependencies.notify({
      kind: "lead",
      source,
      title: `New ${label} application`,
      email: parsed.data.email,
      name: parsed.data.name,
      discordUsername: parsed.data.discordUsername,
      intent: policy.intent,
      delivery: policy.delivery,
      details: {
        Qualification: qualification.status,
        Budget: parsed.data.budgetRange ?? "Not supplied",
        "Required floor": qualification.minimumBudgetMinor
          ? `€${Math.round(qualification.minimumBudgetMinor / 100).toLocaleString("en")}`
          : "Manual review",
        "Start window": parsed.data.startWindow,
        Scope: parsed.data.scope,
        Service: selectedServiceLabel,
        Project: parsed.data.projectDescription,
        "Application ID": persisted.id,
      },
    }),
  ];

  if (parsed.data.contactConsent) {
    deliveries.push(
      dependencies.sendCampaign(
        applicationKind === "enterprise"
          ? {
              qualified: "enterprise.qualified",
              review: "enterprise.review",
              not_qualified: "enterprise.notQualified",
            }[qualification.status]
          : {
              qualified: "service.qualified",
              review: "service.review",
              not_qualified: "service.notQualified",
        }[qualification.status],
        { email: parsed.data.email },
        applicationKind === "enterprise"
          ? { name: parsed.data.name }
          : { name: parsed.data.name, service: selectedServiceLabel || label },
      ),
    );
  }

  const ownerInboxEmail = dependencies.ownerInboxEmail?.();
  if (ownerInboxEmail) {
    deliveries.push(
      dependencies.sendCampaign(
        "internal.leadAlert",
        { email: ownerInboxEmail },
        {
          kind: applicationKind,
          name: parsed.data.name,
          email: parsed.data.email,
          source,
          status: qualification.status,
          summary: [
            `Scope: ${parsed.data.scope}`,
            `Service: ${selectedServiceLabel}`,
            `Budget: ${parsed.data.budgetRange ?? "Not supplied"}`,
            `Start: ${parsed.data.startWindow}`,
            `Project: ${parsed.data.projectDescription}`,
          ].join("\n"),
        },
      ),
    );
  }

  await Promise.allSettled(deliveries);

  return {
    ok: true,
    spam: false,
    id: persisted.id,
    leadId: persisted.leadId,
    status: qualification.status,
  };
}
