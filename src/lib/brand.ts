// Brand SSOT — the single source of truth for brand identity and site-level
// entity values (name, canonical @ids, logo, legal name, descriptions,
// alternate names, sameAs). Machine-readable brand signals (JSON-LD, titles,
// og, manifest) consume these constants instead of re-declaring literals.

export const SITE_URL: string = (process.env.NEXT_PUBLIC_SITE_URL ?? "https://fivemcoach.com").replace(/\/$/, "");

export const BRAND_NAME = "FiveM Coach";
export const LEGAL_NAME = "KGA TECH FZ LLC";

export const WEBSITE_ID = `${SITE_URL}/#website`;
export const ORG_ID = `${SITE_URL}/#organization`;
export const LOGO_ID = `${SITE_URL}/#logo`;
export const LOGO_URL = `${SITE_URL}/logos/logoazul.webp`;

export const POSITIONING =
  "Technical execution and growth strategy for FiveM servers, developers, and Tebex store owners.";
export const PROVENANCE = "Built by the team behind Quasar Store.";
export const ORG_DESCRIPTION =
  "FiveM Coach identifies what is holding your FiveM project back, gives you the right next move, and helps you execute it or executes it for you. Built by the team behind Quasar Store.";

// "FiveMCoach" (one token) is now the ALTERNATE for co-reference (the domain
// spelling); the canonical name flipped to "FiveM Coach" on 2026-07-19.
export const WEBSITE_ALTERNATE_NAMES: readonly string[] = ["FiveMCoach", "fivemcoach.com"];
export const ORG_ALTERNATE_NAMES: readonly string[] = [
  "FiveMCoach",
  "FiveM Coach by Quasar",
  "Quasar University",
  "Quasar Academy",
];

/**
 * The ONE Discord invite. Every CTA, email and schema reference reads this.
 *
 * 2026-08-08: the repo carried four invites and the most-used one,
 * `discord.gg/quasaruniversity`, is DEAD — the Discord API returns the same
 * `{"message":"Unknown Invite","code":10006}` for it as for a string typed at
 * random. It was the default behind /go/discord, the value of
 * NEXT_PUBLIC_DISCORD_INVITE in .env.production, the sameAs below, and 14
 * on-site CTAs, so every "join the Discord" call to action was broken.
 *
 * The other two are LIVE and both reach the right guild: `DuTTnCw5fM` (note the
 * lowercase f — invite codes are case-sensitive) and `P7397mjsW4`, both guild
 * 1314332305233281165 with 2416 members, neither expiring. P7397mjsW4 is the
 * default here only because it lands on a text channel; DuTTnCw5fM opens a
 * voice channel, which is a poor arrival for a new member.
 *
 * Which guild is not a branding preference, it is determined: DISCORD_GUILD_ID
 * is 1314332305233281165, the guild role grants are written to.
 * `discord.gg/quasarstore` is live but points at guild 1042987309198483607,
 * the Quasar Store scripts community — a buyer who joins there never receives
 * their member role, so it stays a sameAs entry and never a join CTA.
 *
 * If a vanity URL is created for guild 1314332305233281165, set
 * NEXT_PUBLIC_DISCORD_INVITE and GO_URL_DISCORD to it; nothing else changes.
 */
export const DISCORD_INVITE_URL =
  process.env.NEXT_PUBLIC_DISCORD_INVITE ?? "https://discord.gg/P7397mjsW4";

// Verified entity profiles. Legacy domains included so AI co-references them
// to fivemcoach.
// Wikidata item Q140548666 was DELETED by moderators as self-promotion
// (owner-created 2026-07-14, confirmed 404 on 2026-07-16) — do not re-add a
// Wikidata sameAs until an item survives review. Wikidata notability needs
// independent coverage first (press, directories); until then the entity
// anchors are the profiles below.
export const SAME_AS: readonly string[] = [
  DISCORD_INVITE_URL,
  "https://www.quasar-store.com",
  "https://www.trustpilot.com/review/buy.quasar-store.com",
  "https://www.youtube.com/@quasarstore",
  "https://quasaruniversity.com",
  "https://quasaracademy.dev",
];

// Public metrics SSOT (2026-07-23): the ONE source for the site's public
// track-record numbers (scripts sold, servers launched, community size, Tebex
// awards). Components (AboutStats, ProofStrip, /company-information) read
// these instead of re-declaring literals — never increment the numbers in a
// component; update them here, with a source, when the owner reconfirms them.
export const BRAND_METRICS = {
  scriptsSold: "60,000+",
  serversLaunched: "2,000+",
  communityMembers: "30,000+",
  tebexAwardsCount: "6x",
  tebexAwards: "6x Tebex Legends Award",
  verifiedAt: "July 2026",
} as const;

export interface PublisherRef {
  "@id": string;
}

/**
 * Canonical publisher/provider reference for child pages (articles, lessons,
 * courses): points at the ONE `#organization` node instead of recreating an
 * ad-hoc Organization literal.
 */
export function publisherRef(): PublisherRef {
  return {
    "@id": ORG_ID,
  };
}

