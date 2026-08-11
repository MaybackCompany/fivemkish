-- Add persistent fields required by Quasar Classroom code lessons.
-- Existing lessons retain their current contentType; quizzes remain secondary
-- unless an instructor explicitly creates a contentType="quiz" lesson.
ALTER TABLE `Lesson`
  ADD COLUMN `codeLanguage` VARCHAR(191) NOT NULL DEFAULT 'lua',
  ADD COLUMN `codeContent` LONGTEXT NOT NULL DEFAULT '';

ALTER TABLE `Course`
  ADD COLUMN `durationSeconds` INTEGER NOT NULL DEFAULT 0;

