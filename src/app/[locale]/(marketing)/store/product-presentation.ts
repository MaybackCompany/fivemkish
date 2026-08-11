// Shared product presentation for the store surface. Labels, icons, and
// delivery copy are derived from type/deliveryChannel so cards and the
// detail page can never drift apart. No invented claims: delivery windows
// come from the service descriptions (ticket pipeline, 3-5 days).
import { createElement, type ReactElement } from "react";
import type { LucideIcon } from "lucide-react";
import {
  BookOpen,
  Rocket,
  Search,
  Wrench,
  Database,
  Gauge,
  LifeBuoy,
  Server,
  Store as StoreIcon,
  TrendingUp,
  Lightbulb,
} from "lucide-react";

// Powerup categories (Product.powerUpCategory). Each gets a distinct icon +
// a curated OKLCH hue so the catalog reads as a shelf of upgrades rather
// than a wall of identical cards. Hues are tasteful tints, not raw Tailwind.
export const POWERUP_CATEGORY: Record<
  string,
  { label: string; Icon: LucideIcon; hue: string }
> = {
  stack: { label: "Stack", Icon: Database, hue: "255" },
  rescue: { label: "Rescue", Icon: LifeBuoy, hue: "25" },
  performance: { label: "Performance", Icon: Gauge, hue: "150" },
  monetization: { label: "Monetization", Icon: TrendingUp, hue: "300" },
  growth: { label: "Growth", Icon: Rocket, hue: "210" },
  tebex: { label: "Tebex", Icon: StoreIcon, hue: "190" },
  infra: { label: "Infrastructure", Icon: Server, hue: "265" },
  concept: { label: "Concept", Icon: Lightbulb, hue: "85" },
};

// Legacy "entrepreneur" key kept so DB rows / pathTag values still render,
// normalized to Script Creator.
export const PATH_LABELS: Record<string, string> = {
  server_owner: "Server Creator",
  developer: "Script Creator",
  entrepreneur: "Script Creator",
};

export const TYPE_LABELS: Record<string, string> = {
  bundle: "Guide",
  resource: "Guide",
  course: "Course",
  consultation: "Audit & Strategy",
  service: "Service",
  certification: "Certification",
  lead: "Starter",
};

const LEARN_TYPES = new Set(["course", "certification", "bundle", "resource", "lead"]);

function productIcon(type: string, slug: string): LucideIcon {
  if (LEARN_TYPES.has(type)) return BookOpen;
  if (type === "consultation" || /audit|diagnostic|review/.test(slug)) return Search;
  if (/growth|launch|monetization|differentiation|concept/.test(slug)) return Rocket;
  return Wrench;
}

interface ProductIconProps {
  type: string;
  slug: string;
  className?: string;
}

/** Per-type icon, stable across cards and the detail page. */
export function ProductIcon({ type, slug, className }: ProductIconProps): ReactElement {
  return createElement(productIcon(type, slug), { className, "aria-hidden": true });
}

/**
 * Powerup visual: prefer the explicit category (icon + hue), else derive an
 * icon from type/slug and fall back to the brand accent hue. Returned hue is
 * an OKLCH hue angle used for the tinted icon tile.
 */
export function powerUpVisual(
  category: string | null | undefined,
  type: string,
  slug: string,
): { Icon: LucideIcon; hue: string | null; label: string | null } {
  if (category && POWERUP_CATEGORY[category]) {
    const c = POWERUP_CATEGORY[category];
    return { Icon: c.Icon, hue: c.hue, label: c.label };
  }
  return { Icon: productIcon(type, slug), hue: null, label: null };
}

/** Delivery-time chip for cards. Only rendered where a window is known. */
export function deliveryChip(type: string): string | null {
  if (type === "service") return "3-5 days";
  if (type === "consultation") return "60-min call";
  return null;
}

/** Trust-strip delivery line, keyed by how the product actually ships. */
export function deliveryLine(deliveryChannel: string, type: string): string {
  if (deliveryChannel === "ticket") return "Delivered in 3-5 days via your dashboard ticket";
  if (deliveryChannel === "discord") {
    return "Delivered through a private Discord channel";
  }
  return "Instant access after purchase";
}

// Store category, derived from the real Product.type. Maps the catalog onto
// the prototype's category pills. There is no subscription "Plan add-on"
// product in the catalog (memberships are a separate section), so the fourth
// segment is "Guides" — the self-serve resources/bundles we actually sell.
export type StoreCategory = "coaching" | "dfy" | "guides";

export function productCategory(type: string): StoreCategory {
  // Coaching: live 1:1 calls and strategy sessions.
  if (type === "consultation") return "coaching";
  // Done-for-you: hands-on services delivered for the member.
  if (type === "service") return "dfy";
  // Guides: self-serve resources, bundles, courses, certifications.
  return "guides";
}

export const CATEGORY_PILLS: { key: "all" | StoreCategory; label: string }[] = [
  { key: "all", label: "All products" },
  { key: "coaching", label: "Coaching" },
  { key: "dfy", label: "Done-for-you" },
  { key: "guides", label: "Guides" },
];

// CTA label varied by product kind, matching the prototype's tone. Only used
// where the real product semantics support the phrasing; everything else
// defaults to "Get it".
export function ctaLabel(type: string): string {
  switch (type) {
    case "consultation":
      return "Book it";
    default:
      // Fixed-price services and self-serve guides ship the same way: a
      // straight purchase, so they keep the neutral default.
      return "Get it";
  }
}

export function formatPrice(cents: number): string {
  const dollars = cents / 100;
  return dollars % 1 === 0 ? `$${dollars}` : `$${dollars.toFixed(2)}`;
}

/** Splits existing description prose into scannable bullets. Verbatim text only. */
export function descriptionBullets(description: string): string[] {
  return description
    .split(/\n+/)
    .flatMap((line) => line.split(/(?<=[.!?])\s+(?=[A-Z])/))
    .map((s) => s.trim())
    .filter(Boolean);
}

export interface FitCopy {
  good: string[];
  not: string[];
}

/** Honest, type-level fit guidance. No metrics, no fabricated specifics. */
export function fitCopy(type: string, pathLabel: string | null): FitCopy {
  switch (type) {
    case "service":
      return {
        good: [
          "You already run a FiveM server and want this specific problem handled for you",
          "You can share your setup details in a dashboard ticket and reply within a day or two",
        ],
        not: [
          "You have not launched a server yet",
          "You want to learn to do this yourself, a Builder membership fits better",
        ],
      };
    case "consultation":
      return {
        good: [
          "You want expert eyes on your specific situation before you spend more",
          "You can bring real details and numbers to the call",
        ],
        not: [
          "You need ongoing hands-on help, a membership covers that better",
          "You are looking for a written deliverable rather than a conversation",
        ],
      };
    case "certification":
      return {
        good: [
          "You already build FiveM scripts and want recognized proof of your skill",
          "You want your work measured against a real quality bar",
        ],
        not: [
          "You are brand new to scripting, start with a course first",
          "You want someone to write the code for you",
        ],
      };
    default:
      // course, bundle, resource, lead
      return {
        good: [
          "You want to learn this yourself, step by step",
          pathLabel
            ? `You are on the ${pathLabel} track and want structure instead of scattered tutorials`
            : "You want structure instead of scattered tutorials",
        ],
        not: [
          "You want the work done for you, look at the services instead",
          "You expect results without putting the hours in",
        ],
      };
  }
}

