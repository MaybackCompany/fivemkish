ALTER TABLE `Lead`
  ADD COLUMN `unsubscribeToken` VARCHAR(191) NULL,
  ADD COLUMN `unsubscribedAt` DATETIME(3) NULL;

UPDATE `Lead`
SET `unsubscribeToken` = REPLACE(UUID(), '-', '')
WHERE `unsubscribeToken` IS NULL;

ALTER TABLE `Lead`
  MODIFY `unsubscribeToken` VARCHAR(191) NOT NULL;

CREATE UNIQUE INDEX `Lead_unsubscribeToken_key` ON `Lead`(`unsubscribeToken`);
CREATE INDEX `Lead_unsubscribedAt_idx` ON `Lead`(`unsubscribedAt`);
