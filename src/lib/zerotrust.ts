export const ZEROTRUST_HOSTS = [
  "zerotrust-ac.net",
  "www.zerotrust-ac.net",
] as const;

export const ZEROTRUST_PRODUCT_URL = "https://zerotrust-ac.net/en";
export const ZEROTRUST_DOCS_URL = "https://zerotrust-ac.net/en/docs";
export const ZEROTRUST_ANNOUNCEMENT_URL =
  "https://zerotrust-ac.net/en/blog/zerotrust-partners-with-fivem-coach-by-quasar";

/**
 * FiveM Coach publicly describes ZeroTrust as a partner and promotes the
 * product from commercial/editorial content. Keep those outbound links
 * qualified consistently instead of relying on an unverified compensation
 * classification at each call site.
 */
export const ZEROTRUST_LINK_REL = "noopener noreferrer sponsored";

