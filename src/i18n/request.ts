import { getRequestConfig } from "next-intl/server";
import { hasLocale } from "next-intl";
import { routing } from "./routing";
import enMessages from "@/messages/en.json";

type Messages = {
  [key: string]: string | number | boolean | null | Messages | Messages[] | string[];
};

/**
 * Deep-merge a locale's messages over the English baseline so any key missing
 * in a translation falls back to English instead of throwing MISSING_MESSAGE.
 * Plain objects merge recursively; arrays and primitives replace wholesale.
 */
function deepMerge(base: Messages, override: Messages): Messages {
  const out: Messages = { ...base };
  for (const key of Object.keys(override)) {
    const baseVal = base[key];
    const overrideVal = override[key];
    const bothPlainObjects =
      baseVal !== null &&
      overrideVal !== null &&
      typeof baseVal === "object" &&
      typeof overrideVal === "object" &&
      !Array.isArray(baseVal) &&
      !Array.isArray(overrideVal);
    out[key] = bothPlainObjects
      ? deepMerge(baseVal as Messages, overrideVal as Messages)
      : overrideVal;
  }
  return out;
}

/**
 * Server-side request config consumed by NextIntlClientProvider and server
 * components. The matching message file is dynamically imported per request and
 * deep-merged over the English baseline so untranslated keys degrade to English.
 */
export default getRequestConfig(async ({ requestLocale }) => {
  const requested = await requestLocale;
  const locale = hasLocale(routing.locales, requested)
    ? requested
    : routing.defaultLocale;

  const en = enMessages as unknown as Messages;
  const messages =
    locale === "en"
      ? en
      : deepMerge(
          en,
          (await import(`@/messages/${locale}.json`)).default as unknown as Messages,
        );

  return { locale, messages };
});

