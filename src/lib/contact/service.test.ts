import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  submitContactLead,
  type ContactServiceDependencies,
} from "@/lib/contact/service";

const NOW = new Date("2026-08-15T09:30:00.000Z");

describe("contact lead pipeline", () => {
  let dependencies: ContactServiceDependencies;

  beforeEach(() => {
    dependencies = {
      persist: vi.fn().mockResolvedValue({ id: "lead-contact-1" }),
      notify: vi.fn().mockResolvedValue({ delivered: true }),
      sendCampaign: vi.fn().mockResolvedValue({ success: true }),
      now: () => NOW,
    };
  });

  it("persists a valid inquiry without enrolling it in marketing", async () => {
    const result = await submitContactLead(
      {
        email: "Alex@example.com ",
        name: " Alex ",
        phone: " +34 600 000 000 ",
        message: "I need help stabilizing my server.",
        source: "contact_form",
        leadMagnet: "public-contact-form",
        meta: {
          firstTouchSource: "youtube",
          currentPath: "/en/contact?utm_campaign=launch",
          transactionalConsent: false,
          marketingConsent: false,
        },
      },
      dependencies,
    );

    expect(result).toEqual({
      ok: true,
      spam: false,
      leadId: "lead-contact-1",
      contact: {
        email: "alex@example.com",
        name: "Alex",
        source: "contact_form",
        articleSlug: null,
      },
    });
    expect(dependencies.persist).toHaveBeenCalledWith({
      email: "alex@example.com",
      name: "Alex",
      phone: "+34 600 000 000",
      message: "I need help stabilizing my server.",
      discordUsername: null,
      source: "contact_form",
      leadMagnet: "public-contact-form",
      articleSlug: null,
      metaJson: JSON.stringify({
        firstTouchSource: "youtube",
        currentPath: "/en/contact?utm_campaign=launch",
        transactionalConsent: false,
        marketingConsent: false,
      }),
      unsubscribedAt: NOW,
    });
  });

  it("sends the transactional acknowledgement independently of marketing consent", async () => {
    await submitContactLead(
      {
        email: "alex@example.com",
        name: "Alex",
        message: "Please review my server project.",
        source: "contact_form",
        meta: {
          transactionalConsent: true,
          marketingConsent: false,
        },
      },
      dependencies,
    );

    expect(dependencies.sendCampaign).toHaveBeenCalledWith(
      "contact.submissionReceived",
      { email: "alex@example.com" },
      { name: "Alex" },
    );
    expect(dependencies.persist).toHaveBeenCalledWith(
      expect.objectContaining({ unsubscribedAt: NOW }),
    );
  });

  it("routes every real inquiry to the private leads channel", async () => {
    await submitContactLead(
      {
        email: "owner-channel@example.com",
        name: "Sam",
        discordUsername: "sam_dev",
        message: "I need a performance review.",
        source: "contact_form",
        meta: {
          projectType: "FiveM server",
          preferredContact: "Discord",
          marketingConsent: false,
        },
      },
      dependencies,
    );

    expect(dependencies.notify).toHaveBeenCalledWith(
      expect.objectContaining({
        kind: "lead",
        source: "contact_form",
        delivery: "channel",
        email: "owner-channel@example.com",
        name: "Sam",
        discordUsername: "sam_dev",
        details: expect.objectContaining({
          "Lead ID": "lead-contact-1",
          Message: "I need a performance review.",
          "Project type": "FiveM server",
          "Preferred contact": "Discord",
        }),
      }),
    );
  });

  it.each([
    ["partner_inquiry", "New partnership inquiry", "public-partner-inquiry"],
    ["talent_inquiry", "New talent inquiry", "public-talent-inquiry"],
  ] as const)(
    "persists %s with its own source and owner-alert title",
    async (source, title, leadMagnet) => {
      const result = await submitContactLead(
        {
          email: `${source}@example.com`,
          name: "Casey",
          source,
          transactionalConsent: true,
          marketingConsent: false,
          meta: {
            currentPath: source === "partner_inquiry" ? "/partners" : "/careers",
          },
        },
        dependencies,
      );

      expect(result).toEqual(
        expect.objectContaining({
          ok: true,
          contact: expect.objectContaining({ source }),
        }),
      );
      expect(dependencies.persist).toHaveBeenCalledWith(
        expect.objectContaining({ source, leadMagnet, unsubscribedAt: NOW }),
      );
      expect(dependencies.notify).toHaveBeenCalledWith(
        expect.objectContaining({ source, title, delivery: "channel" }),
      );
      expect(dependencies.sendCampaign).toHaveBeenCalledWith(
        "contact.submissionReceived",
        { email: `${source}@example.com` },
        { name: "Casey" },
      );
    },
  );

  it("sends a private operational copy when the owner inbox is configured", async () => {
    dependencies.ownerInboxEmail = () => "owner@example.com";

    await submitContactLead(
      {
        email: "contact@example.com",
        name: "Morgan",
        message: "I need a scoped server review.",
        source: "contact_form",
        meta: {
          projectType: "FiveM server",
          budgetRange: "€500 to €1,199",
          startDate: "Within 30 days",
        },
      },
      dependencies,
    );

    expect(dependencies.sendCampaign).toHaveBeenCalledWith(
      "internal.leadAlert",
      { email: "owner@example.com" },
      expect.objectContaining({
        kind: "contact",
        name: "Morgan",
        email: "contact@example.com",
        source: "contact_form",
      }),
    );
  });

  it("silently accepts a filled honeypot without any side effect", async () => {
    const result = await submitContactLead(
      {
        email: "bot@example.com",
        source: "contact_form",
        companyWebsite: "https://spam.invalid",
      },
      dependencies,
    );

    expect(result).toEqual({ ok: true, spam: true, leadId: null });
    expect(dependencies.persist).not.toHaveBeenCalled();
    expect(dependencies.notify).not.toHaveBeenCalled();
    expect(dependencies.sendCampaign).not.toHaveBeenCalled();
  });

  it("rejects oversized contact content before persistence", async () => {
    const result = await submitContactLead(
      {
        email: "long@example.com",
        source: "contact_form",
        message: "x".repeat(4001),
      },
      dependencies,
    );

    expect(result).toEqual({ ok: false, error: "Message is too long." });
    expect(dependencies.persist).not.toHaveBeenCalled();
    expect(dependencies.notify).not.toHaveBeenCalled();
  });

  it("rejects oversized attribution metadata instead of storing truncated JSON", async () => {
    const result = await submitContactLead(
      {
        email: "meta@example.com",
        source: "contact_form",
        meta: { referrer: `https://example.com/${"x".repeat(8000)}` },
      },
      dependencies,
    );

    expect(result).toEqual({ ok: false, error: "Meta is too large." });
    expect(dependencies.persist).not.toHaveBeenCalled();
  });

  it("rejects malformed consent values instead of treating them as consent", async () => {
    const result = await submitContactLead(
      {
        email: "consent-type@example.com",
        source: "contact_form",
        meta: { marketingConsent: "yes" },
      },
      dependencies,
    );

    expect(result).toEqual({
      ok: false,
      error: "Marketing consent must be true or false.",
    });
    expect(dependencies.persist).not.toHaveBeenCalled();
    expect(dependencies.sendCampaign).not.toHaveBeenCalled();
  });

  it("enrolls only explicit marketing consent without sending a transactional email", async () => {
    await submitContactLead(
      {
        email: "marketing-only@example.com",
        source: "contact_form",
        marketingConsent: true,
        transactionalConsent: false,
        meta: { firstTouchSource: "google" },
      },
      dependencies,
    );

    expect(dependencies.persist).toHaveBeenCalledWith(
      expect.objectContaining({
        unsubscribedAt: null,
        metaJson: JSON.stringify({
          firstTouchSource: "google",
          transactionalConsent: false,
          marketingConsent: true,
        }),
      }),
    );
    expect(dependencies.sendCampaign).not.toHaveBeenCalled();
  });

  it("keeps a persisted inquiry successful when notification delivery fails", async () => {
    vi.mocked(dependencies.notify).mockRejectedValueOnce(new Error("offline"));
    vi.mocked(dependencies.sendCampaign).mockRejectedValueOnce(
      new Error("provider unavailable"),
    );

    const result = await submitContactLead(
      {
        email: "delivery-failure@example.com",
        name: "Taylor",
        source: "contact_form",
        transactionalConsent: true,
      },
      dependencies,
    );

    expect(result).toEqual(
      expect.objectContaining({ ok: true, spam: false, leadId: "lead-contact-1" }),
    );
  });
});
