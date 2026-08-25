const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? "https://fivemcoach.com";

export function getLeadUnsubscribeUrl(token: string): string {
  return `${SITE_URL}/api/leads/unsubscribe?token=${encodeURIComponent(token)}`;
}

export function isValidLeadUnsubscribeToken(token: string): boolean {
  return /^[A-Za-z0-9_-]{12,191}$/.test(token);
}
