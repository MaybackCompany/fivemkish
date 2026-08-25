-- Additive clean-launch acquisition context. Existing purchases remain NULL;
-- historical audience or source is never inferred or backfilled.
ALTER TABLE `Purchase`
  ADD COLUMN `acquisitionJson` TEXT NULL;
