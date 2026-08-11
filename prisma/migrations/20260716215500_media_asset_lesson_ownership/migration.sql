ALTER TABLE `MediaAsset`
  ADD COLUMN IF NOT EXISTS `ownerLessonId` VARCHAR(191) NULL;

CREATE INDEX IF NOT EXISTS `MediaAsset_ownerLessonId_idx`
  ON `MediaAsset`(`ownerLessonId`);

