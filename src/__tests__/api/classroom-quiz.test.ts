import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const mocks = vi.hoisted(() => ({
  getSession: vi.fn(),
  findLesson: vi.fn(),
  findProgress: vi.fn(),
  upsertProgress: vi.fn(),
  isClassroomAdmin: vi.fn(),
  isAdminSession: vi.fn(),
  getGrantedCourseIds: vi.fn(),
  canAccessCourseSync: vi.fn(),
  checkRateLimit: vi.fn(),
}));

vi.mock("@/lib/permissions", () => ({ getSession: mocks.getSession }));
vi.mock("@/lib/db", () => ({
  db: {
    lesson: { findUnique: mocks.findLesson },
    lessonProgress: { findUnique: mocks.findProgress, upsert: mocks.upsertProgress },
  },
}));
vi.mock("@/lib/classroom-forge/admin", () => ({ isClassroomAdmin: mocks.isClassroomAdmin }));
vi.mock("@/lib/access-control", () => ({
  isAdminSession: mocks.isAdminSession,
  getGrantedCourseIds: mocks.getGrantedCourseIds,
  canAccessCourseSync: mocks.canAccessCourseSync,
}));
vi.mock("@/lib/rate-limit", () => ({ checkRateLimit: mocks.checkRateLimit }));

import { GET, POST } from "@/app/api/lessons/[id]/quiz/route";

const questions = [
  { id: "q1", q: "First?", choices: ["Yes", "No"], correct: 0, explanation: "Yes is correct." },
  { id: "q2", q: "Second?", choices: ["Left", "Right"], correct: 1, explanation: "Right is correct." },
];

function lesson(overrides: Record<string, unknown> = {}) {
  return {
    id: "lesson-1",
    published: true,
    quizJson: JSON.stringify({ passPercentage: 70, questions }),
    module: { course: { id: "course-1", permissionLevel: 10, published: true } },
    ...overrides,
  };
}

function request(method = "GET", body?: unknown, preview = false): NextRequest {
  return new NextRequest(`http://localhost/api/lessons/lesson-1/quiz${preview ? "?preview=1" : ""}`, {
    method,
    headers: body === undefined ? undefined : { "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}

const context = { params: Promise.resolve({ id: "lesson-1" }) };

describe("student classroom quiz API", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.getSession.mockResolvedValue({ user: { id: "student-1" } });
    mocks.findLesson.mockResolvedValue(lesson());
    mocks.isClassroomAdmin.mockResolvedValue(false);
    mocks.isAdminSession.mockResolvedValue(false);
    mocks.getGrantedCourseIds.mockResolvedValue(new Set(["course-1"]));
    mocks.canAccessCourseSync.mockReturnValue(true);
    mocks.checkRateLimit.mockReturnValue({ allowed: true });
    mocks.findProgress.mockResolvedValue(null);
    mocks.upsertProgress.mockResolvedValue({});
  });

  it("withholds answers and explanations before submission", async () => {
    const response = await GET(request(), context);
    const payload = await response.json();

    expect(response.status).toBe(200);
    expect(payload).toEqual({
      passPercentage: 70,
      questions: [
        { id: "q1", q: "First?", choices: ["Yes", "No"] },
        { id: "q2", q: "Second?", choices: ["Left", "Right"] },
      ],
    });
    expect(JSON.stringify(payload)).not.toContain("correct");
    expect(JSON.stringify(payload)).not.toContain("explanation");
  });

  it("rejects the former per-question answer-oracle payload", async () => {
    const response = await POST(request("POST", { questionId: "q1", choiceIndex: 0 }), context);

    expect(response.status).toBe(400);
    expect(mocks.upsertProgress).not.toHaveBeenCalled();
  });

  it("grades a complete attempt and persists passing completion", async () => {
    const response = await POST(request("POST", { answers: { q1: 0, q2: 1 } }), context);
    const payload = await response.json();

    expect(response.status).toBe(200);
    expect(payload).toMatchObject({ score: 2, total: 2, passPercentage: 70, requiredCorrect: 2, passed: true });
    expect(payload.perQuestion[0]).toMatchObject({ id: "q1", correct: 0, chosen: 0, explanation: "Yes is correct." });
    expect(mocks.upsertProgress).toHaveBeenCalledOnce();
  });

  it("hides draft lessons from canonical student requests", async () => {
    mocks.findLesson.mockResolvedValue(lesson({ published: false }));

    const response = await GET(request(), context);

    expect(response.status).toBe(404);
  });

  it("allows an author preview without writing student progress", async () => {
    mocks.findLesson.mockResolvedValue(lesson({ published: false }));
    mocks.isClassroomAdmin.mockResolvedValue(true);

    const response = await POST(request("POST", { answers: { q1: 0, q2: 1 } }, true), context);

    expect(response.status).toBe(200);
    expect(mocks.upsertProgress).not.toHaveBeenCalled();
  });

  it("denies preview mode to students", async () => {
    const response = await GET(request("GET", undefined, true), context);

    expect(response.status).toBe(403);
  });
});

