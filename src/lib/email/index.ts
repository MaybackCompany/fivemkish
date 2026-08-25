/**
 * Email module public surface (ADR 0002, candidate 03b).
 *
 * The registry + EmailSender seam. Call sites migrate to `EmailSender.send`
 * in 03c; until then the old email-* files remain the live path.
 */

export { EmailSender, resolveRecipient } from "@/lib/email/sender";
export type { Recipient, SendResult, CampaignInput } from "@/lib/email/sender";
export { CAMPAIGNS } from "@/lib/email/campaigns";
export type {
  Campaign,
  CampaignCategory,
  ContactSubmissionReceivedData,
  EmailMessageClass,
  EnterpriseApplicationOutcomeData,
  InternalLeadAlertData,
  ServiceApplicationOutcomeData,
} from "@/lib/email/campaigns";
