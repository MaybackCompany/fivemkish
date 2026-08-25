import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { isValidLeadUnsubscribeToken } from "@/lib/lead-unsubscribe";

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/\"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

function page(content: string): NextResponse {
  return new NextResponse(
    `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><title>Email preferences | FiveMCoach</title><style>body{margin:0;background:#ffffff;color:#0c0a09;font-family:Inter,system-ui,sans-serif}.shell{min-height:100vh;display:grid;place-items:center;padding:24px}.card{width:min(100%,480px);padding:32px;border:1px solid #e8e6e5;border-radius:16px;background:#fff;box-shadow:0 12px 45px rgba(17,12,46,.08)}h1{margin:0 0 12px;font-size:28px;line-height:1.15}p{margin:0 0 20px;color:#57534e;line-height:1.6}button,a{display:inline-flex;min-height:44px;align-items:center;justify-content:center;border:0;border-radius:999px;padding:0 20px;background:#3ba6f1;color:#0c0a09;font:inherit;font-weight:600;text-decoration:none;cursor:pointer}@media(prefers-color-scheme:dark){body{background:#1c1917;color:#ffffff}.card{border-color:#44403c;background:#292524}p{color:#d6d3d1}}</style></head><body><main class="shell"><section class="card">${content}</section></main></body></html>`,
    {
      headers: {
        "Cache-Control": "no-store",
        "Content-Type": "text/html; charset=utf-8",
        "X-Robots-Tag": "noindex, nofollow",
      },
    },
  );
}

export async function GET(request: NextRequest) {
  const token = new URL(request.url).searchParams.get("token") ?? "";
  if (!isValidLeadUnsubscribeToken(token)) {
    return page("<h1>That link is not valid.</h1><p>Open the latest FiveMCoach email and try its unsubscribe link again.</p><a href=\"/\">Return home</a>");
  }

  return page(`<h1>Stop marketing emails?</h1><p>Confirm below and FiveMCoach will stop sending lead nurture and promotional follow-ups to this address.</p><form method="post"><input type="hidden" name="token" value="${escapeHtml(token)}"><button type="submit">Unsubscribe</button></form>`);
}

export async function POST(request: NextRequest) {
  const form = await request.formData();
  const token = typeof form.get("token") === "string" ? String(form.get("token")) : "";
  if (!isValidLeadUnsubscribeToken(token)) {
    return page("<h1>That link is not valid.</h1><p>No email preferences were changed.</p><a href=\"/\">Return home</a>");
  }

  const result = await db.lead.updateMany({
    where: { unsubscribeToken: token },
    data: { unsubscribedAt: new Date() },
  });

  if (result.count === 0) {
    return page("<h1>That link is no longer active.</h1><p>No email preferences were changed.</p><a href=\"/\">Return home</a>");
  }

  return page("<h1>You are unsubscribed.</h1><p>FiveMCoach will no longer send lead nurture or promotional follow-ups to this address.</p><a href=\"/\">Return home</a>");
}
