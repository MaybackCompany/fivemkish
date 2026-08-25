export const CLIENT_MESSAGE_SELECTION = {
  checkup: true,
  cookieConsent: true,
  guarantee: ["xray"],
  landingNav: ["language", "selectLanguage"],
  landingV3: [
    "capabilities",
    "ecosystem",
    "faq",
    "final",
    "hero",
    "immediateProof",
    "journey",
    "logoCloud",
    "method",
    "pricing",
    "problem",
    "supportLevels",
    "testimonials",
    "trust",
  ],
} as const;

export function projectClientMessages(messages: Record<string, unknown>) {
  return Object.fromEntries(
    Object.entries(CLIENT_MESSAGE_SELECTION).map(([namespace, keys]) => {
      const value = messages[namespace];
      if (keys === true || !value || typeof value !== "object") {
        return [namespace, value];
      }

      const record = value as Record<string, unknown>;
      return [namespace, Object.fromEntries(keys.map((key) => [key, record[key]]))];
    }),
  );
}
