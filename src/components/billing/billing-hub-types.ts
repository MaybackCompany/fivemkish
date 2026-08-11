/** Shared client-side types for the billing hub surfaces. */

export interface BillingLifetime {
  tierName: string;
  tierSlug: string;
  amountMinor: number;
  currency: string;
  purchasedAt: string;
  features: string[];
}

export interface BillingTier {
  id: string;
  name: string;
  slug: string;
  description: string;
  price: number;
  yearlyPrice: number | null;
  permissionLevel: number;
  features: string[];
}

export interface BillingSubscription {
  id: string;
  status: string;
  interval: "monthly" | "quarterly" | "yearly";
  currency: string;
  amountMinor: number;
  nextChargeAt: string | null;
  currentPeriodStart: string | null;
  currentPeriodEnd: string | null;
  cancelAtPeriodEnd: boolean;
  canceledAt: string | null;
  tier: BillingTier;
}

export interface PaymentMethodRow {
  id: string;
  type: string;
  brand: string;
  last4: string;
  expMonth: number | null;
  expYear: number | null;
  isDefault: boolean;
}

export interface InvoiceRow {
  id: string;
  date: string;
  description: string;
  amountMinor: number;
  currency: string;
  status: string;
  hostedInvoiceUrl: string | null;
  invoicePdf: string | null;
}

export function formatBillingDate(iso: string | null): string {
  if (!iso) return "";
  return new Date(iso).toLocaleDateString("en-US", {
    month: "long",
    day: "numeric",
    year: "numeric",
  });
}

export function readApiError(data: unknown, fallback: string): string {
  if (typeof data === "object" && data !== null && "error" in data) {
    const value = (data as { error: unknown }).error;
    if (typeof value === "string" && value.length > 0) return value;
  }
  return fallback;
}

