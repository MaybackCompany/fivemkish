import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { notifyOwner, type OwnerAlertTransports } from "@/lib/owner-alert";

const event = {
  kind: "lead" as const,
  source: "enterprise_apply",
  title: "Enterprise application",
  email: "owner@example.com",
};

describe("Enterprise owner-alert delivery policy", () => {
  let transports: OwnerAlertTransports;

  beforeEach(() => {
    transports = {
      dm: vi.fn().mockResolvedValue(true),
      channel: vi.fn().mockResolvedValue(true),
    };
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    delete process.env.DISCORD_LEAD_WEBHOOK_URL;
  });

  it("delivers to both transports when explicitly requested", async () => {
    const result = await notifyOwner({ ...event, delivery: "both" }, transports);

    expect(transports.dm).toHaveBeenCalledTimes(1);
    expect(transports.channel).toHaveBeenCalledTimes(1);
    expect(result).toEqual({
      requested: "both",
      dm: "delivered",
      channel: "delivered",
      delivered: true,
    });
  });

  it("honors explicit channel and dm modes without implicit fan-out", async () => {
    const channelResult = await notifyOwner(
      { ...event, delivery: "channel" },
      transports,
    );
    expect(channelResult.requested).toBe("channel");
    expect(transports.channel).toHaveBeenCalledTimes(1);
    expect(transports.dm).not.toHaveBeenCalled();

    vi.clearAllMocks();
    const dmResult = await notifyOwner({ ...event, delivery: "dm" }, transports);
    expect(dmResult.requested).toBe("dm");
    expect(transports.dm).toHaveBeenCalledTimes(1);
    expect(transports.channel).not.toHaveBeenCalled();
  });

  it("keeps auto intent behavior and falls back from a failed high-intent DM", async () => {
    vi.mocked(transports.dm).mockResolvedValue(false);

    const result = await notifyOwner({ ...event, delivery: "auto" }, transports);

    expect(transports.dm).toHaveBeenCalledTimes(1);
    expect(transports.channel).toHaveBeenCalledTimes(1);
    expect(result).toEqual({
      requested: "auto",
      dm: "failed",
      channel: "delivered",
      delivered: true,
    });
  });

  it("routes unqualified Enterprise submissions quietly in auto mode", async () => {
    const result = await notifyOwner(
      {
        ...event,
        source: "enterprise_unqualified",
        delivery: "auto",
      },
      transports,
    );

    expect(transports.channel).toHaveBeenCalledTimes(1);
    expect(transports.dm).not.toHaveBeenCalled();
    expect(result.channel).toBe("delivered");
  });

  it("disables Discord mentions in the real channel transport", async () => {
    process.env.DISCORD_LEAD_WEBHOOK_URL = "https://discord.invalid/test-webhook";
    const fetchMock = vi.fn().mockResolvedValue(new Response(null, { status: 204 }));
    vi.stubGlobal("fetch", fetchMock);

    await notifyOwner({
      ...event,
      delivery: "channel",
      details: { Project: "@everyone [click](https://example.invalid)" },
    });

    const init = fetchMock.mock.calls[0]?.[1] as RequestInit;
    const payload = JSON.parse(String(init.body));
    expect(payload.allowed_mentions).toEqual({ parse: [] });
    expect(payload.embeds[0].fields).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          name: "Project",
          value: expect.stringContaining("\\@everyone"),
        }),
      ]),
    );
  });
});
