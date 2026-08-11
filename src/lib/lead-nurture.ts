import { db } from "@/lib/db";
import { NURTURE_SCHEDULE, getLeadEmailTemplate } from "@/lib/lead-emails";
import { sendEmail } from "@/lib/email";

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
    // Find all unconverted leads
    const leads = await db.lead.findMany({
      where: { convertedToUser: false },
      include: {
        emails: {
          select: { template: true },
        },
      },
    });

    const now = Date.now();

    for (const lead of leads) {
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
          // Create the LeadEmail record
          await db.leadEmail.create({
            data: {
              leadId: lead.id,
              template: step.template,
            },
          });

          // Send the email via Resend
          const tmpl = getLeadEmailTemplate(step.template);
          const result = await sendEmail(lead.email, tmpl.subject, tmpl.html);

          if (!result.success) {
            console.warn(
              `[lead-nurture] Email send failed for ${step.template} to lead ${lead.id}: ${result.error}`,
            );
          }

          emailsSent++;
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
 * Mark a lead as converted when they sign up via Discord OAuth.
 *
 * Call this during the auth callback when a new user is created,
 * passing their email to check if they were a lead first.
 */
export async function convertLeadByEmail(email: string): Promise<void> {
  if (!email) return;

  const normalizedEmail = email.trim().toLowerCase();

  try {
    const lead = await db.lead.findFirst({
      where: {
        email: normalizedEmail,
        convertedToUser: false,
      },
    });

    if (!lead) return;

    await db.lead.update({
      where: { id: lead.id },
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

