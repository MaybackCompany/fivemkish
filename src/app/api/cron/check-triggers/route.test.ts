import { describe, expect, it } from "vitest";
import fs from "node:fs";

const source = fs.readFileSync(new URL("./route.ts", import.meta.url), "utf8");

describe("check-triggers email delivery contract", () => {
  it("does not retain the duplicate raw Day-0 welcome path", () => {
    expect(source).not.toContain('hasEmailBeenSent(user.id, "welcome")');
    expect(source).not.toContain('logEmail(user.id, "welcome")');
    expect(source).not.toContain("await sendEmail(");
  });

  it("marks upgrade prompts only inside a successful-send branch", () => {
    for (const day of ["14", "30"]) {
      const campaignAt = source.indexOf(`email.sendUpgradePrompt${day}d`);
      const block = source.slice(
        campaignAt - 100,
        source.indexOf("} catch", campaignAt),
      );
      expect(block).toContain("const result = await EmailSender.send");
      expect(block).toContain("if (result.success)");
      expect(block).toContain(`logEmail(user.id, "upgrade_prompt_${day}d")`);
    }
  });
});
