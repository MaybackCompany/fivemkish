import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const mocks = vi.hoisted(() => ({
  getSession: vi.fn(),
  findAsset: vi.fn(),
  findLessons: vi.fn(),
  canAccessCourse: vi.fn(),
  isClassroomAdmin: vi.fn(),
  checkRateLimit: vi.fn(),
  storageConfigured: vi.fn(),
  getObject: vi.fn(),
  presignGet: vi.fn(),
  requireClassroomAdmin: vi.fn(),
  createAsset: vi.fn(),
  findLesson: vi.fn(),
  putObject: vi.fn(),
  deleteObject: vi.fn(),
}));

vi.mock("@/lib/permissions", () => ({ getSession: mocks.getSession }));
vi.mock("@/lib/db", () => ({
  db: {
    mediaAsset: { findUnique: mocks.findAsset, create: mocks.createAsset },
    lesson: { findMany: mocks.findLessons, findUnique: mocks.findLesson },
  },
}));
vi.mock("@/lib/access-control", () => ({ canAccessCourse: mocks.canAccessCourse }));
vi.mock("@/lib/classroom-forge/admin", () => ({
  isClassroomAdmin: mocks.isClassroomAdmin,
  requireClassroomAdmin: mocks.requireClassroomAdmin,
}));
vi.mock("@/lib/rate-limit", () => ({ checkRateLimit: mocks.checkRateLimit }));
vi.mock("@/lib/r2", () => ({
  classroomStorageConfigured: mocks.storageConfigured,
  getClassroomObject: mocks.getObject,
  presignClassroomGet: mocks.presignGet,
  putClassroomObject: mocks.putObject,
  deleteClassroomObject: mocks.deleteObject,
}));

import { GET } from "@/app/api/classroom/media/[assetId]/route";
import { POST as uploadMedia } from "@/app/api/classroom/media/upload/route";

const asset = {
  id: "asset-1",
  kind: "pdf",
  fileKey: "classroom/pdf/file.pdf",
  originalName: "FiveM SOP.pdf",
  mimeType: "application/pdf",
  isPublic: false,
  uploadedById: "author-1",
};

function request(range?: string) {
  return new NextRequest("http://localhost/api/classroom/media/asset-1", {
    headers: range ? { Range: range } : undefined,
  });
}

function reference(published = true) {
  return {
    published,
    videoAssetId: null,
    pdfUrl: "/api/classroom/media/asset-1",
    attachmentsJson: "[]",
    module: { course: { id: "course-1", permissionLevel: 10, published: true } },
  };
}

function objectBody(bytes = "%PDF-1.7 classroom") {
  return {
    transformToWebStream: () => new ReadableStream({
      start(controller) {
        controller.enqueue(new TextEncoder().encode(bytes));
        controller.close();
      },
    }),
  };
}

const context = { params: Promise.resolve({ assetId: "asset-1" }) };

describe("protected classroom media API", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.storageConfigured.mockReturnValue(true);
    mocks.getSession.mockResolvedValue({ user: { id: "student-1" } });
    mocks.findAsset.mockResolvedValue(asset);
    mocks.findLessons.mockResolvedValue([reference()]);
    mocks.canAccessCourse.mockResolvedValue(true);
    mocks.isClassroomAdmin.mockResolvedValue(false);
    mocks.checkRateLimit.mockReturnValue({ allowed: true });
    mocks.getObject.mockResolvedValue({
      Body: objectBody(),
      ContentType: "application/pdf",
      ContentLength: 18,
      AcceptRanges: "bytes",
      ETag: '"etag-1"',
    });
  });

  it("requires authentication before revealing the asset", async () => {
    mocks.getSession.mockResolvedValue(null);

    const response = await GET(request(), context);

    expect(response.status).toBe(401);
    expect(mocks.findAsset).not.toHaveBeenCalled();
  });

  it("denies media referenced by a draft lesson to students", async () => {
    mocks.findLessons.mockResolvedValue([reference(false)]);

    const response = await GET(request(), context);

    expect(response.status).toBe(403);
    expect(mocks.getObject).not.toHaveBeenCalled();
  });

  it("denies a student without course access", async () => {
    mocks.canAccessCourse.mockResolvedValue(false);

    const response = await GET(request(), context);

    expect(response.status).toBe(403);
    expect(mocks.getObject).not.toHaveBeenCalled();
  });

  it("streams protected PDF bytes inline without exposing a signed URL", async () => {
    const response = await GET(request(), context);

    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toBe("application/pdf");
    expect(response.headers.get("content-disposition")).toContain('inline; filename="FiveM SOP.pdf"');
    expect(response.headers.get("x-frame-options")).toBe("SAMEORIGIN");
    expect(response.headers.get("content-security-policy")).toBe("frame-ancestors 'self'");
    expect(await response.text()).toBe("%PDF-1.7 classroom");
    expect(mocks.presignGet).not.toHaveBeenCalled();
  });

  it("forwards valid range requests for PDF navigation", async () => {
    mocks.getObject.mockResolvedValue({
      Body: objectBody("%PDF"),
      ContentType: "application/pdf",
      ContentLength: 4,
      ContentRange: "bytes 0-3/18",
      AcceptRanges: "bytes",
    });

    const response = await GET(request("bytes=0-3"), context);

    expect(response.status).toBe(206);
    expect(response.headers.get("content-range")).toBe("bytes 0-3/18");
    expect(mocks.getObject).toHaveBeenCalledWith(asset.fileKey, "bytes=0-3");
  });
});

describe("classroom image upload API", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.requireClassroomAdmin.mockResolvedValue({ user: { id: "author-1" } });
    mocks.checkRateLimit.mockReturnValue({ allowed: true });
    mocks.storageConfigured.mockReturnValue(true);
    mocks.createAsset.mockImplementation(async ({ data }: { data: Record<string, unknown> }) => ({
      id: "image-asset-1",
      ...data,
    }));
  });

  it("persists classroom thumbnails as member-visible R2 assets", async () => {
    const form = new FormData();
    form.set("file", new File([
      new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    ], "course-cover.png", { type: "image/png" }));
    const request = new NextRequest("http://localhost/api/classroom/media/upload", {
      method: "POST",
      body: form,
    });

    const response = await uploadMedia(request);

    expect(response.status).toBe(201);
    expect(mocks.putObject).toHaveBeenCalledOnce();
    expect(mocks.createAsset).toHaveBeenCalledWith(expect.objectContaining({
      data: expect.objectContaining({ kind: "image", isPublic: true, uploadedById: "author-1" }),
    }));
    const payload = await response.json();
    expect(payload.asset.id).toBe("image-asset-1");
  });
});

