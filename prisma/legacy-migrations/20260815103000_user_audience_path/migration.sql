ALTER TABLE `User`
  ADD COLUMN `selectedAudiencePath` VARCHAR(191) NULL;

UPDATE `User`
SET `selectedAudiencePath` = CASE
  WHEN `selectedPath` = 'server_owner' THEN 'server_owner'
  WHEN `selectedPath` = 'entrepreneur' THEN 'tebex_seller'
  WHEN `selectedPath` = 'developer' THEN 'developer'
  ELSE NULL
END
WHERE `selectedAudiencePath` IS NULL;
