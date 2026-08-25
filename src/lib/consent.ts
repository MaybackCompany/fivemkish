// Minimal consent state shared by every non-essential analytics and attribution
// path. The small cookie mirror lets the edge proxy obey the same choice.

export type ConsentChoice = "accepted" | "rejected";

const KEY = "cookie_consent";
const EVENT = "cookie-consent-change";
export const ANALYTICS_CONSENT_COOKIE = "analytics_consent";
const CONSENT_MAX_AGE = 60 * 60 * 24 * 365;

function parseChoice(value: string | null | undefined): ConsentChoice | null {
  return value === "accepted" || value === "rejected" ? value : null;
}

function consentCookie(): ConsentChoice | null {
  if (typeof document === "undefined") return null;
  return parseChoice(
    document.cookie
      .split(";")
      .map((part) => part.trim())
      .find((part) => part.startsWith(`${ANALYTICS_CONSENT_COOKIE}=`))
      ?.slice(ANALYTICS_CONSENT_COOKIE.length + 1),
  );
}

export function getConsent(): ConsentChoice | null {
  if (typeof window === "undefined") return null;
  let stored: ConsentChoice | null = null;
  let storageReadable = false;
  try {
    stored = parseChoice(window.localStorage.getItem(KEY));
    storageReadable = true;
  } catch {
    // Cookie fallback below keeps consent usable when storage is blocked.
  }
  const cookie = consentCookie();
  if (!storageReadable) return cookie;

  // Reject wins any disagreement. This prevents a stale accepted value in one
  // persistence layer from keeping vendors alive after another tab revokes.
  if (stored === "rejected" || cookie === "rejected") return "rejected";
  if (stored === "accepted" || cookie === "accepted") return "accepted";
  return null;
}

export function setConsent(choice: ConsentChoice): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(KEY, choice);
  } catch {
    // The cookie still persists the explicit choice.
  }
  const secure = window.location.protocol === "https:" ? "; Secure" : "";
  document.cookie = `${ANALYTICS_CONSENT_COOKIE}=${choice}; Max-Age=${CONSENT_MAX_AGE}; Path=/; SameSite=Lax${secure}`;
  window.dispatchEvent(new CustomEvent<ConsentChoice>(EVENT, { detail: choice }));
}

export function hasAnalyticsConsent(): boolean {
  return getConsent() === "accepted";
}

/** Server/edge companion: fail closed unless the exact request cookie accepts. */
export function requestHasAnalyticsConsent(
  request: Pick<Request, "headers">,
): boolean {
  const cookieHeader = request.headers.get("cookie");
  if (!cookieHeader) return false;
  return cookieHeader.split(";").some((part) => {
    const separator = part.indexOf("=");
    if (separator < 0) return false;
    return (
      part.slice(0, separator).trim() === ANALYTICS_CONSENT_COOKIE &&
      part.slice(separator + 1).trim() === "accepted"
    );
  });
}

// Subscribe to consent changes. Returns an unsubscribe fn.
export function onConsentChange(cb: (choice: ConsentChoice) => void): () => void {
  if (typeof window === "undefined") return () => {};
  const handler = (e: Event) => cb((e as CustomEvent<ConsentChoice>).detail);
  const storageHandler = (event: StorageEvent) => {
    if (event.key !== KEY) return;
    // `storage` fires only in the other documents sharing this origin. Read
    // both persistence layers there and fail closed if the choice disappeared.
    cb(getConsent() ?? "rejected");
  };
  window.addEventListener(EVENT, handler);
  window.addEventListener("storage", storageHandler);
  return () => {
    window.removeEventListener(EVENT, handler);
    window.removeEventListener("storage", storageHandler);
  };
}
