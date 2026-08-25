/**
 * T1.11 — /go/<target> redirects everyone, counts only humans.
 *
 * The acceptance criterion this file exists for: "bot hits stay out of the
 * click count". An unfiltered count is worse than no count, because it reads
 * as authoritative while crawler traffic inflates whichever channel is linked
 * from the most pages — and the footer Discord link is on every page.
 */
import { describe, it, expect, vi, beforeEach } from "vitest";

const mockDb = { outboundClick: { create: vi.fn() } };
vi.mock("@/lib/db", () => ({ db: mockDb }));

const ctx = (target: string) => ({ params: Promise.resolve({ target }) });

function request(headers: Record<string, string> = {}): Request {
  return new Request("https://fivemcoach.com/go/tebex", { headers });
}

const BROWSER_UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126 Safari/537.36";
const ANALYTICS_CONSENT = "analytics_consent=accepted";

async function GET(req: Request, target: string) {
  const mod = await import("@/app/go/[target]/route");
  return mod.GET(req, ctx(target));
}

beforeEach(() => {
  vi.clearAllMocks();
  mockDb.outboundClick.create.mockResolvedValue({ id: "oc_1" });
});

describe("T1.11: /go outbound redirects", () => {
  it("redirects a human to the destination and records the click", async () => {
    const res = await GET(request({ "user-agent": BROWSER_UA, cookie: ANALYTICS_CONSENT }), "tebex");

    expect(res.status).toBe(302);
    expect(res.headers.get("location")).toContain("quasar-store.com");
    expect(mockDb.outboundClick.create).toHaveBeenCalledTimes(1);
    expect(mockDb.outboundClick.create.mock.calls[0][0].data.target).toBe("tebex");
  });

  it("redirects without recording before analytics consent", async () => {
    const res = await GET(request({ "user-agent": BROWSER_UA }), "tebex");

    expect(res.status).toBe(302);
    expect(mockDb.outboundClick.create).not.toHaveBeenCalled();
  });

  it("tags the outbound URL so the return trip can be matched", async () => {
    const res = await GET(request({ "user-agent": BROWSER_UA }), "youtube");
    const loc = new URL(res.headers.get("location")!);

    expect(loc.searchParams.get("utm_campaign")).toBe("go_youtube");
  });

  it("a crawler is redirected but NOT counted", async () => {
    const res = await GET(
      request({ "user-agent": "Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)" }),
      "tebex",
    );

    // Still 302: refusing crawlers would make the link look broken to them.
    expect(res.status).toBe(302);
    expect(mockDb.outboundClick.create).not.toHaveBeenCalled();
  });

  it("filters the AI crawlers too, not just Googlebot", async () => {
    for (const ua of ["GPTBot/1.0", "ClaudeBot/1.0", "PerplexityBot/1.0", "Discordbot/2.0"]) {
      await GET(request({ "user-agent": ua }), "discord");
    }
    expect(mockDb.outboundClick.create).not.toHaveBeenCalled();
  });

  it("credits the click to the channel the visitor originally arrived from", async () => {
    const ft = encodeURIComponent(JSON.stringify({ source: "youtube", medium: "referral" }));
    await GET(request({ "user-agent": BROWSER_UA, cookie: `${ANALYTICS_CONSENT}; qu_ft=${ft}` }), "tebex");

    expect(mockDb.outboundClick.create.mock.calls[0][0].data.firstTouchSource).toBe("youtube");
  });

  it("a corrupted first-touch cookie does not stop the click being counted", async () => {
    await GET(request({ "user-agent": BROWSER_UA, cookie: `${ANALYTICS_CONSENT}; qu_ft=%%%garbage` }), "tebex");

    expect(mockDb.outboundClick.create).toHaveBeenCalledTimes(1);
    expect(mockDb.outboundClick.create.mock.calls[0][0].data.firstTouchSource).toBeNull();
  });

  it("an unknown target goes home instead of erroring at the visitor", async () => {
    const { SITE_URL } = await import("@/lib/seo-meta");
    const res = await GET(request({ "user-agent": BROWSER_UA }), "evil");

    expect(res.status).toBe(302);
    // Pinned to the canonical origin, never request.url. Behind the cloudflared
    // tunnel the request host is localhost:3001, which is how vanity referral
    // links once sent affiliates to https://localhost:3001 (2026-07-17). The
    // request here is for fivemcoach.com, so deriving from it would LOOK right
    // and still be the bug — hence asserting the SITE_URL origin exactly.
    expect(res.headers.get("location")).toBe(new URL("/", SITE_URL).toString());
    expect(mockDb.outboundClick.create).not.toHaveBeenCalled();
  });

  it("still redirects when the click log fails", async () => {
    mockDb.outboundClick.create.mockRejectedValue(new Error("db down"));
    const err = vi.spyOn(console, "error").mockImplementation(() => {});

    const res = await GET(
      request({ "user-agent": BROWSER_UA, cookie: ANALYTICS_CONSENT }),
      "discord",
    );

    // Losing a measurement row must never cost the visitor the click.
    expect(res.status).toBe(302);
    expect(res.headers.get("location")).toContain("discord.gg/");
    err.mockRestore();
  });
});
