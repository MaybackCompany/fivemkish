import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const mocks = vi.hoisted(() => ({
  requireClassroomAdmin: vi.fn(),
}));

vi.mock("@/lib/classroom-forge/admin", () => ({ requireClassroomAdmin: mocks.requireClassroomAdmin }));
vi.mock("@/lib/classroom-forge/audit", () => ({ recordClassroomAudit: vi.fn() }));
vi.mock("@/lib/rate-limit", () => ({ checkRateLimit: vi.fn(() => ({ allowed: true })) }));
vi.mock("@/lib/db", () => ({ db: {} }));
vi.mock("@/lib/r2", () => ({
  classroomStorageConfigured: vi.fn(() => true),
  putClassroomObject: vi.fn(),
  deleteClassroomObject: vi.fn(),
}));

import { POST as createLesson } from "@/app/api/classroom/admin/lessons/route";
import { POST as reorderModules } from "@/app/api/classroom/admin/modules/reorder/route";
import { POST as publishCourse } from "@/app/api/classroom/admin/courses/publish/route";
import { POST as uploadMedia } from "@/app/api/classroom/media/upload/route";

function jsonRequest(path: string) {
  return new NextRequest(`http://localhost${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: "{}",
  });
}

describe("classroom mutation authorization", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.requireClassroomAdmin.mockResolvedValue(null);
  });

  it.each([
    ["lesson creation", createLesson, "/api/classroom/admin/lessons", 403],
    ["module reordering", reorderModules, "/api/classroom/admin/modules/reorder", 403],
    ["course publishing", publishCourse, "/api/classroom/admin/courses/publish", 403],
    ["media uploads", uploadMedia, "/api/classroom/media/upload", 401],
  ])("rejects a read-only user attempting %s", async (_label, handler, path, expectedStatus) => {
    const response = await handler(jsonRequest(path));

    expect(response.status).toBe(expectedStatus);
  });
});

