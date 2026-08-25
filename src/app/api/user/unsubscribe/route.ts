import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import { db } from "@/lib/db";

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/\"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

function page(content: string, status = 200): NextResponse {
  return new NextResponse(
    `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><title>Email preferences | FiveMCoach</title><style>:root{color-scheme:light dark}body{font-family:Inter,ui-sans-serif,system-ui,sans-serif;display:grid;place-items:center;min-height:100vh;margin:0;padding:24px;background:#fff;color:#0c0a09}.card{width:min(100%,420px);box-sizing:border-box;background:#fff;border:1px solid #e8e6e5;border-radius:16px;padding:32px;box-shadow:0 4px 16px rgba(0,0,0,.05);text-align:center}h1{font-size:22px;line-height:1.2;margin:0 0 12px}p{font-size:15px;line-height:1.6;color:#78716c;margin:0 0 20px}button,a{display:inline-flex;min-height:44px;align-items:center;justify-content:center;border:0;border-radius:999px;padding:0 20px;background:#3ba6f1;color:#0c0a09;font:inherit;font-weight:600;text-decoration:none;cursor:pointer}@media(prefers-color-scheme:dark){body{background:#0c0a09;color:#fff}.card{background:#1c1917;border-color:#44403c}p{color:#d6d3d1}}</style></head><body><main class="card">${content}</main></body></html>`,
    {
      status,
      headers: {
        "Cache-Control": "no-store",
        "Content-Type": "text/html; charset=utf-8",
        "X-Robots-Tag": "noindex, nofollow",
      },
    },
  );
}

export async function GET(request: NextRequest) {
  const params = new URL(request.url).searchParams;
  const userId = params.get("userId") ?? "";
  const token = params.get("token") ?? "";
  if (!userId || !token) {
    return page("<h1>That link is not valid.</h1><p>No email preferences were changed.</p>", 400);
  }

  const user = await db.user.findUnique({
    where: { id: userId },
    select: { unsubscribeToken: true },
  });
  if (!user || user.unsubscribeToken !== token) {
    return page("<h1>That link is not valid.</h1><p>No email preferences were changed.</p>", 403);
  }

  return page(`<h1>Stop marketing emails?</h1><p>Confirm below and FiveMCoach will stop sending non-transactional emails to this address.</p><form method="post"><input type="hidden" name="userId" value="${escapeHtml(userId)}"><input type="hidden" name="token" value="${escapeHtml(token)}"><button type="submit">Unsubscribe</button></form>`);
}

export async function POST(request: NextRequest) {
  const form = await request.formData();
  const userId = typeof form.get("userId") === "string" ? String(form.get("userId")) : "";
  const token = typeof form.get("token") === "string" ? String(form.get("token")) : "";
  if (!userId || !token) {
    return page("<h1>That link is not valid.</h1><p>No email preferences were changed.</p>", 400);
  }

  try {
    const result = await db.user.updateMany({
      where: { id: userId, unsubscribeToken: token },
      data: { emailOptOut: true },
    });
    if (result.count === 0) {
      return page("<h1>That link is no longer active.</h1><p>No email preferences were changed.</p>", 403);
    }
    return page("<h1>You are unsubscribed.</h1><p>FiveMCoach will no longer send non-transactional emails to this address.</p><a href=\"/\">Return home</a>");
  } catch {
    return page("<h1>Something went wrong.</h1><p>Please try again or contact support.</p>", 500);
  }
}
