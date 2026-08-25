import { describe, expect, it } from "vitest";

import {
  INDEXABLE_SCHOOL_LESSON_PATHS,
  hasUniqueCategoryIntroduction,
  isIndexableBlogCategoryArchive,
  isIndexableSchoolLessonPath,
} from "@/lib/content-index-policy";

describe("School lesson index policy", () => {
  it("allows the complete free lesson set and rejects paid previews", () => {
    expect(INDEXABLE_SCHOOL_LESSON_PATHS.length).toBeGreaterThan(0);
    expect(isIndexableSchoolLessonPath("/school/lessons/install-fivem-client")).toBe(
      true,
    );
    expect(isIndexableSchoolLessonPath("/school/lessons/anti-cheat")).toBe(false);
    expect(isIndexableSchoolLessonPath("/es/school/lessons/install-fivem-client")).toBe(
      false,
    );
  });
});

describe("blog category archive index policy", () => {
  const uniqueIntroduction =
    "Learn how FiveM server owners choose frameworks, diagnose blockers, and ship reliable project milestones with practical context.";

  it("requires at least three distinct published articles", () => {
    expect(
      isIndexableBlogCategoryArchive({
        title: "Server owners",
        introduction: uniqueIntroduction,
        publishedSlugs: ["one", "two", "two"],
      }),
    ).toBe(false);
    expect(
      isIndexableBlogCategoryArchive({
        title: "Server owners",
        introduction: uniqueIntroduction,
        publishedSlugs: ["one", "two", "three"],
      }),
    ).toBe(true);
  });

  it("rejects missing, thin, and templated introductions", () => {
    expect(hasUniqueCategoryIntroduction("Server owners", "")).toBe(false);
    expect(
      hasUniqueCategoryIntroduction(
        "Server owners",
        "Practical FiveM guidance for builders working with Server owners.",
      ),
    ).toBe(false);
    expect(hasUniqueCategoryIntroduction("Server owners", uniqueIntroduction)).toBe(
      true,
    );
  });
});
