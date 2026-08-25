import { db } from "@/lib/db";
import type { OwnerAlertDelivery } from "@/lib/owner-alert";
import type { EnterpriseQualification } from "@/lib/enterprise/qualification";
import type {
  EnterpriseAttribution,
  EnterpriseLeadSource,
  EnterpriseSubmission,
  EnterpriseSubmissionMode,
} from "@/lib/enterprise/types";

export interface EnterprisePersistenceInput {
  submission: EnterpriseSubmission;
  submittedVia: EnterpriseSubmissionMode;
  qualification: EnterpriseQualification;
  leadSource: EnterpriseLeadSource;
  ownerDelivery: OwnerAlertDelivery;
  attribution: EnterpriseAttribution;
}

export interface EnterprisePersistenceResult {
  id: string;
  leadId: string | null;
}

function attributionJson(attribution: EnterpriseAttribution): string {
  return JSON.stringify(attribution);
}

function leadMeta(input: EnterprisePersistenceInput): string {
  return JSON.stringify({
    [input.submission.applicationKind]: {
      qualificationStatus: input.qualification.status,
      qualificationRule: input.qualification.rule,
      budget: input.submission.budget,
      budgetMinimumMinor: input.submission.budgetMinimumMinor,
      budgetMaximumMinor: input.submission.budgetMaximumMinor,
      startWindow: input.submission.startWindow,
      scope: input.submission.scope,
      projectStage: input.submission.projectStage,
      preferredContact: input.submission.preferredContact,
      contactConsent: input.submission.contactConsent,
      marketingConsent: input.submission.marketingConsent,
      attribution: input.attribution,
      serviceSlug: input.submission.serviceSlug,
    },
  });
}

/** Persist the application and optional Lead link atomically. */
export async function persistEnterpriseApplication(
  input: EnterprisePersistenceInput,
): Promise<EnterprisePersistenceResult> {
  return db.$transaction(async (tx) => {
    const existingLead = await tx.lead.findFirst({
      where: { email: input.submission.email },
      orderBy: { createdAt: "desc" },
      select: { id: true },
    });

    let leadId = existingLead?.id ?? null;
    if (!leadId) {
      const lead = await tx.lead.create({
        data: {
          email: input.submission.email,
          name: input.submission.name,
          phone: input.submission.phone,
          message: input.submission.projectDescription,
          discordUsername: input.submission.discordUsername,
          source: input.leadSource,
          leadMagnet: `${input.submission.applicationKind}_application`,
          metaJson: leadMeta(input),
          // Enterprise applications are operational CRM records. Explicit
          // marketing consent is required before the nurture cron can use one.
          unsubscribedAt: input.submission.marketingConsent ? null : new Date(),
        },
        select: { id: true },
      });
      leadId = lead.id;
    } else if (input.submission.marketingConsent) {
      await tx.lead.update({
        where: { id: leadId },
        data: { unsubscribedAt: null },
      });
    }

    const application = await tx.enterpriseApplication.create({
      data: {
        applicationKind: input.submission.applicationKind,
        serviceSlug: input.submission.serviceSlug,
        name: input.submission.name,
        email: input.submission.email,
        phone: input.submission.phone,
        discordUsername: input.submission.discordUsername,
        projectDescription: input.submission.projectDescription,
        goals: input.submission.goals,
        scope: input.submission.scope,
        projectStage: input.submission.projectStage,
        language: input.submission.language,
        timezone: input.submission.timezone,
        availability: input.submission.availability,
        teamSize: input.submission.teamSize,
        timeline: input.submission.timeline,
        budgetCode: input.submission.budget,
        budgetRange: input.submission.budgetRange,
        budgetMinimumMinor: input.submission.budgetMinimumMinor,
        budgetMaximumMinor: input.submission.budgetMaximumMinor,
        startWindow: input.submission.startWindow,
        preferredContact: input.submission.preferredContact,
        contactConsent: input.submission.contactConsent,
        marketingConsent: input.submission.marketingConsent,
        source: input.leadSource,
        qualificationStatus: input.qualification.status,
        qualificationRule: input.qualification.rule,
        attributionJson: attributionJson(input.attribution),
        referralCode: input.attribution.referralCode,
        ownerDelivery: input.ownerDelivery,
        submittedVia: input.submittedVia,
        leadId,
      },
      select: { id: true },
    });

    return { id: application.id, leadId };
  });
}
