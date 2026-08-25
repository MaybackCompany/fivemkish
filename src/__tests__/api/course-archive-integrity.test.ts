import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const mocks = vi.hoisted(() => ({
  getSession: vi.fn(),
  courseFindMany: vi.fn(),
  courseFindUnique: vi.fn(),
  courseUpdate: vi.fn(),
  progressFindMany: vi.fn(),
  requireClassroomAdmin: vi.fn(),
  isClassroomAdmin: vi.fn(),
  isAdminSession: vi.fn(),
  getGrantedCourseIds: vi.fn(),
  canAccessCourseSync: vi.fn(),
  courseHasUsableThumbnail: vi.fn(),
  recordClassroomAudit: vi.fn(),
}));

vi.mock("@/lib/db", () => ({
  db: {
    course: {
      findMany: mocks.courseFindMany,
      findUnique: mocks.courseFindUnique,
      update: mocks.courseUpdate,
    },
    lessonProgress: { findMany: mocks.progressFindMany },
  },
}));
vi.mock("@/lib/permissions", () => ({ getSession: mocks.getSession }));
vi.mock("@/lib/classroom-forge/admin", () => ({
  requireClassroomAdmin: mocks.requireClassroomAdmin,
  isClassroomAdmin: mocks.isClassroomAdmin,
}));
vi.mock("@/lib/access-control", () => ({
  isAdminSession: mocks.isAdminSession,
  getGrantedCourseIds: mocks.getGrantedCourseIds,
  canAccessCourseSync: mocks.canAccessCourseSync,
}));
vi.mock("@/lib/classroom-forge/thumbnail", () => ({
  courseHasUsableThumbnail: mocks.courseHasUsableThumbnail,
}));
vi.mock("@/lib/classroom-forge/audit", () => ({
  recordClassroomAudit: mocks.recordClassroomAudit,
}));
vi.mock("@/lib/classroom-forge/quiz", () => ({
  hasReadyQuizJson: vi.fn(() => false),
}));
vi.mock("@/lib/rate-limit", () => ({
  checkRateLimit: vi.fn(() => ({ allowed: true, retryAfter: 0 })),
}));

import { GET as listCourses } from "@/app/api/courses/route";
import { GET as getCourse } from "@/app/api/courses/[slug]/route";
import { POST as publishCourse } from "@/app/api/classroom/admin/courses/publish/route";

const userSession = { user: { id: "user_1" }, permissionLevel: 3 };
const archivedCourse = {
  id: "course_1",
  slug: "archived-course",
  title: "Archived course",
  permissionLevel: 1,
  published: true,
  archivedAt: new Date("2026-08-12T00:00:00.000Z"),
  modules: [],
};

beforeEach(() => {
  vi.clearAllMocks();
  mocks.getSession.mockResolvedValue(userSession);
  mocks.courseFindMany.mockResolvedValue([]);
  mocks.courseFindUnique.mockResolvedValue(archivedCourse);
  mocks.courseUpdate.mockResolvedValue({});
  mocks.progressFindMany.mockResolvedValue([]);
  mocks.requireClassroomAdmin.mockResolvedValue(userSession);
  mocks.isClassroomAdmin.mockResolvedValue(false);
  mocks.isAdminSession.mockResolvedValue(false);
  mocks.getGrantedCourseIds.mockResolvedValue(new Set<string>());
  mocks.canAccessCourseSync.mockReturnValue(true);
  mocks.courseHasUsableThumbnail.mockResolvedValue(true);
});

describe("archived course lifecycle gates", () => {
  it("refuses to publish an archived course before thumbnail validation", async () => {
    const response = await publishCourse(
      new NextRequest("http://localhost/api/classroom/admin/courses/publish", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ courseId: "course_1", published: true }),
      }),
    );

    expect(response.status).toBe(409);
    expect(mocks.courseHasUsableThumbnail).not.toHaveBeenCalled();
    expect(mocks.courseUpdate).not.toHaveBeenCalled();
  });

  it("filters archived courses from the public catalog query", async () => {
    mocks.getSession.mockResolvedValue(null);

    const response = await listCourses();

    expect(response.status).toBe(200);
    expect(mocks.courseFindMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          published: true,
          hidden: false,
          archivedAt: null,
        },
      }),
    );
  });

  it("returns 404 for an archived course in a normal student detail request", async () => {
    const response = await getCourse(
      new NextRequest("http://localhost/api/courses/archived-course"),
      { params: Promise.resolve({ slug: "archived-course" }) },
    );

    expect(response.status).toBe(404);
    expect(mocks.progressFindMany).not.toHaveBeenCalled();
  });

  it("keeps archived content out of an author's explicit student view", async () => {
    mocks.isClassroomAdmin.mockResolvedValue(true);

    const response = await getCourse(
      new NextRequest(
        "http://localhost/api/courses/archived-course?view=student",
      ),
      { params: Promise.resolve({ slug: "archived-course" }) },
    );

    expect(response.status).toBe(404);
    expect(mocks.progressFindMany).not.toHaveBeenCalled();
  });
});
