import { localePathPrefix } from "@/i18n/config";
// Single source of truth for the member "guides" — long-form reference docs
// rendered as hub pages under /school/guides. The hub HTML content lives in
// content/hubs/guides/<slug>.html (registered in content/hubs/manifest.json);
// this module is the navigation SSOT consumed by the TSX surfaces that link to
// them: the School home References & kits grid, the School Toolbox, and the
// member dashboard guides card.

export type GuideAudience = "server_owner" | "developer";

export interface SchoolGuide {
  /** Hub route slug under /guides (also the URL segment under /school/guides). */
  slug: string;
  /** Short card title. */
  title: string;
  /** One-line description of what the guide covers. */
  blurb: string;
  /** Which toolbox audience the guide belongs under. */
  audience: GuideAudience;
  /** Lucide icon name (kept as a string so server + client agree). */
  iconKey: string;
}

export const SCHOOL_GUIDES: readonly SchoolGuide[] = [
  {
    slug: "qbcore-guide",
    title: "QBCore Beginner's Guide",
    blurb:
      "How qb-core itself works: players, money, jobs, commands, callbacks, and the client vs server split. Written for anyone who has never touched QBCore.",
    audience: "developer",
    iconKey: "BookOpen",
  },
  {
    slug: "qbcore-jobs-guide",
    title: "QBCore Jobs Guide",
    blurb:
      "Define, edit, and add jobs in QBCore.Shared.Jobs, with the grade fields explained and the full current job and grade list.",
    audience: "developer",
    iconKey: "Briefcase",
  },
  {
    slug: "quasar-commands",
    title: "Quasar Store Commands",
    blurb:
      "Every slash command across the Quasar Store scripts, grouped by resource, with a note on what each one does and its permission.",
    audience: "server_owner",
    iconKey: "Terminal",
  },
] as const;

/** Absolute, locale-prefixed href for a guide. */
export function guideHref(locale: string, slug: string): string {
  return `${localePathPrefix(locale)}/school/guides/${slug}`;
}

/** Absolute, locale-prefixed href for the guides index. */
export function guidesIndexHref(locale: string): string {
  return `${localePathPrefix(locale)}/school/guides`;
}

/** Guides for one toolbox audience, in declared order. */
export function guidesForAudience(audience: GuideAudience): SchoolGuide[] {
  return SCHOOL_GUIDES.filter((g) => g.audience === audience);
}

