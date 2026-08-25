import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  findUnique: vi.fn(),
  findMany: vi.fn(),
}));

vi.mock("server-only", () => ({}));
vi.mock("@/lib/db", () => ({
  db: {
    course: { findUnique: mocks.findUnique },
    lessonProgress: { findMany: mocks.findMany },
  },
}));

import { loadStudentCourse } from "./course-loader";

describe("loadStudentCourse", () => {
  beforeEach(() => {
    mocks.findUnique.mockReset();
    mocks.findMany.mockReset();
  });

  it("adds viewer progress without exposing quiz answers", async () => {
    mocks.findUnique.mockResolvedValue({
      id: "course-1",
      title: "Course",
      slug: "course",
      description: "Description",
      published: true,
      archivedAt: null,
      kind: "video",
      modules: [{
        id: "module-1",
        title: "Module",
        position: 0,
        lessons: [{
          id: "lesson-1",
          title: "Lesson",
          published: true,
          slug: "lesson",
          position: 0,
          kind: "video",
          contentType: "video",
          videoUrl: null,
          videoAssetId: null,
          embedUrl: null,
          pdfUrl: null,
          codeLanguage: null,
          codeContent: null,
          durationSeconds: null,
          richText: "",
          transcript: "",
          transcriptsJson: "",
          attachmentsJson: "[]",
          blocksJson: "[]",
          linkedCourseSlugs: "[]",
          thumbnail: null,
          quizJson: JSON.stringify({ questions: [{ id: "question-1", q: "Q", choices: ["A", "B"], correct: 0 }] }),
        }],
      }],
    });
    mocks.findMany.mockResolvedValue([{ lessonId: "lesson-1", completed: true, completedAt: new Date("2026-08-19T00:00:00.000Z") }]);

    const course = await loadStudentCourse("course", "user-1");

    expect(course?.modules[0].lessons[0]).toMatchObject({
      completed: true,
      completedAt: "2026-08-19T00:00:00.000Z",
      hasQuiz: true,
    });
    expect(course?.modules[0].lessons[0]).not.toHaveProperty("quizJson");
  });
});
