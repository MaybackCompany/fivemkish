import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";

// GET /api/user/unsubscribe?userId=X&token=Y
export async function GET(req: NextRequest) {
  const userId = req.nextUrl.searchParams.get("userId");
  const token = req.nextUrl.searchParams.get("token");

  if (!userId || !token) {
    return new NextResponse(htmlPage("Missing parameters."), {
      status: 400,
      headers: { "Content-Type": "text/html; charset=utf-8" },
    });
  }

  // Look up user and compare token against stored cryptographic unsubscribeToken
  const user = await db.user.findUnique({
    where: { id: userId },
    select: { unsubscribeToken: true },
  });

  if (!user || user.unsubscribeToken !== token) {
    return new NextResponse(htmlPage("Invalid unsubscribe link."), {
      status: 403,
      headers: { "Content-Type": "text/html; charset=utf-8" },
    });
  }

  try {
    await db.user.update({
      where: { id: userId },
      data: { emailOptOut: true },
    });

    return new NextResponse(
      htmlPage("You've been unsubscribed from non-transactional emails."),
      {
        status: 200,
        headers: { "Content-Type": "text/html; charset=utf-8" },
      },
    );
  } catch {
    return new NextResponse(
      htmlPage("Something went wrong. Please try again or contact support."),
      {
        status: 500,
        headers: { "Content-Type": "text/html; charset=utf-8" },
      },
    );
  }
}

function htmlPage(message: string): string {
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>FiveM Coach by Quasar</title>
  <style>
    body { font-family: 'Segoe UI', Roboto, sans-serif; display: flex; align-items: center; justify-content: center; min-height: 100vh; margin: 0; background: #f9fafb; color: #374151; }
    .card { background: #fff; border-radius: 12px; padding: 32px 40px; box-shadow: 0 1px 3px rgba(0,0,0,0.1); text-align: center; max-width: 420px; }
    h1 { font-size: 20px; color: #111827; margin: 0 0 12px; }
    p { font-size: 15px; line-height: 1.6; margin: 0; }
  </style>
</head>
<body>
  <div class="card">
    <h1>FiveM Coach by Quasar</h1>
    <p>${message}</p>
  </div>
</body>
</html>`;
}

