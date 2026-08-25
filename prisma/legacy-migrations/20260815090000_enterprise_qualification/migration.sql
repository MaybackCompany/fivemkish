-- Additive Enterprise qualification, attribution, and optional Lead linkage.
ALTER TABLE `EnterpriseApplication`
  ADD COLUMN `phone` VARCHAR(191) NULL,
  ADD COLUMN `scope` VARCHAR(191) NULL,
  ADD COLUMN `projectStage` VARCHAR(191) NULL,
  ADD COLUMN `budgetCode` VARCHAR(191) NULL,
  ADD COLUMN `budgetMinimumMinor` INTEGER NULL,
  ADD COLUMN `budgetMaximumMinor` INTEGER NULL,
  ADD COLUMN `startWindow` VARCHAR(191) NULL,
  ADD COLUMN `preferredContact` VARCHAR(191) NOT NULL DEFAULT 'email',
  ADD COLUMN `contactConsent` BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN `marketingConsent` BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN `source` VARCHAR(191) NOT NULL DEFAULT 'enterprise_apply',
  ADD COLUMN `qualificationStatus` VARCHAR(191) NOT NULL DEFAULT 'review',
  ADD COLUMN `qualificationRule` VARCHAR(191) NULL,
  ADD COLUMN `attributionJson` TEXT NOT NULL DEFAULT '{}',
  ADD COLUMN `referralCode` VARCHAR(191) NULL,
  ADD COLUMN `ownerDelivery` VARCHAR(191) NOT NULL DEFAULT 'auto',
  ADD COLUMN `submittedVia` VARCHAR(191) NOT NULL DEFAULT 'legacy',
  ADD COLUMN `leadId` VARCHAR(191) NULL;

CREATE INDEX `EnterpriseApplication_qualificationStatus_idx`
  ON `EnterpriseApplication`(`qualificationStatus`);
CREATE INDEX `EnterpriseApplication_source_idx`
  ON `EnterpriseApplication`(`source`);
CREATE INDEX `EnterpriseApplication_leadId_idx`
  ON `EnterpriseApplication`(`leadId`);

ALTER TABLE `EnterpriseApplication`
  ADD CONSTRAINT `EnterpriseApplication_leadId_fkey`
  FOREIGN KEY (`leadId`) REFERENCES `Lead`(`id`)
  ON DELETE SET NULL ON UPDATE CASCADE;
