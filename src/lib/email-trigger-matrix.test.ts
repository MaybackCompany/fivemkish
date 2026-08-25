import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { CAMPAIGNS } from "@/lib/email/campaigns";

const ROOT = process.cwd();
const DOC = readFileSync(join(ROOT, "docs/email-trigger-matrix.md"), "utf8");
const rows = [...DOC.matchAll(/^\| `([^`]+)` \| [^|]+ \| (active|dormant) \|/gm)]
  .map((match) => ({ id: match[1], state: match[2] as "active" | "dormant" }));

function productionSource(directory: string): string {
  return readdirSync(directory, { withFileTypes: true }).map((entry) => {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) return productionSource(path);
    if (!entry.name.endsWith(".ts") || entry.name.endsWith(".test.ts") || path.endsWith("email/campaigns.ts")) return "";
    return readFileSync(path, "utf8");
  }).join("\n");
}

describe("maintained email trigger matrix", () => {
  it("lists every registry campaign exactly once", () => {
    expect(rows.map(({ id }) => id).sort()).toEqual(Object.keys(CAMPAIGNS).sort());
  });

  it("keeps the deliberate dormant set explicit", () => {
    expect(rows.filter(({ state }) => state === "dormant").map(({ id }) => id).sort()).toEqual([
      "drip.sendTripwire_ServerAudit",
      "email.sendCommentNotificationEmail",
      "email.sendLikeNotificationEmail",
      "email.sendMembershipWelcome",
      "email.sendPaymentFailedEmail",
      "email.sendPostCancel",
      "email.sendWelcomeEmail",
    ]);
  });

  it("requires every active campaign to have a real production caller", () => {
    const source = productionSource(join(ROOT, "src"));
    for (const { id, state } of rows) {
      if (state === "active") expect(source, `${id} has no production caller`).toContain(JSON.stringify(id));
    }
  });
});
