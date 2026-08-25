interface IntentResult {
  paymentIntent?: { status?: string | null } | null;
  setupIntent?: { status?: string | null } | null;
}

function intentStatus(result: IntentResult): string | null | undefined {
  return result.paymentIntent?.status ?? result.setupIntent?.status;
}

export function intentWasCanceled(result: IntentResult): boolean {
  return intentStatus(result) === "canceled";
}

export function intentConfirmationProblem(result: IntentResult): string | null {
  const status = intentStatus(result);
  if (status === "requires_action") {
    return "Your bank still requires authentication. Complete the verification or try again.";
  }
  if (status === "requires_payment_method") {
    return "This payment method was not accepted. Try again or use a different method.";
  }
  if (status === "canceled") {
    return "This payment was canceled. Please try again.";
  }
  return null;
}
