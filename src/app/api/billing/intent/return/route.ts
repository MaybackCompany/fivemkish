import { NextRequest, NextResponse } from "next/server";
import { getStripeInstance } from "@/lib/stripe";
import { db } from "@/lib/db";
import { getSession } from "@/lib/permissions";
import { createDatabaseSession } from "@/lib/auth-session";
import { minorToMajor } from "@/lib/opinly-purchase";
import {
  publicOfferLabelForLegacyPlanLabel,
  publicOfferNameForLegacyTier,
} from "@/lib/offer-pages";
import { publicProductPresentation } from "@/lib/public-product-catalog";

// ---------------------------------------------------------------------------
// GET /api/billing/intent/return?payment_intent=... | ?setup_intent=...
//
// Success-page reconciliation for the Stripe Elements flow. Given a
// PaymentIntent or SetupIntent id, verify the intent succeeded and return the
// metadata the success page needs to render (tier name / product details).
//
// The webhook remains the source of truth for grant-access logic — this
// endpoint only reads state and returns what to render.
// ---------------------------------------------------------------------------

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const paymentIntentId = searchParams.get("payment_intent");
    const setupIntentId = searchParams.get("setup_intent");
    // Stripe appends the intent's client_secret to the return URL alongside the
    // id. The id alone can leak (referrer, logs, history); the client_secret is
    // high-entropy and only present in the genuine buyer's redirect, so we treat
    // it as proof-of-possession before doing anything privileged (guest login).
    const providedClientSecret =
      searchParams.get("payment_intent_client_secret") ??
      searchParams.get("setup_intent_client_secret");

    if (!paymentIntentId && !setupIntentId) {
      return NextResponse.json(
        { status: "error", error: "Missing intent ID" },
        { status: 400 },
      );
    }

    const stripe = getStripeInstance();

    let metadata: Record<string, string> = {};
    let status: string = "unknown";
    let mode: "subscription" | "payment" | "setup" = "payment";
    let customerId: string | null = null;
    let intentClientSecret: string | null = null;
    let intentCreated: number | null = null;
    // Opinly revenue attribution. The PaymentIntent id is the canonical order
    // id: the Stripe webhook keys its server-side `purchase` on the same value
    // (src/lib/opinly-server.ts), so the two calls dedupe into ONE event with
    // the server's revenue winning. Null for SetupIntents — nothing was charged.
    let orderId: string | null = null;
    let orderValue: number | null = null;
    let orderCurrency: string | null = null;

    if (paymentIntentId) {
      const pi = await stripe.paymentIntents.retrieve(paymentIntentId);
      metadata = (pi.metadata ?? {}) as Record<string, string>;
      status = pi.status;
      // Subscription vs one-off is determined by metadata below, not the PI type.
      mode = "payment";
      customerId = typeof pi.customer === "string" ? pi.customer : pi.customer?.id ?? null;
      intentClientSecret = pi.client_secret ?? null;
      intentCreated = pi.created;
      orderId = pi.id;
      orderCurrency = (pi.currency ?? "usd").toUpperCase();
      orderValue = minorToMajor(pi.amount_received || pi.amount, orderCurrency);
    } else if (setupIntentId) {
      const si = await stripe.setupIntents.retrieve(setupIntentId);
      metadata = (si.metadata ?? {}) as Record<string, string>;
      status = si.status;
      mode = "setup";
      customerId = typeof si.customer === "string" ? si.customer : si.customer?.id ?? null;
      intentClientSecret = si.client_secret ?? null;
      intentCreated = si.created;
    }

    // Proof-of-possession: the caller actually completed THIS checkout only if
    // they present the intent's client_secret. Required before guest auto-login
    // (createDatabaseSession) so a leaked intent id alone cannot mint a session.
    const clientSecretVerified =
      !!providedClientSecret &&
      !!intentClientSecret &&
      providedClientSecret === intentClientSecret;
    // Defence-in-depth: auto-login only for a freshly completed checkout.
    const intentIsRecent =
      intentCreated != null && Date.now() / 1000 - intentCreated < 3600;

    // Ownership. Authed buyers must own the intent. Guests (passwordless — the
    // inline flow supports guest checkout, so there is no session) are instead
    // bound to the intent via its Stripe customer mapping to a real local user,
    // so a guest's success page reconciles without forcing a login (otherwise a
    // genuine guest charge dead-ends on "Unauthorized").
    const authSession = await getSession();
    const sessionUserId = authSession?.user?.id ?? null;
    // A passwordless guest buyer we may auto-login below (see note after the
    // success check) so their purchase is immediately usable.
    let guestToLogin: { id: string } | null = null;
    if (sessionUserId) {
      if (metadata.userId && metadata.userId !== sessionUserId) {
        return NextResponse.json(
          { status: "error", error: "Intent does not belong to this user" },
          { status: 403 },
        );
      }
    } else {
      // No session: only reconcile intents that tie to a buyer in our system —
      // metadata.userId, or a customer that maps to a local User — so this can't
      // be used to probe arbitrary PaymentIntents.
      const ownerId =
        metadata.userId ||
        (customerId
          ? (
              await db.user.findFirst({
                where: { stripeCustomerId: customerId },
                select: { id: true },
              })
            )?.id ??
            null
          : null);
      if (!ownerId) {
        return NextResponse.json(
          { status: "error", error: "Unauthorized" },
          { status: 401 },
        );
      }
      // Only an intent explicitly created by the server-side guest flow may
      // auto-login. Passwordless alone is not proof of guest status because
      // OAuth and Discord accounts are passwordless too. Recheck that the
      // owner still has no identity, privileges, or session before minting one.
      // Without every proof we still render success, just without logging in.
      if (
        clientSecretVerified &&
        intentIsRecent &&
        metadata.guestCheckout === "1"
      ) {
        guestToLogin = await db.user.findFirst({
          where: {
            id: ownerId,
            passwordHash: null,
            disabledAt: null,
            discordId: null,
            role: "member",
            permissionLevel: 0,
            accounts: { none: {} },
            sessions: { none: {} },
          },
          select: { id: true },
        });
      }
    }

    const pendingStates = new Set(["processing", "requires_capture"]);
    if (pendingStates.has(status)) {
      return NextResponse.json({
        status: "pending",
        intentStatus: status,
        purchaseType: null,
      });
    }

    const isSuccess = status === "succeeded";

    if (!isSuccess) {
      return NextResponse.json({
        status,
        purchaseType: null,
      });
    }

    // Guest auto-login: the buyer paid as a passwordless guest (no session), so
    // establish one now that the charge succeeded. Without this they'd be a
    // logged-out visitor on the success page — Connect Discord and the dashboard
    // would bounce them to sign-in and the purchase would look lost. They still
    // account setup is delivered independently by the paid webhook.
    if (!sessionUserId && guestToLogin) {
      await createDatabaseSession(guestToLogin.id, request);
    }

    // Spread into every "complete" response so the success page can fire the
    // Opinly purchase event regardless of which purchase shape it renders.
    const order = { orderId, value: orderValue, currency: orderCurrency };

    const billing = metadata.billing ?? null;
    const tierSlug = metadata.tierSlug ?? null;
    const tierId = metadata.tierId ?? null;
    const productId = metadata.productId ?? null;

    // Multi-item cart checkout (POST /api/billing/cart-checkout, metadata
    // kind === "cart") carries neither tier nor single-product metadata, so it
    // would otherwise fall through to the tier fallback below and mislabel as
    // "subscription". SuccessClient uses this to clear the basket's product
    // lines (not the membership line — a combo leg 1 already does that via
    // CheckoutClient's inline onSuccess; this covers the 3DS-redirect path).
    if (metadata.kind === "cart") {
      return NextResponse.json({
        status: "complete",
        purchaseType: "cart",
        billing: null,
        tierSlug: null,
        ...order,
      });
    }

    // The invoice PaymentIntent for a DEFERRED subscription carries no tier
    // metadata (it lives on the subscription, not the PI). Fall back to the
    // buyer's most recent local Subscription so the success page shows the real
    // plan ("Elite") and its feature list — not the generic "your plan" + Free
    // feature list. Use the latest row (just created on Pay) to dodge the
    // webhook-activation race.
    let effTierId = tierId;
    const effTierSlug = tierSlug;
    if (!effTierId && !effTierSlug && !productId) {
      const buyerId =
        metadata.userId ||
        (customerId
          ? (
              await db.user.findFirst({
                where: { stripeCustomerId: customerId },
                select: { id: true },
              })
            )?.id ??
            null
          : null);
      if (buyerId) {
        const sub = await db.subscription.findFirst({
          where: { userId: buyerId },
          orderBy: { createdAt: "desc" },
          select: { tierId: true },
        });
        if (sub?.tierId) effTierId = sub.tierId;
      }
    }

    // Subscription / lifetime — resolve tier
    if (effTierSlug || effTierId) {
      let tierName = "your plan";
      let resolvedSlug = effTierSlug;
      if (effTierId) {
        const tier = await db.subscriptionTier.findUnique({
          where: { id: effTierId },
          select: { name: true, slug: true },
        });
        if (tier) {
          tierName =
            publicOfferNameForLegacyTier(tier.slug) ??
            publicOfferLabelForLegacyPlanLabel(tier.name);
          resolvedSlug = tier.slug;
        }
      }
      return NextResponse.json({
        status: "complete",
        purchaseType: "subscription",
        tierName,
        tierSlug: resolvedSlug,
        billing,
        mode,
        ...order,
      });
    }

    // Product — resolve product
    if (productId) {
      const storedProduct = await db.product.findUnique({
        where: { id: productId },
        select: {
          id: true,
          title: true,
          slug: true,
          description: true,
          type: true,
          membershipRequired: true,
          pathTag: true,
          isLeadProduct: true,
          outcomePromise: true,
          ticketInstructions: true,
          deliveryChannel: true,
        },
      });
      const product = storedProduct
        ? publicProductPresentation(storedProduct)
        : null;

      let purchaseCreatedAt: string | null = null;
      if (paymentIntentId) {
        const purchase = await db.purchase.findFirst({
          where: { stripePaymentIntentId: paymentIntentId },
          select: { createdAt: true },
        });
        if (purchase) {
          purchaseCreatedAt = purchase.createdAt.toISOString();
        }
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
        billing: null,
        tierSlug: null,
        ...order,
      });
    }

    // Fallback — no metadata linkage, but still succeeded
    return NextResponse.json({
      status: "complete",
      purchaseType: "subscription",
      tierName: "your plan",
      tierSlug: null,
      billing,
      mode,
      ...order,
    });
  } catch (error) {
    console.error("GET /api/billing/intent/return error:", error);
    return NextResponse.json(
      { status: "error", error: "Failed to verify intent" },
      { status: 500 },
    );
  }
}
