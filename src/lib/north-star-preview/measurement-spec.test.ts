import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const SPEC_PATH = join(
  process.cwd(),
  "docs",
  "experiments",
  "SERVER-OWNER-XRAY-LANDING-PHASE-1.md",
);

describe("Server Owner controlled-test measurement specification", () => {
  it("defines the required funnel, evidence gate, and smallest safe route mechanism", () => {
    const spec = readFileSync(SPEC_PATH, "utf8");

    for (const event of [
      "server_owner_landing_qualified_view",
      "server_owner_problem_confirmed",
      "server_owner_artifact_viewed",
      "server_owner_artifact_engaged",
      "server_owner_xray_cta_clicked",
      "begin_checkout",
      "purchase",
      "xray_customer_qualified",
      "xray_delivered_on_time",
      "xray_next_step_decided",
      "xray_abandonment_reason_recorded",
    ]) {
      expect(spec).toContain(`\`${event}\``);
    }

    expect(spec).toContain("five representative Server Owner sessions");
    expect(spec).toContain("at least three X-Ray sales");
    expect(spec).toContain("at least one correctly scoped, on-time delivery");
    expect(spec).toContain("dedicated noindex route");
    expect(spec).toContain("Do not silently replace the homepage");
    expect(spec).toContain("`server_owner_xray_phase_1b_2026`");
    expect(spec).toContain("`diagnosis_plan_v1`");
    expect(spec).toContain("`experiment_session_id`");
    expect(spec).toContain("`experiment_case_id`");
    expect(spec).toContain("purchase to fulfillment");
  });
});

