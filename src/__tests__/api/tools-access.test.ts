import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const mocks = vi.hoisted(() => ({
  viewerGate: vi.fn(),
  getToolsForAudience: vi.fn(),
}));

vi.mock("@/components/access/gate", () => ({ viewerGate: mocks.viewerGate }));
vi.mock("@/lib/tools-query", () => ({ getToolsForAudience: mocks.getToolsForAudience }));

import { GET } from "@/app/api/tools/route";

describe("tools API access boundary", () => {
  beforeEach(() => vi.clearAllMocks());

  it.each([
    [false, "locked", 401],
    [true, "locked", 403],
  ] as const)("denies authenticated=%s state=%s", async (authenticated, state, status) => {
    mocks.viewerGate.mockResolvedValue({
      authenticated,
      stateOf: () => state,
      entitlement: { isAdmin: false },
    });

    const response = await GET(new NextRequest("http://localhost/api/tools"));

    expect(response.status).toBe(status);
    expect(mocks.getToolsForAudience).not.toHaveBeenCalled();
  });

  it("returns tool URLs only to an unlocked member", async () => {
    mocks.viewerGate.mockResolvedValue({
      authenticated: true,
      stateOf: () => "unlocked",
      entitlement: { isAdmin: false },
    });
    mocks.getToolsForAudience.mockResolvedValue([{ id: "tool-1", url: "https://example.com" }]);

    const response = await GET(new NextRequest("http://localhost/api/tools?audience=developer"));

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual([{ id: "tool-1", url: "https://example.com" }]);
    expect(mocks.getToolsForAudience).toHaveBeenCalledWith("developer", false);
  });
});
