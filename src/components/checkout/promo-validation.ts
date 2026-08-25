type PromoRequest = (
  input: RequestInfo | URL,
  init?: RequestInit,
) => Promise<Response>;

export type PromoPreflightResult =
  | {
      ok: true;
      code: string;
      percentOff: number | null;
      amountOff: number | null;
      description: string;
      firstInvoiceOnly: boolean;
    }
  | { ok: false; error: string };

export async function validatePromoBeforePayment(
  input: {
    code: string;
    tierSlug?: string;
    billing?: string;
  },
  request: PromoRequest = fetch,
  signal?: AbortSignal,
): Promise<PromoPreflightResult> {
  try {
    const response = await request("/api/billing/promo/validate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(input),
      signal,
    });
    const data = (await response.json().catch(() => ({}))) as {
      valid?: boolean;
      code?: string;
      percentOff?: number | null;
      amountOff?: number | null;
      description?: string;
      firstInvoiceOnly?: boolean;
      error?: string;
    };
    if (!response.ok || !data.valid || !data.code) {
      return { ok: false, error: data.error ?? "That code isn't valid." };
    }
    return {
      ok: true,
      code: data.code,
      percentOff: data.percentOff ?? null,
      amountOff: data.amountOff ?? null,
      description: data.description ?? "Discount applied",
      firstInvoiceOnly: data.firstInvoiceOnly === true,
    };
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError") {
      return { ok: false, error: "Promo validation was cancelled." };
    }
    return { ok: false, error: "Couldn't check that code right now." };
  }
}
