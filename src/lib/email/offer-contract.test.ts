import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { PUBLIC_PLAN_PAGES } from "@/lib/offer-pages";
import { formatMinorUnits } from "@/lib/pricing-matrix";
import { CAMPAIGNS } from "./campaigns";

const UNSUPPORTED_RENDERED_CLAIMS = [
  /less than 10 minutes/i,
  /ahead of most members/i,
  /only takes a few minutes/i,
  /will always be here/i,
  /reactivating takes one click/i,
  /15 minutes[^.]{0,80}momentum/i,
  /most cancellations/i,
  /fixable in a week/i,
  /each under 15 minutes/i,
  /(?:picked|installed) in under \d+ minutes/i,
  /roadmap live inside \d+ minutes/i,
  /shipped this week/i,
  /most new members stall/i,
  /under 15 minutes/i,
  /zero decisions required/i,
  /unused days[^.]{0,100}prorated credit/i,
  /progress is preserved for 90 days/i,
  /almost always a systems problem/i,
  /fastest way to get help/i,
  /single focused week/i,
  /first access to new drops/i,
  /featured member program/i,
  /get replies fast/i,
  /answered in under four hours/i,
  /expires in 7 days/i,
  /your seat is still reserved/i,
  /someone will point you/i,
  /(?:this is )?usually one of three things/i,
  /takes 30 seconds/i,
  /within a few hours/i,
  /three payment attempts/i,
  /one more try/i,
  /(?:4 days until|suspends in 4 days)/i,
  /retried your card four times/i,
  /options that take under a minute/i,
  /prorated credit from your old plan/i,
  /we read every one/i,
  /sharpest offer we send/i,
  /team will show you the next step/i,
  /new servers often lose momentum/i,
  /four milestones are complete/i,
  /share my (?:win|story)[^<]{0,20}2 minutes/i,
] as const;

describe("active campaign offer contract", () => {
  it("renders the 90-day winback from canonical annual Membership without an invented promotion", () => {
    const campaign = CAMPAIGNS["email.sendWinback90d"];
    const output = `${campaign.subject({ unsubUrl: "/unsubscribe" })} ${campaign.render({ unsubUrl: "/unsubscribe" })}`;
    const annual = formatMinorUnits(
      PUBLIC_PLAN_PAGES.membership.price!.annualMinor!,
      "EUR",
    );

    expect(output).toContain(annual);
    for (const feature of PUBLIC_PLAN_PAGES.membership.features) {
      expect(output).toContain(feature);
    }
    expect(output).not.toMatch(/40%|WINBACKLIFE|door closes|longest-running members/i);
  });

  it("derives the 30-day VIP prompt from canonical VIP features", () => {
    const campaign = CAMPAIGNS["email.sendUpgradePrompt30d"];
    const output = campaign.render({
      name: "Buyer",
      milestonesCompleted: 5,
      unsubUrl: "/unsubscribe",
    });

    for (const feature of PUBLIC_PLAN_PAGES.vip.features) {
      expect(output).toContain(feature);
    }
    expect(output).not.toContain("recurring private guidance");
  });

  it("keeps all 51 rendered campaigns free of unsupported timing, prevalence, and outcome claims", () => {
    const golden = JSON.parse(
      readFileSync(
        join(__dirname, "..", "__fixtures__", "email-golden.json"),
        "utf8",
      ),
    ) as {
      cases: Array<{ id: string; subject: string | null; html: string | null }>;
    };
    const offenders: string[] = [];

    for (const campaign of golden.cases) {
      const output = `${campaign.subject ?? ""} ${campaign.html ?? ""}`
        .replace(/<[^>]*>/g, " ")
        .replace(/\s+/g, " ");
      for (const pattern of UNSUPPORTED_RENDERED_CLAIMS) {
        const match = pattern.exec(output);
        if (match) offenders.push(`${campaign.id}: ${match[0]}`);
      }
    }

    expect(golden.cases).toHaveLength(51);
    expect(offenders, "unsupported claims escaped into rendered campaign output").toEqual([]);
  });
});
