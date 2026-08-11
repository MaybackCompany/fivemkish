// Shared upgrade-target mapping for locked classroom courses: given a course's
// required permission level, the tier a visitor must buy and its checkout href.
// Used by both the catalog (ClassroomCatalogV2, client) and the gated course
// preview (server) so a locked course links straight to the right tier's
// checkout instead of a generic /#pricing (which loses the known tier + adds a
// hop). Kept in its own pure module so the server component doesn't import from
// a "use client" file.
export function unlockTarget(level: number): { label: string; href: string } {
  if (level >= 4) return { label: "Enterprise", href: "/checkout?tier=enterprise" };
  if (level === 3) return { label: "Elite", href: "/checkout?tier=elite&billing=yearly" };
  return { label: "Builder", href: "/checkout?tier=pro&billing=yearly" };
}

