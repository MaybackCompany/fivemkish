"use client";

import {
  createContext,
  useContext,
  useEffect,
  useState,
  useCallback,
} from "react";
import {
  COOKIE_CURRENCY,
  COOKIE_CURRENCY_SOURCE,
  COOKIE_MAX_AGE,
  CURRENCY_META,
  isTier1Currency,
  isZeroDecimal,
  type Currency,
  type Tier1Currency,
} from "@/i18n/config";
import { pppPrice } from "@/lib/pricing-matrix";

/**
 * Currency context — DISPLAY ONLY.
 *
 * Hard constraint: we never do FX math in-app. The `PRICING` matrix and
 * Stripe `currency_options` agree on the exact amount per currency, and
 * that exact amount is both displayed AND charged. This context just tells
 * the `<Price />` component which row of the matrix to pick.
 *
 * The cookie is already set by middleware on first visit based on
 * x-vercel-ip-country. This provider reads it and lets the user override.
 */
interface CurrencyContextValue {
  currency: Currency;
  setCurrency: (code: Currency) => void;
  /** True if the currency isn't USD — used to gate small UX hints. */
  isNonDefault: boolean;
  /** Symbol for lightweight UI like a switcher. Prefer `<Price />` everywhere else. */
  symbol: string;
  /** Locale for Intl.NumberFormat when formatting. */
  formatLocale: string;
  /** True if currency stores whole units (HUF, JPY, etc.). */
  zeroDecimal: boolean;
  /**
   * Format a USD-cents amount in the active currency, using the PPP matrix
   * for tier-1 currencies and falling back to USD for tail currencies.
   * NOTE: prefer the `<Price />` component for tiered prices; this helper is
   * for ad-hoc inline amounts (banners, value-stack rows, etc.).
   */
  format: (usdCents: number) => string;
  /** Backward-compat flag for sections that show an approximate-price hint. */
  isConverted: boolean;
}

const CurrencyContext = createContext<CurrencyContextValue | null>(null);

function readCookie(name: string): string | null {
  if (typeof document === "undefined") return null;
  const match = document.cookie.match(
    new RegExp("(?:^|; )" + name + "=([^;]*)"),
  );
  return match ? decodeURIComponent(match[1]) : null;
}

function writeCookie(name: string, value: string): void {
  if (typeof document === "undefined") return;
  document.cookie = `${name}=${encodeURIComponent(value)}; max-age=${COOKIE_MAX_AGE}; path=/; samesite=lax`;
}

export function CurrencyProvider({ children }: { children: React.ReactNode }) {
  const [currency, setCurrencyState] = useState<Currency>("USD");

  useEffect(() => {
    const fromCookie = readCookie(COOKIE_CURRENCY);
    if (fromCookie && /^[A-Z]{3}$/.test(fromCookie)) {
      setCurrencyState(fromCookie);
    }
  }, []);

  const setCurrency = useCallback((code: Currency) => {
    const upper = code.toUpperCase();
    setCurrencyState(upper);
    writeCookie(COOKIE_CURRENCY, upper);
    // Mark the choice as user-sourced so middleware's geo-refresh won't
    // overwrite it on the next request.
    writeCookie(COOKIE_CURRENCY_SOURCE, "user");
  }, []);

  const meta = CURRENCY_META[currency] ?? CURRENCY_META.USD;
  const displayCurrency = isTier1Currency(currency) ? currency : "USD";
  const displayMeta = CURRENCY_META[displayCurrency] ?? CURRENCY_META.USD;
  const zeroDecimal = isZeroDecimal(displayCurrency);

  const format = useCallback(
    (usdCents: number) => {
      const amountMinor =
        displayCurrency === "USD"
          ? usdCents
          : pppPrice(usdCents, displayCurrency as Tier1Currency);
      const major = zeroDecimal ? amountMinor : amountMinor / 100;
      try {
        return new Intl.NumberFormat(displayMeta.locale, {
          style: "currency",
          currency: displayCurrency,
          minimumFractionDigits: zeroDecimal ? 0 : 2,
          maximumFractionDigits: zeroDecimal ? 0 : 2,
        }).format(major);
      } catch {
        const formatted = zeroDecimal
          ? Math.round(major).toLocaleString("en-US")
          : major.toFixed(2);
        return `${displayMeta.symbol}${formatted}`;
      }
    },
    [displayCurrency, displayMeta.locale, displayMeta.symbol, zeroDecimal],
  );

  return (
    <CurrencyContext.Provider
      value={{
        currency,
        setCurrency,
        isNonDefault: currency !== "USD",
        symbol: meta.symbol,
        formatLocale: meta.locale,
        zeroDecimal: isZeroDecimal(currency),
        format,
        isConverted: currency !== "USD",
      }}
    >
      {children}
    </CurrencyContext.Provider>
  );
}

export function useCurrency() {
  const ctx = useContext(CurrencyContext);
  if (!ctx) {
    throw new Error("useCurrency must be used within CurrencyProvider");
  }
  return ctx;
}

