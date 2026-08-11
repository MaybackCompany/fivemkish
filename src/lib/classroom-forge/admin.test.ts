import { afterEach, describe, expect, it, vi } from "vitest";
import type { Session } from "next-auth";

vi.mock("@/lib/permissions", () => ({ getSession: vi.fn() }));

import { getSession } from "@/lib/permissions";
import { isClassroomAdmin, parseClassroomAdminIds, requireClassroomAdmin } from "@/lib/classroom-forge/admin";

function session(discordId: string, role = "user"): Session {
  return {
    user: { id: "user-1", name: "Classroom user", email: "user@example.com" },
    expires: new Date(Date.now() + 60_000).toISOString(),
    discordId,
    role,
  } as Session;
}

describe("classroom administrator allowlist", () => {
  afterEach(() => vi.unstubAllEnvs());

  it("parses a trimmed comma-separated Discord ID allowlist", () => {
    vi.stubEnv("CLASSROOM_ADMIN_DISCORD_IDS", " 111,222 ,, 333 ");

    expect(parseClassroomAdminIds()).toEqual(["111", "222", "333"]);
  });

  it("fails closed when the allowlist is unset", async () => {
    vi.stubEnv("CLASSROOM_ADMIN_DISCORD_IDS", "");

    await expect(isClassroomAdmin(session("111", "admin"))).resolves.toBe(false);
  });

  it("allows only an exact immutable Discord ID match", async () => {
    vi.stubEnv("CLASSROOM_ADMIN_DISCORD_IDS", "111,222");

    await expect(isClassroomAdmin(session("222"))).resolves.toBe(true);
    await expect(isClassroomAdmin(session("22", "admin"))).resolves.toBe(false);
  });

  it("denies a Director outside the allowlist at the route gate", async () => {
    vi.stubEnv("CLASSROOM_ADMIN_DISCORD_IDS", "111");
    vi.mocked(getSession).mockResolvedValue(session("222", "admin"));

    await expect(requireClassroomAdmin()).resolves.toBeNull();
  });

  it("returns the authenticated session for an allowlisted Discord ID", async () => {
    vi.stubEnv("CLASSROOM_ADMIN_DISCORD_IDS", "111");
    const kishi = session("111");
    vi.mocked(getSession).mockResolvedValue(kishi);

    await expect(requireClassroomAdmin()).resolves.toBe(kishi);
  });
});

