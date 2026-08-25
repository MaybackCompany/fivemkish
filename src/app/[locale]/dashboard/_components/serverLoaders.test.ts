import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  lessonProgressFindFirst: vi.fn(),
  lessonProgressCount: vi.fn(),
  courseFindUnique: vi.fn(),
}));

vi.mock("server-only", () => ({}));
vi.mock("@/lib/db", () => ({
  db: {
    lessonProgress: { findFirst: mocks.lessonProgressFindFirst, count: mocks.lessonProgressCount },
    course: { findUnique: mocks.courseFindUnique },
    event: { findMany: vi.fn() },
    eventRsvp: { findUnique: vi.fn() },
  },
}));

import { loadContinueLearning } from "./serverLoaders";

describe("dashboard continue-learning loader", () => {
  beforeEach(() => vi.clearAllMocks());

  it("loads the resume lesson, then resolves course position and completion in parallel", async () => {
    mocks.lessonProgressFindFirst.mockResolvedValue({
      lessonId: "lesson-2",
      lesson: {
        id: "lesson-2",
        title: "Events",
        module: {
          id: "module-1",
          title: "Lua foundations",
          course: {
            slug: "fivem-lua",
            title: "FiveM Lua",
          },
        },
      },
    });
    mocks.courseFindUnique.mockResolvedValue({
      modules: [{ id: "module-1", lessons: [{ id: "lesson-1" }, { id: "lesson-2" }] }],
    });
    mocks.lessonProgressCount.mockResolvedValue(1);

    await expect(loadContinueLearning("user-1")).resolves.toMatchObject({
      courseSlug: "fivem-lua",
      moduleNumber: 1,
      lessonNumber: 2,
      totalLessons: 2,
      completedLessons: 1,
    });
    expect(mocks.lessonProgressFindFirst).toHaveBeenCalledTimes(1);
    expect(mocks.courseFindUnique).toHaveBeenCalledTimes(1);
    expect(mocks.lessonProgressCount).toHaveBeenCalledTimes(1);
  });
});
