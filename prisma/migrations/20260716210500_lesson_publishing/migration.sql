-- Existing classroom lessons are production content and remain published.
-- The authoring API explicitly creates all new lessons (including duplicates)
-- as drafts so students never receive unfinished content.
ALTER TABLE `Lesson`
  ADD COLUMN IF NOT EXISTS `published` BOOLEAN NOT NULL DEFAULT true;

