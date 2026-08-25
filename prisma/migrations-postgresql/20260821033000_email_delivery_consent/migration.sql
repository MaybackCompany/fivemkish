-- Explicit consent and retry-safe recovery claims for checkout recovery.
ALTER TABLE "User"
  ADD COLUMN "marketingConsent" BOOLEAN NOT NULL DEFAULT false;

ALTER TABLE "AbandonedCart"
  ADD COLUMN "marketingConsent" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN "recoveryClaimedAt" TIMESTAMP(3),
  ADD COLUMN "unsubscribeToken" TEXT NOT NULL DEFAULT (substr(md5(random()::text || clock_timestamp()::text), 1, 25));

CREATE UNIQUE INDEX "AbandonedCart_unsubscribeToken_key"
  ON "AbandonedCart"("unsubscribeToken");

-- A nurture step is a durable sent marker, never an attempt counter.
CREATE UNIQUE INDEX "LeadEmail_leadId_template_key"
  ON "LeadEmail"("leadId", "template");
