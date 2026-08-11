// Minimal cookie-consent state. Non-essential analytics (PostHog) must not run
// until the visitor accepts. Stored in localStorage; a window event lets the
// banner and the analytics provider react without prop-drilling.

export type ConsentChoice = "accepted" | "rejected";

const KEY = "cookie_consent";
const EVENT = "cookie-consent-change";

export function getConsent(): ConsentChoice | null {
  if (typeof window === "undefined") return null;
  const v = window.localStorage.getItem(KEY);
  return v === "accepted" || v === "rejected" ? v : null;
}

export function setConsent(choice: ConsentChoice): void {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(KEY, choice);
  window.dispatchEvent(new CustomEvent<ConsentChoice>(EVENT, { detail: choice }));
}

export function hasAnalyticsConsent(): boolean {
  return getConsent() === "accepted";
}

// Subscribe to consent changes. Returns an unsubscribe fn.
export function onConsentChange(cb: (choice: ConsentChoice) => void): () => void {
  if (typeof window === "undefined") return () => {};
  const handler = (e: Event) => cb((e as CustomEvent<ConsentChoice>).detail);
  window.addEventListener(EVENT, handler);
  return () => window.removeEventListener(EVENT, handler);
}

