import { db } from "@/lib/db";
import { EmailSender } from "@/lib/email/index";
import { notifyOwner, type OwnerAlertEvent } from "@/lib/owner-alert";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const ARTICLE_SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const HONEYPOT_FIELDS = ["companyWebsite", "website", "_gotcha"] as const;

const LIMITS = {
  email: 254,
  name: 120,
  phone: 40,
  message: 4000,
  discordUsername: 100,
  leadMagnet: 191,
  articleSlug: 120,
  metaJson: 8000,
} as const;

type ObjectRecord = Record<string, unknown>;

export type PublicInquirySource =
  | "contact_form"
  | "partner_inquiry"
  | "talent_inquiry";

const PUBLIC_INQUIRY_SOURCES = new Set<PublicInquirySource>([
  "contact_form",
  "partner_inquiry",
  "talent_inquiry",
]);

export interface ContactLeadRecord {
  email: string;
  name: string | null;
  phone: string | null;
  message: string | null;
  discordUsername: string | null;
  source: PublicInquirySource;
  leadMagnet: string;
  articleSlug: string | null;
  metaJson: string;
  unsubscribedAt: Date | null;
}

export interface ContactServiceDependencies {
  persist: (record: ContactLeadRecord) => Promise<{ id: string }>;
  notify: (event: OwnerAlertEvent) => Promise<unknown>;
  sendCampaign: (
    campaignId: string,
    recipient: { email: string },
    data: Record<string, unknown>,
  ) => Promise<unknown>;
  ownerInboxEmail?: () => string | null;
  now: () => Date;
}

const DEFAULT_DEPENDENCIES: ContactServiceDependencies = {
  persist: (record) =>
    db.lead.create({
      data: record,
      select: { id: true },
    }),
  notify: notifyOwner,
  sendCampaign: (campaignId, recipient, data) =>
    EmailSender.send(campaignId, recipient, data),
  ownerInboxEmail: () => process.env.CONTACT_INBOX_EMAIL?.trim() || null,
  now: () => new Date(),
};

export type ContactServiceResult =
  | { ok: false; error: string }
  | { ok: true; spam: true; leadId: null }
  | {
      ok: true;
      spam: false;
      leadId: string;
      contact: {
        email: string;
        name: string | null;
        source: PublicInquirySource;
        articleSlug: string | null;
      };
    };

function asRecord(value: unknown): ObjectRecord | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  return value as ObjectRecord;
}

type StringRead =
  | { ok: true; value: string | null }
  | { ok: false; error: string };

function readString(
  record: ObjectRecord,
  key: string,
  label: string,
  max: number,
  required = false,
): StringRead {
  const value = record[key];
  if (value === undefined || value === null || value === "") {
    return required
      ? { ok: false, error: `${label} is required.` }
      : { ok: true, value: null };
  }
  if (typeof value !== "string") {
    return { ok: false, error: `${label} must be a string.` };
  }
  const trimmed = value.trim();
  if (!trimmed) {
    return required
      ? { ok: false, error: `${label} is required.` }
      : { ok: true, value: null };
  }
  if (trimmed.length > max) {
    return { ok: false, error: `${label} is too long.` };
  }
  return { ok: true, value: trimmed };
}

function detailValue(meta: ObjectRecord, key: string): string | number | null {
  const value = meta[key];
  return typeof value === "string" || typeof value === "number" ? value : null;
}

function hasFilledHoneypot(record: ObjectRecord): boolean {
  return HONEYPOT_FIELDS.some((key) => {
    const value = record[key];
    return typeof value === "string" ? value.trim().length > 0 : value != null;
  });
}

function readConsent(
  record: ObjectRecord,
  meta: ObjectRecord,
  key: "transactionalConsent" | "marketingConsent",
  label: string,
): { ok: true; value: boolean } | { ok: false; error: string } {
  const topLevel = record[key];
  const nested = meta[key];
  if (topLevel !== undefined && nested !== undefined && topLevel !== nested) {
    return { ok: false, error: `${label} is inconsistent.` };
  }
  const value = topLevel !== undefined ? topLevel : nested;
  if (value === undefined) return { ok: true, value: false };
  if (typeof value !== "boolean") {
    return { ok: false, error: `${label} must be true or false.` };
  }
  return { ok: true, value };
}

