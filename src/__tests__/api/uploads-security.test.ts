import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const mocks = vi.hoisted(() => ({
  getSession: vi.fn(),
  presignUpload: vi.fn(),
  r2Configured: vi.fn(),
  headObject: vi.fn(),
  getObjectPrefix: vi.fn(),
  deleteObject: vi.fn(),
  userUpdate: vi.fn(),
  logActivity: vi.fn(),
}));

vi.mock("@/lib/permissions", () => ({ getSession: mocks.getSession }));
vi.mock("@/lib/r2", () => ({
  presignUpload: mocks.presignUpload,
  r2Configured: mocks.r2Configured,
  headObject: mocks.headObject,
  getObjectPrefix: mocks.getObjectPrefix,
  deleteObject: mocks.deleteObject,
}));
vi.mock("@/lib/db", () => ({ db: { user: { update: mocks.userUpdate } } }));
vi.mock("@/lib/activity-log", () => ({ logActivity: mocks.logActivity }));

function jsonRequest(method: "POST" | "PUT", body: unknown): NextRequest {
  return new NextRequest("http://localhost/api/uploads", {
    method,
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
}

describe("avatar upload trust boundary", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.getSession.mockResolvedValue({ user: { id: "user-1" } });
    mocks.r2Configured.mockReturnValue(true);
    mocks.presignUpload.mockResolvedValue({
      uploadUrl: "https://r2.example/upload",
      publicUrl: "https://cdn.example/avatar.png",
    });
    mocks.userUpdate.mockResolvedValue({});
    mocks.logActivity.mockResolvedValue(undefined);
    mocks.deleteObject.mockResolvedValue(undefined);
    mocks.getObjectPrefix.mockResolvedValue(
      Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    );
  });

  it("pins the declared avatar size into the presigned PUT", async () => {
    const { POST } = await import("@/app/api/uploads/route");

    const response = await POST(
      jsonRequest("POST", { kind: "avatar", contentType: "image/png", size: 1234 }),
    );

    expect(response.status).toBe(200);
    expect(mocks.presignUpload).toHaveBeenCalledWith(
      expect.stringMatching(/^avatars\/user-1-[a-f0-9]{16}\.png$/),
      "image/png",
      1234,
    );
  });

  it("rejects a non-integer or non-positive declared size", async () => {
    const { POST } = await import("@/app/api/uploads/route");

    for (const size of [-1, 1.5, "1", Number.NaN]) {
      const response = await POST(
        jsonRequest("POST", { kind: "avatar", contentType: "image/png", size }),
      );
      expect(response.status).toBe(400);
    }
    expect(mocks.presignUpload).not.toHaveBeenCalled();
  });

  it("confirms only an object whose stored type and size match the signed key", async () => {
    mocks.headObject.mockResolvedValue({ contentType: "image/png", contentLength: 1234 });
    const { PUT } = await import("@/app/api/uploads/route");

    const response = await PUT(
      jsonRequest("PUT", {
        kind: "avatar",
        key: "avatars/user-1-0123456789abcdef.png",
      }),
    );

    expect(response.status).toBe(200);
    expect(mocks.userUpdate).toHaveBeenCalledOnce();
  });

  it.each([
    ["missing", null],
    ["spoofed MIME", { contentType: "text/html", contentLength: 1234 }],
    ["oversized", { contentType: "image/png", contentLength: 5 * 1024 * 1024 + 1 }],
    ["empty", { contentType: "image/png", contentLength: 0 }],
  ])("rejects and deletes a %s stored avatar", async (_name, stored) => {
    mocks.headObject.mockResolvedValue(stored);
    const { PUT } = await import("@/app/api/uploads/route");
    const key = "avatars/user-1-0123456789abcdef.png";

    const response = await PUT(jsonRequest("PUT", { kind: "avatar", key }));

    expect(response.status).toBe(400);
    expect(mocks.deleteObject).toHaveBeenCalledWith(key);
    expect(mocks.userUpdate).not.toHaveBeenCalled();
  });

  it("rejects bytes that do not match the stored image type", async () => {
    mocks.headObject.mockResolvedValue({ contentType: "image/png", contentLength: 1234 });
    mocks.getObjectPrefix.mockResolvedValue(
      new TextEncoder().encode("<script>alert(1)"),
    );
    const { PUT } = await import("@/app/api/uploads/route");
    const key = "avatars/user-1-0123456789abcdef.png";

    const response = await PUT(jsonRequest("PUT", { kind: "avatar", key }));

    expect(response.status).toBe(400);
    expect(mocks.deleteObject).toHaveBeenCalledWith(key);
    expect(mocks.userUpdate).not.toHaveBeenCalled();
  });

  it("rejects a same-prefix key that was not minted by the avatar signer", async () => {
    const { PUT } = await import("@/app/api/uploads/route");

    const response = await PUT(
      jsonRequest("PUT", { kind: "avatar", key: "avatars/user-1-evil.svg" }),
    );

    expect(response.status).toBe(400);
    expect(mocks.headObject).not.toHaveBeenCalled();
    expect(mocks.userUpdate).not.toHaveBeenCalled();
  });
});
