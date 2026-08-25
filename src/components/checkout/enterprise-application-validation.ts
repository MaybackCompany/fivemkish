type CheckoutApplicationRequest = (
  input: RequestInfo | URL,
  init?: RequestInit,
) => Promise<Response>;

export async function verifyEnterpriseApplicationForCheckout(
  input: { intakeId: string | null; email: string },
  request: CheckoutApplicationRequest = fetch,
): Promise<boolean> {
  if (!input.intakeId) return false;
  try {
    const response = await request("/api/billing/enterprise-intake", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(input),
    });
    const data = await response.json().catch(() => ({})) as {
      approved?: boolean;
      intakeId?: string;
    };
    return response.ok && data.approved === true && data.intakeId === input.intakeId;
  } catch {
    return false;
  }
}
