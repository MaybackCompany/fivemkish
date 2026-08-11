// The ONE glass recipe (T0 design contract, DECISIONS 2026-07-20 glass
// exception). Every storefront card composes these strings so the surface can
// never fork per-card: translucent color-mix surface + a SINGLE 10px
// backdrop-blur layer + 1px border + inset top highlight; hover lifts via
// transform and warms the border, both capped at 200ms. The cursor spotlight
// comes from the vendored SpotlightCard wrapping the card.

export const GLASS_CARD =
  "rounded-2xl border border-[var(--border-strong)] " +
  "bg-[color-mix(in_oklab,var(--surface)_62%,transparent)] backdrop-blur-[10px] " +
  "shadow-[inset_0_1px_0_0_color-mix(in_oklab,white_8%,transparent)] " +
  "transition-[transform,border-color] duration-200 " +
  "hover:-translate-y-0.5 hover:border-[color-mix(in_oklab,var(--orange)_40%,var(--border-strong))] " +
  "focus-within:border-[color-mix(in_oklab,var(--orange)_40%,var(--border-strong))]";

// Non-interactive glass panel: the SAME T0 surface without the hover lift /
// border warm (hero scene frame + hero stat strip are not clickable, so a
// lift affordance would lie).
export const GLASS_PANEL =
  "rounded-2xl border border-[var(--border-strong)] " +
  "bg-[color-mix(in_oklab,var(--surface)_62%,transparent)] backdrop-blur-[10px] " +
  "shadow-[inset_0_1px_0_0_color-mix(in_oklab,white_8%,transparent)]";

// Featured cards keep the accent identity on top of the same recipe.
export const GLASS_CARD_FEATURED =
  "rounded-2xl border border-accent " +
  "bg-[color-mix(in_oklab,var(--accent)_8%,color-mix(in_oklab,var(--surface)_62%,transparent))] backdrop-blur-[10px] " +
  "shadow-[inset_0_1px_0_0_color-mix(in_oklab,white_10%,transparent)] " +
  "transition-[transform,border-color] duration-200 hover:-translate-y-0.5 " +
  "focus-within:border-[color-mix(in_oklab,var(--orange)_70%,white)]";

