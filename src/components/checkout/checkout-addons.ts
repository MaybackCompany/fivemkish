import {
  Layers,
  MessageCircle,
  Rocket,
  Server,
  Terminal,
  Zap,
  type LucideIcon,
} from "lucide-react";

// ---------------------------------------------------------------------------
// Order-bump catalog (copy + metadata only)
//
// IDs map to real Product.slug values in the DB. The checkout API resolves by
// slug and pulls the live Stripe price, so the charge amount always comes from
// the server; `price` here is only the display fallback (USD minor units).
// Never add a bump without a matching Product record or checkout silently
// drops the selection. Keep every id below in sync with the ADDONS list in
// scripts/seed-checkout-addons.ts.
//
// Offer design (Hormozi value-stack): one strong, role-targeted bonus per path
// plus a single universal ascension offer. The cheap random packs were retired
// because they diluted the cart and competed with the membership value.
// ---------------------------------------------------------------------------

export interface OrderBumpProduct {
  id: string;
  title: string;
  /** One outcome line shown under the bump headline. */
  description: string;
  /** Display price, USD minor units. The charge is resolved server-side. */
  price: number;
  /**
   * What this would cost separately (USD minor units), only when the item is
   * truly sold separately at that price. Omit rather than invent a number.
   */
  worthCents?: number;
  icon?: LucideIcon;
}

export const ADDONS_BY_PATH: Record<string, OrderBumpProduct[]> = {
  server_owner: [
    {
      id: "server-launch-kit",
      title: "Server Launch Kit",
      description:
        "Launch a server players actually join, without burning a week on setup. The run-a-server track, a tuned txAdmin profile, a production server.cfg, and ready-to-import database templates. Pre-configured so you go live in a weekend, not a month.",
      price: 4900,
      worthCents: 14900,
      icon: Rocket,
    },
  ],
  developer: [
    {
      id: "script-builder-kit",
      title: "Script Builder Kit",
      description:
        "Ship and sell your first script faster, with the system behind 60,000+ scripts sold. The Lua starter plus our 12 production resource templates, the scripts and game-world tracks, and the Tebex script-selling blueprint. Skip the blank-file week and list on Tebex.",
      price: 4900,
      worthCents: 14900,
      icon: Terminal,
    },
  ],
};

export const UNIVERSAL_ADDONS: OrderBumpProduct[] = [
  {
    id: "strategy-sessions-3pack",
    title: "3 Strategy Calls with Kishi and the Quasar Devs",
    description:
      "Three private 1-on-1 calls with Kishi (6x Tebex Legend) and the Quasar dev team. Bring your server or script: we map the build, review your code, and hand you a written action plan after each call. The shortcut past the mistakes everyone else learns the hard way.",
    price: 15000,
    worthCents: 45000,
    icon: MessageCircle,
  },
];

// Script Build services (DB slugs script-build-small/-medium/-large): the same
// ticket-delivered custom builds sold on the store, offered as optional
// "Add to your order" toggles at checkout. NO stripePriceId in the DB — the
// server charges Product.price via localizedAddonMinor (store parity), so the
// numbers here are the USD display base only. No worthCents: these sell at
// exactly this price, never invent an anchor.
export const SCRIPT_BUILD_ADDONS: OrderBumpProduct[] = [
  {
    id: "script-build-small",
    title: "Script Build - Small",
    description: "One focused feature, built to spec, in 3-5 days.",
    price: 19999,
    icon: Zap,
  },
  {
    id: "script-build-medium",
    title: "Script Build - Medium",
    description: "A mid-size system built to spec, in 7-10 days.",
    price: 49999,
    icon: Layers,
  },
  {
    id: "script-build-large",
    title: "Script Build - Large",
    description: "A full custom system, built to spec, in 14-21 days.",
    price: 119999,
    icon: Server,
  },
];

