import { db } from "@/lib/db";
import { NURTURE_SCHEDULE, getLeadEmailTemplate } from "@/lib/lead-emails";
import { sendEmail } from "@/lib/email";
import { getLeadUnsubscribeUrl } from "@/lib/lead-unsubscribe";
import { withPostgresAdvisoryTransactionLock } from "@/lib/postgres-advisory-lock";

const NURTURE_SOURCES = [
  "exit_intent",
  "time_popup",
  "quiz",
  "audit",
  "lead_magnet",
  "intake",
] as const;

function hasExplicitMarketingConsent(metaJson: string | null | undefined): boolean {
  try {
    return JSON.parse(metaJson ?? "{}")?.marketingConsent === true;
  } catch {
    return false;
  }
}

// ─── Lead Nurture Processing ────────────────────────────────

/**
 * Process all unconverted leads and send any due nurture emails.
 *
 * Called by the cron system. For each lead:
 * 1. Calculate how many days since capture
 * 2. Determine which emails are due based on NURTURE_SCHEDULE
 * 3. Skip any emails already sent (check LeadEmail records)
 * 4. Create LeadEmail record + send for each due email
 *
 * Returns a summary of actions taken.
 */
export async function processLeadNurture(): Promise<{
  processed: number;
  emailsSent: number;
  skipped: number;
  errors: number;
}> {
  let processed = 0;
  let emailsSent = 0;
  let skipped = 0;
  let errors = 0;

  try {
    // Suppressed leads are excluded at the source so a previous unsubscribe
    // can never enter the nurture loop again.
    const leads = await db.lead.findMany({
      where: {
        convertedToUser: false,
        unsubscribedAt: null,
        source: { in: [...NURTURE_SOURCES] },
      },
      include: {
        emails: {
          select: { template: true },
        },
      },
    });

    const now = Date.now();

    for (const lead of leads) {
      if (!hasExplicitMarketingConsent(lead.metaJson)) {
        skipped++;
        continue;
      }
      processed++;

      const leadAgeMs = now - lead.createdAt.getTime();
      const leadAgeDays = Math.floor(leadAgeMs / (24 * 60 * 60 * 1000));

      // Set of templates already sent to this lead
      const sentTemplates = new Set(lead.emails.map((e) => e.template));

      for (const step of NURTURE_SCHEDULE) {
        // Skip if not yet time for this email
        if (leadAgeDays < step.dayOffset) continue;

        // Skip if already sent
        if (sentTemplates.has(step.template)) {
          skipped++;
          continue;
        }

        try {
          const outcome = await withPostgresAdvisoryTransactionLock(
            `lead-email:${lead.id}:${step.template}`,
            async () => {
              const alreadyDelivered = await db.leadEmail.findUnique({
                where: {
                  leadId_template: { leadId: lead.id, template: step.template },
                },
              });
              if (alreadyDelivered) return "skipped" as const;

              // Re-check immediately before sending in case consent or
              // conversion changed after this cron batch was loaded.
              const preference = await db.lead.findUnique({
                where: { id: lead.id },
                select: {
                  unsubscribedAt: true,
                  metaJson: true,
                  convertedToUser: true,
                },
              });
              if (
                !preference ||
                preference.unsubscribedAt ||
                preference.convertedToUser ||
                !hasExplicitMarketingConsent(preference.metaJson)
              ) {
                return "suppressed" as const;
              }

              const tmpl = getLeadEmailTemplate(
                step.template,
                undefined,
                getLeadUnsubscribeUrl(lead.unsubscribeToken),
              );
              const result = await sendEmail(lead.email, tmpl.subject, tmpl.html);

              if (!result.success) {
                console.warn(
                  `[lead-nurture] Email send failed for ${step.template} to lead ${lead.id}: ${result.error}`,
                );
                return "failed" as const;
              }

              await db.leadEmail.create({
                data: { leadId: lead.id, template: step.template },
              });
              return "sent" as const;
            },
          );

          if (outcome === "sent") emailsSent++;
          else if (outcome === "failed") errors++;
          else skipped++;
          if (outcome === "suppressed") break;
        } catch (err) {
          console.error(
            `[lead-nurture] Error sending ${step.template} to lead ${lead.id}:`,
            err,
          );
          errors++;
        }
      }
    }
  } catch (err) {
    console.error("[lead-nurture] Error processing leads:", err);
    errors++;
  }

  return { processed, emailsSent, skipped, errors };
}

// ─── Lead Conversion Tracking ───────────────────────────────

/**
 * Mark every matching lead as converted after verified signup or purchase.
 *
 * Call this during the auth callback when a new user is created,
 * passing their email to check if they were a lead first.
 */
export async function convertLeadByEmail(email: string): Promise<void> {
  if (!email) return;

  const normalizedEmail = email.trim().toLowerCase();

  try {
    const [consentedCart, matchingLeads] = await Promise.all([
      db.abandonedCart.findFirst({
        where: { email: normalizedEmail, marketingConsent: true },
        select: { id: true },
      }),
      db.lead.findMany({
        where: { email: normalizedEmail, unsubscribedAt: null },
        select: { metaJson: true },
      }),
    ]);
    const hasLeadConsent = matchingLeads.some((lead) =>
      hasExplicitMarketingConsent(lead.metaJson),
    );
    if (consentedCart || hasLeadConsent) {
      // Never resurrect an address that explicitly unsubscribed after capture.
      await db.user.updateMany({
        where: { email: normalizedEmail, emailOptOut: false },
        data: { marketingConsent: true },
      });
    }
  } catch (err) {
    console.error("[lead-nurture] Error promoting marketing consent:", err);
  }

  try {
    await db.lead.updateMany({
      where: {
        email: normalizedEmail,
        convertedToUser: false,
      },
      data: {
        convertedToUser: true,
        convertedAt: new Date(),
      },
    });
  } catch (err) {
    // Non-critical — log but don't throw
    console.error("[lead-nurture] Error converting lead:", err);
  }
}
