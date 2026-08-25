interface IntentLike {
  id?: string | null;
  client_secret?: string | null;
}

export function withIntentReturnParams(
  returnUrl: string,
  result: {
    paymentIntent?: IntentLike | null;
    setupIntent?: IntentLike | null;
  },
): string {
  const intent = result.paymentIntent ?? result.setupIntent;
  if (!intent?.id) return returnUrl;

  const url = new URL(returnUrl);
  if (result.paymentIntent) {
    url.searchParams.set("payment_intent", intent.id);
    if (intent.client_secret) {
      url.searchParams.set("payment_intent_client_secret", intent.client_secret);
    }
  } else {
    url.searchParams.set("setup_intent", intent.id);
    if (intent.client_secret) {
      url.searchParams.set("setup_intent_client_secret", intent.client_secret);
    }
  }
  return url.toString();
}
