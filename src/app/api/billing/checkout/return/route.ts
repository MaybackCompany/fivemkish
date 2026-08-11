import { NextRequest, NextResponse } from "next/server";
import { getStripeInstance, getAppUrl } from "@/lib/stripe";
import { db } from "@/lib/db";
import { getSession } from "@/lib/permissions";
import { COOKIE_LOCALE, DEFAULT_LOCALE, LOCALES, localePathPrefix } from "@/i18n/config";
import { minorToMajor } from "@/lib/opinly-purchase";

// Resolve the viewer's locale PREFIX from the cookie so Stripe browser
// redirects land on the canonical route in one hop. localePrefix "as-needed"
// (2026-08-10): "" for en (bare paths), "/es" etc. otherwise. Checkout
// Sessions created before the migration carry /en return URLs in Stripe's
// copy — those take one benign 308 hop (query preserved).
function localePrefixFromRequest(request: NextRequest): string {
  const cookie = request.cookies.get(COOKIE_LOCALE)?.value;
  const locale =
    cookie && (LOCALES as readonly string[]).includes(cookie)
      ? cookie
      : DEFAULT_LOCALE;
  return localePathPrefix(locale);
}

// GET /api/billing/checkout/return — handle return from embedded checkout
// Returns JSON when called with Accept: application/json (from page fetch),
// otherwise redirects (for Stripe return_url).
export async function GET(request: NextRequest) {
  const prefix = localePrefixFromRequest(request);
  try {
    // Verify user is authenticated
    const authSession = await getSession();
    if (!authSession?.user?.id) {
      const appUrl = getAppUrl();
      const acceptsJson =
        request.headers.get("accept")?.includes("application/json") ?? false;
      if (acceptsJson) {
        return NextResponse.json(
          { status: "error", error: "Unauthorized" },
          { status: 401 },
        );
      }
      // Guest buyers (no session) land here after paying. Send them to sign-in
      // with a welcome flag so the page can prompt them to check their email
      // for the set-password link.
      return NextResponse.redirect(`${appUrl}${prefix}/sign-in?welcome=1`);
    }

    const { searchParams } = new URL(request.url);
    const sessionId = searchParams.get("session_id");
    const acceptsJson =
      request.headers.get("accept")?.includes("application/json") ?? false;

    if (!sessionId) {
      if (acceptsJson) {
        return NextResponse.json(
          { status: "error", error: "Missing session ID" },
          { status: 400 },
        );
      }
      const appUrl = getAppUrl();
      return NextResponse.redirect(`${appUrl}${prefix || "/"}#pricing`);
    }

    const stripe = getStripeInstance();
    const session = await stripe.checkout.sessions.retrieve(sessionId);

    // Verify the Stripe session belongs to the logged-in user
    const stripeUserId = session.metadata?.userId;
    if (stripeUserId && stripeUserId !== authSession.user.id) {
      if (acceptsJson) {
        return NextResponse.json(
          { status: "error", error: "Session does not belong to this user" },
          { status: 403 },
        );
      }
      const appUrl = getAppUrl();
      return NextResponse.redirect(`${appUrl}${prefix || "/"}#pricing`);
    }

    if (acceptsJson) {
      // JSON response for the checkout return / upsell page
      if (session.status === "complete") {
        const mode = session.mode; // "subscription" | "payment"
        const metadata = session.metadata ?? {};
        const billing = metadata.billing ?? "monthly";
        const tierSlug = metadata.tierSlug ?? null;

        // Opinly revenue attribution. Key on the session's PaymentIntent, not
        // the session id: the Stripe webhook tracks per succeeded PaymentIntent
        // (src/lib/opinly-server.ts), so matching ids dedupe browser + server
        // into ONE event. A subscription session has no PI of its own — its
        // first invoice's PI fires separately and carries the revenue there.
        const orderPaymentIntentId =
          typeof session.payment_intent === "string"
            ? session.payment_intent
            : session.payment_intent?.id ?? null;
        const orderCurrency = (session.currency ?? "usd").toUpperCase();
        const order = {
          orderId: orderPaymentIntentId,
          value:
            orderPaymentIntentId && session.amount_total != null
              ? minorToMajor(session.amount_total, orderCurrency)
              : null,
          currency: orderPaymentIntentId ? orderCurrency : null,
        };

        if (mode === "subscription" || (mode === "payment" && tierSlug)) {
          // Subscription or lifetime purchase -- resolve tier info
          const tierId = metadata.tierId;
          let tierName = "your plan";
          let resolvedTierSlug = tierSlug;
          if (tierId) {
            const tier = await db.subscriptionTier.findUnique({
              where: { id: tierId },
              select: { name: true, slug: true, price: true, yearlyPrice: true, quarterlyPrice: true, lifetimePrice: true },
            });
            if (tier) {
              tierName = tier.name;
              resolvedTierSlug = tier.slug;
            }
          }

          return NextResponse.json({
            status: "complete",
            purchaseType: tierSlug ? "subscription" : "subscription",
            tierName,
            tierSlug: resolvedTierSlug,
            billing,
            mode,
            path: metadata.path ?? null,
            ...order,
          });
        }

        // Product (one-time) purchase -- resolve product details
        const productId = metadata.productId;
        let product: {
          id: string;
          title: string;
          slug: string;
          pathTag: string | null;
          isLeadProduct: boolean;
          outcomePromise: string;
          ticketInstructions: string;
          deliveryChannel: string;
        } | null = null;

        if (productId) {
          product = await db.product.findUnique({
            where: { id: productId },
            select: {
              id: true,
              title: true,
              slug: true,
              pathTag: true,
              isLeadProduct: true,
              outcomePromise: true,
              ticketInstructions: true,
              deliveryChannel: true,
            },
          });
        }

        // Resolve the purchase createdAt for countdown seeding.
        let purchaseCreatedAt: string | null = null;
        let purchaseId: string | null = null;
        const purchase = await db.purchase.findFirst({
          where: { stripeSessionId: session.id },
          select: { id: true, createdAt: true },
        });
        if (purchase) {
          purchaseCreatedAt = purchase.createdAt.toISOString();
          purchaseId = purchase.id;
        }

        return NextResponse.json({
          status: "complete",
          purchaseType: "product",
          product: product
            ? {
                id: product.id,
                title: product.title,
                slug: product.slug,
                pathTag: product.pathTag,
                isLeadProduct: product.isLeadProduct,
                outcomePromise: product.outcomePromise,
                ticketInstructions: product.ticketInstructions,
                deliveryChannel: product.deliveryChannel,
              }
            : null,
          purchaseCreatedAt,
          purchaseId,
          billing: null,
          tierSlug: null,
          ...order,
        });
      }

      // Not complete
      return NextResponse.json({
        status: session.status ?? "unknown",
        purchaseType: null,
      });
    }

    // Redirect-based flow (Stripe return_url)
    const appUrl = getAppUrl();

    if (session.status === "complete") {
      // Route through upsell page instead of direct success
      return NextResponse.redirect(
        `${appUrl}${prefix}/checkout/upsell?session_id=${sessionId}`,
      );
    }

    if (session.status === "open") {
      return NextResponse.redirect(`${appUrl}${prefix || "/"}#pricing`);
    }

    return NextResponse.redirect(`${appUrl}${prefix || "/"}#pricing`);
  } catch (error) {
    console.error("GET /api/billing/checkout/return error:", error);

    const acceptsJson =
      request.headers.get("accept")?.includes("application/json") ?? false;
    if (acceptsJson) {
      return NextResponse.json(
        { status: "error", error: "Failed to verify checkout session" },
        { status: 500 },
      );
    }

    const appUrl = getAppUrl();
    return NextResponse.redirect(`${appUrl}${prefix || "/"}#pricing`);
  }
}

