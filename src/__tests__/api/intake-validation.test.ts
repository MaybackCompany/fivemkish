import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const mocks = vi.hoisted(() => ({
  getSession: vi.fn(),
  intakeCreate: vi.fn(),
  intakeFindUnique: vi.fn(),
  roadmapUpsert: vi.fn(),
  userUpdate: vi.fn(),
}));

vi.mock("@/lib/permissions", () => ({ getSession: mocks.getSession }));
vi.mock("@/lib/db", () => ({
  db: {
    intakeResponse: {
      create: mocks.intakeCreate,
      findUnique: mocks.intakeFindUnique,
    },
    personalizedRoadmap: {
      upsert: mocks.roadmapUpsert,
    },
    user: { update: mocks.userUpdate },
  },
}));

function request(path: string, body: unknown): NextRequest {
  return new NextRequest(`http://localhost${path}`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
}

describe("intake input bounds", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.getSession.mockResolvedValue(null);
    mocks.intakeCreate.mockResolvedValue({ id: "intake-1" });
  });

  it("rejects an excessive number of responses before persistence", async () => {
    const { POST } = await import("@/app/api/intake/route");
    const responses = Array.from({ length: 33 }, (_, index) => ({
      questionId: `question-${index}`,
      answer: "answer",
    }));

    const response = await POST(request("/api/intake", { responses }));

    expect(response.status).toBe(400);
    expect(mocks.intakeCreate).not.toHaveBeenCalled();
  });

  it("rejects malformed or oversized response fields", async () => {
    const { POST } = await import("@/app/api/intake/route");

    for (const responses of [
      [{ questionId: "goal", answer: 42 }],
      [{ questionId: "goal", answer: "x".repeat(513) }],
      [{ questionId: "goal", answer: "server_owner" }, { questionId: "goal", answer: "developer" }],
    ]) {
      const response = await POST(request("/api/intake", { responses }));
      expect(response.status).toBe(400);
    }
    expect(mocks.intakeCreate).not.toHaveBeenCalled();
  });

  it("rejects an oversized request body before persistence", async () => {
    const { POST } = await import("@/app/api/intake/route");

    const response = await POST(
      request("/api/intake", {
        responses: [{ questionId: "goal", answer: "x".repeat(33 * 1024) }],
      }),
    );

    expect(response.status).toBe(413);
    expect(mocks.intakeCreate).not.toHaveBeenCalled();
  });

  it("persists a bounded valid intake and normalizes the legacy path", async () => {
    const { POST } = await import("@/app/api/intake/route");

    const response = await POST(
      request("/api/intake", {
        responses: [{ questionId: "goal", answer: "entrepreneur" }],
        derivedPath: "entrepreneur",
        derivedTier: "pro",
        derivedFramework: "qbox",
        derivedExperience: "beginner",
      }),
    );

    expect(response.status).toBe(201);
    expect(mocks.intakeCreate).toHaveBeenCalledWith({
      data: expect.objectContaining({
        derivedPath: "developer",
        responses: JSON.stringify([{ questionId: "goal", answer: "entrepreneur" }]),
      }),
    });
  });
});

describe("roadmap input bounds", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.getSession.mockResolvedValue(null);
    mocks.roadmapUpsert.mockResolvedValue({
      id: "roadmap-1",
      title: "Roadmap",
      summary: "Summary",
      generatedAt: new Date("2026-08-12T00:00:00.000Z"),
      lastRegenAt: null,
    });
  });

  it("rejects a malformed stored response envelope before generating a roadmap", async () => {
    mocks.intakeFindUnique.mockResolvedValue({
      id: "intake-1",
      userId: null,
      roadmap: null,
      derivedPath: "server_owner",
      responses: JSON.stringify([{ questionId: 42, answer: "server_owner" }]),
    });
    const { POST } = await import("@/app/api/intake/roadmap/route");

    const response = await POST(
      request("/api/intake/roadmap", { intakeId: "intake-1" }),
    );

    expect(response.status).toBe(400);
    expect(mocks.roadmapUpsert).not.toHaveBeenCalled();
  });

  it("keeps a claimed intake private from an anonymous caller", async () => {
    mocks.intakeFindUnique.mockResolvedValue({
      id: "intake-1",
      userId: "owner-1",
      roadmap: null,
      derivedPath: "server_owner",
      responses: JSON.stringify([{ questionId: "goal", answer: "server_owner" }]),
    });
    const { POST } = await import("@/app/api/intake/roadmap/route");

    const response = await POST(
      request("/api/intake/roadmap", { intakeId: "intake-1" }),
    );

    expect(response.status).toBe(403);
    expect(mocks.roadmapUpsert).not.toHaveBeenCalled();
  });

  it("rejects an oversized intake id before querying storage", async () => {
    const { POST } = await import("@/app/api/intake/roadmap/route");

    const response = await POST(
      request("/api/intake/roadmap", { intakeId: "x".repeat(192) }),
    );

    expect(response.status).toBe(400);
    expect(mocks.intakeFindUnique).not.toHaveBeenCalled();
  });

  it("persists only a non-predictive answer-based checklist", async () => {
    mocks.intakeFindUnique.mockResolvedValue({
      id: "intake-1",
      userId: null,
      roadmap: null,
      derivedPath: "server_owner",
      responses: JSON.stringify([
        { questionId: "budget", answer: "low" },
        { questionId: "time", answer: "under_5" },
        { questionId: "framework", answer: "undecided" },
        { questionId: "tried_before", answer: "youtube" },
      ]),
    });
    const { POST } = await import("@/app/api/intake/roadmap/route");

    const response = await POST(request("/api/intake/roadmap", { intakeId: "intake-1" }));
    const output = JSON.stringify(await response.json());

    expect(response.status).toBe(201);
    expect(output).toMatch(/answer-based/i);
    expect(output).not.toMatch(
      /estimatedDays|quasar|\$\d|under \d+|\d+ (?:days?|hours?|testers?|moderators?)|bad reviews|retention|real operation|sellable|outdated|more modern/i,
    );
  });

  it("does not replay a stale stored roadmap through the public response", async () => {
    mocks.intakeFindUnique.mockResolvedValue({
      id: "intake-1",
      userId: null,
      roadmap: { id: "roadmap-old" },
      derivedPath: "developer",
      responses: JSON.stringify([{ questionId: "goal", answer: "developer" }]),
    });
    const { POST } = await import("@/app/api/intake/roadmap/route");

    const response = await POST(request("/api/intake/roadmap", { intakeId: "intake-1" }));
    const output = JSON.stringify(await response.json());

    expect(output).toMatch(/answer-based/i);
    expect(output).not.toMatch(/personalized right plan|Sellable in 10 days|Quasar/i);
  });
});
