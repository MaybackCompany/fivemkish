// Brand SSOT — the single source of truth for brand identity and site-level
// entity values (name, canonical @ids, logo, legal name, descriptions,
// alternate names, sameAs). Machine-readable brand signals (JSON-LD, titles,
// og, manifest) consume these constants instead of re-declaring literals.

export const SITE_URL: string = (process.env.NEXT_PUBLIC_SITE_URL ?? "https://fivemcoach.com").replace(/\/$/, "");

export const BRAND_NAME = "FiveMCoach";
export const LEGAL_NAME = "KGA TECH FZ LLC";

export const WEBSITE_ID = `${SITE_URL}/#website`;
export const ORG_ID = `${SITE_URL}/#organization`;
export const LOGO_ID = `${SITE_URL}/#logo`;
export const LOGO_URL = `${SITE_URL}/brand/fivemcoach/mark-dark.png`;

export const POSITIONING =
  "FiveM learning and advisory for developers and server owners, with bounded AI answers, private guidance, and separately scoped implementation.";
export const PROVENANCE = "FiveMCoach education, guidance, and implementation.";
export const ORG_DESCRIPTION =
  "FiveMCoach is a FiveM learning and advisory platform for developers and server owners. It combines structured development paths, AI answers for routine questions, private guidance for project-specific decisions, and separately scoped implementation.";

/** Update only when the public entity, offer, or primary page content changes. */
export const PUBLIC_SITE_UPDATED_AT = "2026-08-21";

export const FOUNDER_PROFILE = {
  id: `${SITE_URL}/#kishi`,
  name: "Kishi",
  role: "Founder & Lead Mentor",
  url: `${SITE_URL}/authors/kishi`,
  image: `${SITE_URL}/landing-v2-assets/operators/kishi.webp`,
  bio: "Kishi is the founder and lead mentor of FiveMCoach. He leads FiveMCoach's education, audits, strategy, and scoped implementation work for server owners and developers.",
  knowsAbout: [
    "FiveM",
    "QBCore",
    "ESX",
    "QBox",
    "txAdmin",
    "FiveM server development",
    "Lua scripting",
    "Tebex",
  ],
} as const;

// The product's active Organization/Brand name is the one-token FiveMCoach.
// The spaced spelling remains a co-reference for readers and legacy citations;
// Quasar-era product names are historical context, not active entity aliases.
export const WEBSITE_ALTERNATE_NAMES: readonly string[] = [
  "FiveM Coach",
  "fivemcoach.com",
];
export const ORG_ALTERNATE_NAMES: readonly string[] = ["FiveM Coach"];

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

// Profiles that identify FiveM Coach itself. Quasar Store's corporate YouTube,
// Trustpilot, website, and Discord are evidence for the related team, not
// sameAs identities for this organization, so they deliberately stay out of
// this list. A redirect alone does not establish same-entity provenance, so
// legacy domains stay out until independently verified.
// Wikidata item Q140548666 was DELETED by moderators as self-promotion
// (owner-created 2026-07-14, confirmed 404 on 2026-07-16) — do not re-add a
// Wikidata sameAs until an item survives review. Wikidata notability needs
// independent coverage first (press, directories); until then the entity
// anchors are the profiles below.
export const SAME_AS: readonly string[] = [
  DISCORD_INVITE_URL,
];

export interface PublicClaimEvidence {
  approved: true;
  sourceUrl: string;
  attribution: string;
  reviewedAt: string;
}

/** Evidence records approved for clean-launch public claims. */
export const PUBLIC_CLAIM_EVIDENCE = {
  "offer-contract": {
    approved: true,
    sourceUrl: "/plans",
    attribution: "FiveMCoach plan contract",
    reviewedAt: PUBLIC_SITE_UPDATED_AT,
  },
  "pricing-matrix": {
    approved: true,
    sourceUrl: "/plans",
    attribution: "FiveMCoach plan pricing",
    reviewedAt: PUBLIC_SITE_UPDATED_AT,
  },
} as const satisfies Record<string, PublicClaimEvidence>;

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
