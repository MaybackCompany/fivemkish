// Deterministic OKLCH hue for a category label. Pure presentation: gives each
// category a stable color dot (design: per-category colors) without storing
// colors in the DB. Same label always hashes to the same hue.
//
// Hues come from a fixed approved palette (blog-os porting note 6.1): blue,
// cyan, green, amber, red-orange. Purple/magenta hues are banned brand-wide,
// so a free 0-360 hash is not allowed here.
const CATEGORY_HUES = [243, 230, 160, 75, 25] as const;

export function categoryHue(label: string): number {
  let hash = 0;
  for (let i = 0; i < label.length; i += 1) {
    hash = (hash * 31 + label.charCodeAt(i)) % 997;
  }
  return CATEGORY_HUES[hash % CATEGORY_HUES.length];
}

