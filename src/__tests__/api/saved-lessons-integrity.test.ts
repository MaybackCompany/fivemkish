import { readFileSync } from "node:fs";
import { join } from "node:path";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const mocks = vi.hoisted(() => ({
  getSession: vi.fn(),
  savedFindMany: vi.fn(),
  savedFindUnique: vi.fn(),
  savedCreate: vi.fn(),
  savedDelete: vi.fn(),
  lessonFindUnique: vi.fn(),
  isAdminSession: vi.fn(),
  getGrantedCourseIds: vi.fn(),
  canAccessCourseSync: vi.fn(),
}));

vi.mock("@/lib/permissions", () => ({ getSession: mocks.getSession }));
vi.mock("@/lib/access-control", () => ({
  isAdminSession: mocks.isAdminSession,
  getGrantedCourseIds: mocks.getGrantedCourseIds,
  canAccessCourseSync: mocks.canAccessCourseSync,
}));
vi.mock("@/lib/db", () => ({
  db: {
    savedLesson: {
      findMany: mocks.savedFindMany,
      findUnique: mocks.savedFindUnique,
      create: mocks.savedCreate,
      delete: mocks.savedDelete,
    },
    lesson: { findUnique: mocks.lessonFindUnique },
  },
}));

import { GET, POST } from "@/app/api/user/saved/route";

const session = {
  user: { id: "user_1" },
  permissionLevel: 2,
  isLifetime: false,
};

function savedRow(courseId: string) {
  return {
    lessonId: `lesson_${courseId}`,
    createdAt: new Date("2026-08-12T10:00:00.000Z"),
    lesson: {
      title: `Lesson ${courseId}`,
      module: {
        title: "Module 1",
        course: {
          id: courseId,
          slug: courseId,
          title: `Course ${courseId}`,
          permissionLevel: 3,
          published: true,
        },
      },
    },
  };
}

function liveLesson() {
  return {
    id: "lesson_1",
    published: true,
    module: {
      course: {
        id: "course_1",
        permissionLevel: 3,
        published: true,
        archivedAt: null,
      },
    },
  };
}

function postRequest(lessonId = "lesson_1"): NextRequest {
  return new NextRequest("http://localhost/api/user/saved", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ lessonId }),
  });
}

beforeEach(() => {
  vi.clearAllMocks();
  mocks.getSession.mockResolvedValue(session);
  mocks.savedFindMany.mockResolvedValue([]);
  mocks.savedFindUnique.mockResolvedValue(null);
  mocks.savedCreate.mockResolvedValue({ id: "saved_1" });
  mocks.savedDelete.mockResolvedValue({ id: "saved_1" });
  mocks.lessonFindUnique.mockResolvedValue(liveLesson());
  mocks.isAdminSession.mockResolvedValue(false);
  mocks.getGrantedCourseIds.mockResolvedValue(new Set<string>());
  mocks.canAccessCourseSync.mockReturnValue(true);
});

describe("saved lesson workflow integrity", () => {
  it("returns only bookmarks that pass the canonical course gate", async () => {
    mocks.savedFindMany.mockResolvedValue([
      savedRow("allowed"),
      savedRow("downgraded"),
    ]);
    mocks.canAccessCourseSync.mockImplementation(
      (_viewer, course: { id: string }) => course.id === "allowed",
    );

    const response = await GET();
    const data = (await response.json()) as {
      saved: Array<{ lessonId: string; courseSlug: string }>;
    };

    expect(response.status).toBe(200);
    expect(data.saved).toEqual([
      { lessonId: "lesson_allowed", lessonTitle: "Lesson allowed", moduleTitle: "Module 1", courseSlug: "allowed", courseTitle: "Course allowed", savedAt: "2026-08-12T10:00:00.000Z" },
    ]);
    expect(mocks.savedFindMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          userId: "user_1",
          lesson: {
            published: true,
            module: {
              course: { published: true, archivedAt: null },
            },
          },
        },
      }),
    );
  });

  it("rejects bookmarking a live lesson after entitlement loss", async () => {
    mocks.canAccessCourseSync.mockReturnValue(false);

    const response = await POST(postRequest());

    expect(response.status).toBe(403);
    expect(mocks.savedCreate).not.toHaveBeenCalled();
  });

  it.each([
    ["draft lesson", { ...liveLesson(), published: false }],
    [
      "archived course",
      {
        ...liveLesson(),
        module: {
          course: {
            ...liveLesson().module.course,
            archivedAt: new Date("2026-08-12T00:00:00.000Z"),
          },
        },
      },
    ],
  ])("hides a %s instead of bookmarking it", async (_label, lesson) => {
    mocks.lessonFindUnique.mockResolvedValue(lesson);

    const response = await POST(postRequest());

    expect(response.status).toBe(404);
    expect(mocks.savedCreate).not.toHaveBeenCalled();
  });

  it("lets a downgraded user remove an existing stale bookmark", async () => {
    mocks.savedFindUnique.mockResolvedValue({ id: "saved_1" });
    mocks.canAccessCourseSync.mockReturnValue(false);

    const response = await POST(postRequest());

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ saved: false });
    expect(mocks.savedDelete).toHaveBeenCalledWith({ where: { id: "saved_1" } });
    expect(mocks.lessonFindUnique).not.toHaveBeenCalled();
  });

  it("uses the shared access-filtered loader at the saved-lessons API boundary", () => {
    const source = readFileSync(
      join(process.cwd(), "src/app/api/user/saved/route.ts"),
      "utf8",
    );

    expect(source).toContain("loadAccessibleSavedLessons(session, 50)");
    expect(source).not.toContain("db.savedLesson.findMany");
  });
});
