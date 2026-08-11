import { describe, expect, it } from "vitest";
import {
  PARTNER_APPLICATION_CLICK_EVENT,
  PARTNER_OUTBOUND_CLICK_EVENT,
  partnerApplicationClickProperties,
  partnerOutboundClickProperties,
  ZEROTRUST_PARTNER_CLICK_EVENT,
} from "./partner-analytics";
import { DISCORD_INVITE_URL } from "./brand";

describe("partner analytics", () => {
  it("keeps the generic and legacy event names stable", () => {
    expect(PARTNER_OUTBOUND_CLICK_EVENT).toBe("partner_outbound_click");
    expect(PARTNER_APPLICATION_CLICK_EVENT).toBe("partner_application_click");
    expect(ZEROTRUST_PARTNER_CLICK_EVENT).toBe("partner_zerotrust_click");
  });

  it("builds the bounded outbound payload used by every dossier link", () => {
    expect(
      partnerOutboundClickProperties({
        partner: "fiveforge",
        placement: "dossier_link",
        kind: "official",
        destination: new URL("https://five-forge.com/"),
        policy: "editorial",
        locale: "en",
      }),
    ).toEqual({
      partner: "fiveforge",
      placement: "dossier_link",
      kind: "official",
      host: "five-forge.com",
      policy: "editorial",
      locale: "en",
    });
  });

  it("records the sponsored policy for ZeroTrust without changing its legacy event", () => {
    expect(
      partnerOutboundClickProperties({
        partner: "zerotrust",
        placement: "fact_source",
        kind: "docs",
        destination: new URL("https://zerotrust-ac.net/en/docs"),
        policy: "sponsored",
        locale: "en",
      }),
    ).toMatchObject({
      partner: "zerotrust",
      host: "zerotrust-ac.net",
      policy: "sponsored",
    });
  });

  it("builds a bounded Discord application payload from the real invite", () => {
    expect(
      partnerApplicationClickProperties({
        destination: new URL(DISCORD_INVITE_URL),
        locale: "en",
        placement: "partners_footer",
      }),
    ).toEqual({
      placement: "partners_footer",
      host: new URL(DISCORD_INVITE_URL).hostname,
      locale: "en",
    });
  });
});