export async function submitContactLead(
  input: unknown,
  dependencies: ContactServiceDependencies = DEFAULT_DEPENDENCIES,
): Promise<ContactServiceResult> {
  const record = asRecord(input);
  if (!record) return { ok: false, error: "Invalid request body." };
  if (
    typeof record.source !== "string" ||
    !PUBLIC_INQUIRY_SOURCES.has(record.source as PublicInquirySource)
  ) {
    return { ok: false, error: "Invalid lead source." };
  }
  const source = record.source as PublicInquirySource;
  if (hasFilledHoneypot(record)) {
    return { ok: true, spam: true, leadId: null };
  }

  const emailInput = readString(record, "email", "Email", LIMITS.email, true);
  if (!emailInput.ok) return emailInput;
  const email = emailInput.value?.toLowerCase() ?? "";
  if (!EMAIL_RE.test(email)) {
    return { ok: false, error: "Please provide a valid email address." };
  }

  const name = readString(record, "name", "Name", LIMITS.name);
  if (!name.ok) return name;
  const phone = readString(record, "phone", "Phone", LIMITS.phone);
  if (!phone.ok) return phone;
  const message = readString(record, "message", "Message", LIMITS.message);
  if (!message.ok) return message;
  const discordUsername = readString(
    record,
    "discordUsername",
    "Discord username",
    LIMITS.discordUsername,
  );
  if (!discordUsername.ok) return discordUsername;
  const leadMagnet = readString(
    record,
    "leadMagnet",
    "Lead magnet",
    LIMITS.leadMagnet,
  );
  if (!leadMagnet.ok) return leadMagnet;
  const articleSlug = readString(
    record,
    "articleSlug",
    "Article slug",
    LIMITS.articleSlug,
  );
  if (!articleSlug.ok) return articleSlug;
  if (articleSlug.value && !ARTICLE_SLUG_RE.test(articleSlug.value)) {
    return { ok: false, error: "Invalid article slug." };
  }

  const rawMeta = record.meta;
  if (
    rawMeta !== undefined &&
    (!rawMeta || typeof rawMeta !== "object" || Array.isArray(rawMeta))
  ) {
    return { ok: false, error: "Meta must be an object." };
  }
  const meta = (rawMeta ?? {}) as ObjectRecord;
  const transactionalConsent = readConsent(
    record,
    meta,
    "transactionalConsent",
    "Transactional consent",
  );
  if (!transactionalConsent.ok) return transactionalConsent;
  const marketingConsent = readConsent(
    record,
    meta,
    "marketingConsent",
    "Marketing consent",
  );
  if (!marketingConsent.ok) return marketingConsent;
  const normalizedMeta = {
    ...meta,
    transactionalConsent: transactionalConsent.value,
    marketingConsent: marketingConsent.value,
  };
  let metaJson: string;
  try {
    metaJson = JSON.stringify(normalizedMeta);
  } catch {
    return { ok: false, error: "Meta must contain valid JSON values." };
  }
  if (metaJson.length > LIMITS.metaJson) {
    return { ok: false, error: "Meta is too large." };
  }

  const contact: ContactLeadRecord = {
    email,
    name: name.value,
    phone: phone.value,
    message: message.value,
    discordUsername: discordUsername.value,
    source,
    leadMagnet: leadMagnet.value ?? `public-${source.replaceAll("_", "-")}`,
    articleSlug: articleSlug.value,
    metaJson,
    unsubscribedAt: marketingConsent.value ? null : dependencies.now(),
  };
  const persisted = await dependencies.persist(contact);

  const deliveries: Promise<unknown>[] = [
    dependencies.notify({
      kind: "lead",
      source,
      title:
        source === "partner_inquiry"
          ? "New partnership inquiry"
          : source === "talent_inquiry"
            ? "New talent inquiry"
            : "New contact inquiry",
      email: contact.email,
      name: contact.name,
      discordUsername: contact.discordUsername,
      delivery: "channel",
      details: {
        "Lead ID": persisted.id,
        Phone: contact.phone,
        Message: contact.message,
        "Project type": detailValue(meta, "projectType"),
        "Project stage": detailValue(meta, "projectStage"),
        Budget: detailValue(meta, "budgetRange"),
        "Start window": detailValue(meta, "startDate"),
        "Preferred contact": detailValue(meta, "preferredContact"),
        "First-touch source": detailValue(meta, "firstTouchSource"),
        "Current path": detailValue(meta, "currentPath"),
        Company: detailValue(meta, "company"),
        "Company URL": detailValue(meta, "companyUrl"),
        "Collaboration type": detailValue(meta, "collaborationType"),
        "Member benefit": detailValue(meta, "memberBenefit"),
        Area: detailValue(meta, "area"),
        "Collaboration preference": detailValue(meta, "collaborationPreference"),
        "FiveM experience": detailValue(meta, "fivemExperience"),
        "Proof URL": detailValue(meta, "proofUrl"),
        Availability: detailValue(meta, "availability"),
      },
    }),
  ];

  if (transactionalConsent.value) {
    deliveries.push(
      dependencies.sendCampaign(
        "contact.submissionReceived",
        { email: contact.email },
        { name: contact.name ?? "there" },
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
          kind: "contact",
          name: contact.name ?? "Unknown",
          email: contact.email,
          source,
          summary: [
            `Type: ${detailValue(meta, "projectType") ?? detailValue(meta, "collaborationType") ?? detailValue(meta, "area") ?? "Not supplied"}`,
            `Company: ${detailValue(meta, "company") ?? "Not supplied"}`,
            `Proof: ${detailValue(meta, "proofUrl") ?? "Not supplied"}`,
            `Message: ${contact.message ?? "Not supplied"}`,
          ].join("\n"),
        },
      ),
    );
  }
  await Promise.allSettled(deliveries);

  return {
    ok: true,
    spam: false,
    leadId: persisted.id,
    contact: {
      email: contact.email,
      name: contact.name,
      source: contact.source,
      articleSlug: contact.articleSlug,
    },
  };
}
