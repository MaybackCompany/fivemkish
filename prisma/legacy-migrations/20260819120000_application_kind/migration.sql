ALTER TABLE "EnterpriseApplication"
  ADD COLUMN "applicationKind" TEXT NOT NULL DEFAULT 'enterprise',
  ADD COLUMN "serviceSlug" TEXT;

CREATE INDEX "EnterpriseApplication_applicationKind_idx"
  ON "EnterpriseApplication"("applicationKind");

CREATE INDEX "EnterpriseApplication_serviceSlug_idx"
  ON "EnterpriseApplication"("serviceSlug");
