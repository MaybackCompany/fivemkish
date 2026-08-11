import { NextRequest, NextResponse } from "next/server";
import { Resend } from "resend";
import { getSession } from "@/lib/permissions";
import { checkRateLimit } from "@/lib/rate-limit";

export async function POST(req: NextRequest) {
  // Require an authenticated session — this endpoint sends mail from our domain.
  const session = await getSession();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  // Rate limit: 5 requests per user per hour.
  const rateCheck = checkRateLimit(
    `discount-offer:${session.user.id}`,
    5,
    60 * 60 * 1000,
  );
  if (!rateCheck.allowed) {
    return NextResponse.json(
      {
        error: "Too many requests. Please try again later.",
        retryAfter: rateCheck.retryAfter,
      },
      { status: 429 },
    );
  }

  try {
    const { email, tier } = await req.json();

    if (!email || !tier) {
      return NextResponse.json(
        { error: "Missing email or tier" },
        { status: 400 },
      );
    }

    const apiKey = process.env.RESEND_API_KEY;
    if (!apiKey) {
      return NextResponse.json(
        { error: "Email delivery is not configured" },
        { status: 503 },
      );
    }
    const resend = new Resend(apiKey);

    const code = tier === "elite" ? "20EliteQU" : "20ProQU";
    const tierName = tier === "elite" ? "Elite" : "Builder";
    const checkoutUrl = `${process.env.NEXT_PUBLIC_SITE_URL}/checkout?tier=${tier}&billing=yearly&coupon=${code}`;

    await resend.emails.send({
      from: "Kishi <hello@quasaruniversity.com>",
      to: email,
      subject: `Your 20% off ${tierName} access is waiting`,
      html: `
        <div style="font-family: Inter, -apple-system, sans-serif; max-width: 480px; margin: 0 auto; padding: 32px 20px;">
          <p style="font-size: 15px; color: #1a1a1a; line-height: 1.6;">Hey,</p>
          <p style="font-size: 15px; color: #1a1a1a; line-height: 1.6;">
            I noticed you checked out ${tierName} but didn't finish, and I wanted to make sure price wasn't the reason.
          </p>
          <p style="font-size: 15px; color: #1a1a1a; line-height: 1.6;">
            Use code <strong style="color: #c4841d; font-size: 17px;">${code}</strong> for 20% off your first payment.
          </p>
          <div style="text-align: center; margin: 28px 0;">
            <a href="${checkoutUrl}" style="display: inline-block; background: #c4841d; color: white; padding: 14px 32px; border-radius: 8px; text-decoration: none; font-weight: 600; font-size: 14px;">
              Get my ${tierName} access (20% off)
            </a>
          </div>
          <p style="font-size: 13px; color: #666; line-height: 1.5;">
            This code expires in 48 hours. After that, standard pricing applies.
          </p>
          <p style="font-size: 15px; color: #1a1a1a; line-height: 1.6;">
            If you have questions, just reply to this email. I read every one.
          </p>
          <p style="font-size: 15px; color: #1a1a1a; line-height: 1.6;">
            Kishi<br/>
            <span style="font-size: 12px; color: #888;">Founder, FiveM Coach by Quasar</span>
          </p>
        </div>
      `,
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Discount email failed:", error);
    return NextResponse.json({ error: "Failed to send" }, { status: 500 });
  }
}

