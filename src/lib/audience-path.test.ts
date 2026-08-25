import { describe, expect, it } from "vitest";
import {
  APPROVED_AUDIENCE_PATHS,
  learningPathForAudience,
  normalizeAudiencePath,
} from "./audience-path";

describe("audience path compatibility", () => {
  it("keeps four acquisition paths on two compatible learning tracks", () => {
    expect(APPROVED_AUDIENCE_PATHS).toEqual([
      "server_owner",
      "developer",
      "tebex_seller",
      "existing_server",
    ]);
    expect(learningPathForAudience("server_owner")).toBe("server_owner");
    expect(learningPathForAudience("existing_server")).toBe("server_owner");
    expect(learningPathForAudience("developer")).toBe("developer");
    expect(learningPathForAudience("tebex_seller")).toBe("developer");
  });

  it("preserves the legacy entrepreneur acquisition intent", () => {
    expect(normalizeAudiencePath("entrepreneur")).toBe("tebex_seller");
  });
});
