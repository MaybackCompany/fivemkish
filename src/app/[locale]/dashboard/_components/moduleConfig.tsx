import type { ReactElement } from "react";
import {
  Calendar,
  GraduationCap,
  PlaySquare,
  ShieldCheck,
  Store,
  Wrench,
} from "lucide-react";
import type { ModuleKey } from "./types";

/**
 * Static presentation metadata for each gated module. The access *state*
 * (unlocked | locked | hidden) is never stored here — it is read live from the
 * resolver's `modules` map (ActivitySummary.modules). This file only owns the
 * icon, label, one-line blurb, and destination href so the grid stays a thin
 * projection of the data contract.
 *
 * `admin` is intentionally part of the catalog (so an admin sees it) but the
 * grid never renders a module whose state is "hidden", which is the case for
 * every non-admin row — so it is never teased.
 */
export interface ModuleMeta {
  key: ModuleKey;
  title: string;
  /** One short scannable line. No em dashes (house rule). */
  blurb: string;
  /** Destination path (locale prefixed by the consumer). */
  href: string;
  icon: ReactElement;
}

const ICON = "h-[18px] w-[18px]";

/**
 * Ordered for scannability: the learning core first (videos, guides, tools),
 * then the live/relationship surfaces (calendar, workspace), then the store,
 * then admin (only ever shown to admins).
 */
export const DASHBOARD_MODULES: readonly ModuleMeta[] = [
  {
    key: "videos",
    title: "Videos",
    blurb: "Courses, lessons, and recorded walkthroughs.",
    href: "/classroom",
    icon: <PlaySquare className={ICON} aria-hidden="true" />,
  },
  {
    key: "library",
    title: "Guides",
    blurb: "The FiveM School written playbooks and tracks.",
    href: "/school",
    icon: <GraduationCap className={ICON} aria-hidden="true" />,
  },
  {
    key: "tools",
    title: "Tools",
    blurb: "The curated builder toolbox and utilities.",
    href: "/toolkit",
    icon: <Wrench className={ICON} aria-hidden="true" />,
  },
  {
    key: "events",
    title: "Calendar",
    blurb: "Live calls and events. RSVP in a click.",
    href: "/calendar",
    icon: <Calendar className={ICON} aria-hidden="true" />,
  },
  {
    key: "store",
    title: "Store",
    blurb: "Products, templates, and add-ons.",
    href: "/services",
    icon: <Store className={ICON} aria-hidden="true" />,
  },
  {
    key: "admin",
    title: "Admin",
    blurb: "Operator console and member management.",
    href: "/admin",
    icon: <ShieldCheck className={ICON} aria-hidden="true" />,
  },
] as const;

