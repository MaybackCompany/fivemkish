import { DEFAULT_LOCALE, localePathPrefix } from "@/i18n/config";

export interface AccountSection {
  id: string;
  label: string;
  href: string;
  description: string;
}

export interface MemberRoute {
  id: string;
  label: string;
  href: string;
  description: string;
}

export function localizedPath(locale: string, href: string): string {
  if (
    href.startsWith("#") ||
    href.startsWith("http://") ||
    href.startsWith("https://") ||
    href.startsWith("mailto:") ||
    href.startsWith("tel:")
  ) {
    return href;
  }

  const normalized = href.startsWith("/") ? href : `/${href}`;

  // localePrefix "as-needed" (2026-08-10): en paths are unprefixed — a
  // "/en/..." href would be a link to a 308 redirect.
  if (locale === DEFAULT_LOCALE) return normalized;

  const localePrefix = localePathPrefix(locale);

  if (normalized === localePrefix || normalized.startsWith(`${localePrefix}/`)) {
    return normalized;
  }

  return normalized === "/" ? localePrefix : `${localePrefix}${normalized}`;
}

export const accountSections = [
  {
    id: "profile",
    label: "Profile",
    href: "/account#profile",
    description: "Your public member identity",
  },
  {
    id: "server-profile",
    label: "Your server",
    href: "/account#server-profile",
    description: "Server name, stage, goals, and links",
  },
  {
    id: "membership",
    label: "Membership",
    href: "/account#membership",
    description: "Billing, subscription, and purchases",
  },
  {
    id: "team",
    label: "Team",
    href: "/account#team",
    description: "Seats, invites, and teammate access",
  },
  {
    id: "linked-accounts",
    label: "Linked accounts",
    href: "/account#linked-accounts",
    description: "Discord, GitHub, and role access",
  },
  {
    id: "courses",
    label: "Courses",
    href: "/account#courses",
    description: "Your videos and learning progress",
  },
  {
    id: "activity",
    label: "Activity",
    href: "/account#activity",
    description: "Recent lessons, posts, and events",
  },
  {
    id: "referrals",
    label: "Referrals",
    href: "/account#referrals",
    description: "Invite links and rewards",
  },
  {
    id: "next-steps",
    label: "Next steps",
    href: "/account#next-steps",
    description: "Your roadmap and next action",
  },
] as const satisfies readonly AccountSection[];

export const memberRoutes = [
  {
    id: "dashboard",
    label: "Dashboard",
    href: "/dashboard",
    description: "Your main command center",
  },
  {
    id: "classroom",
    label: "Videos",
    href: "/classroom",
    description: "Courses, lessons, and progress",
  },
  {
    id: "library",
    label: "Guides",
    href: "/school",
    description: "FiveM School written guides and tracks",
  },
  {
    id: "tools",
    label: "Tools",
    href: "/toolkit",
    description: "The curated builder toolkit",
  },
  {
    id: "calendar",
    label: "Calendar",
    href: "/calendar",
    description: "Live calls and events",
  },
  {
    id: "tickets",
    label: "Help tickets",
    href: "/services/tickets",
    description: "Support and service requests",
  },
  {
    id: "store",
    label: "Store",
    href: "/services",
    description: "Products, guides, and services",
  },
] as const satisfies readonly MemberRoute[];

export const accountQuickRoutes = [
  ...accountSections,
  {
    id: "purchases",
    label: "Purchases",
    href: "/account/purchases",
    description: "Products and service orders",
  },
  {
    id: "tickets",
    label: "Help tickets",
    href: "/services/tickets",
    description: "Open requests and support",
  },
  {
    id: "calendar",
    label: "Calendar",
    href: "/calendar",
    description: "Calls and live sessions",
  },
] as const satisfies readonly AccountSection[];

